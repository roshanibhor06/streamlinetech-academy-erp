import time
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from backend.audit_utils import write_audit_log
from backend.auth import require_roles, resolve_finance_branch_scope
from backend.db import db_transaction, fetch_all, fetch_one
from backend.services.reminder_scheduler import (
    get_due_installments,
    run_bulk_due_date_dispatch,
)
from backend.services.whatsapp_service import (
    build_whatsapp_message,
    fetch_twilio_message_status,
    get_whatsapp_provider_status,
    normalize_phone_e164,
    send_whatsapp_message,
)

router = APIRouter(prefix="/api", tags=["finance"])


def _in_clause(column: str, ids: list[int]) -> tuple[str, tuple]:
    ph = ",".join(["%s"] * len(ids))
    return f"{column} IN ({ph})", tuple(ids)


class PaymentCreate(BaseModel):
    amount: float
    concession: float = 0.0
    payment_type: Literal["Online", "Offline", "Refund"] = "Online"
    mode: Literal["Cash", "UPI", "Bank Transfer", "Online"] = "UPI"
    note: Optional[str] = ""


class ExpenseCreate(BaseModel):
    branch_id: int
    category: Literal[
        "Infrastructure",
        "Utilities",
        "Internet",
        "Maintenance",
        "Stationery",
        "Marketing",
        "Transportation",
        "Miscellaneous",
    ]
    vendor: str
    description: str
    amount: float
    date: str
    payment_mode: Literal["Cash", "UPI", "Bank Transfer", "Online"] = "UPI"
    receipt_name: Optional[str] = "voucher.pdf"


class WhatsAppSendPayload(BaseModel):
    phone: str
    studentName: str = "Student"
    amount: float = 25000.0
    dueDate: str = "2026-12-18"
    triggerType: str = "BEFORE_DUE"
    message: Optional[str] = None
    branch_id: Optional[int] = None
    forceLive: bool = True
    provider: Optional[str] = None


class BulkWhatsAppPayload(BaseModel):
    branch_id: Optional[int] = None
    scope: Literal["all_due", "due_rules", "upcoming_3_and_today", "overdue"] = "all_due"
    installment_ids: Optional[list[int]] = None
    override_phone: Optional[str] = None
    force_live: bool = True
    provider: Optional[str] = None


@router.get("/finance/dashboard")
def finance_dashboard(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("branch_id", branch_ids)

    fee_row = fetch_one(
        f"""
        SELECT COALESCE(SUM(paid_amount), 0) AS fees_collected,
               COALESCE(SUM(GREATEST(0, total_fee - concession - paid_amount)), 0) AS pending_fees,
               SUM(CASE WHEN fee_status = 'Overdue' THEN 1 ELSE 0 END) AS overdue_count
        FROM students WHERE {clause}
        """,
        params,
    )
    payroll_row = fetch_one(
        f"SELECT COALESCE(SUM(net_payable), 0) AS salary_expenses FROM payroll_runs WHERE {clause}",
        params,
    )
    exp_row = fetch_one(
        f"SELECT COALESCE(SUM(amount), 0) AS branch_expenses FROM branch_expenses WHERE {clause} AND status != 'Rejected'",
        params,
    )

    b_clause, b_params = _in_clause("b.id", branch_ids)
    branch_summary = fetch_all(
        f"""
        SELECT b.id AS branch_id, b.name AS branch_name,
               COALESCE((SELECT SUM(s.paid_amount) FROM students s WHERE s.branch_id = b.id), 0) AS fees_collected,
               COALESCE((SELECT SUM(GREATEST(0, s.total_fee - s.concession - s.paid_amount)) FROM students s WHERE s.branch_id = b.id), 0) AS fees_pending,
               COALESCE((SELECT SUM(p.net_payable) FROM payroll_runs p WHERE p.branch_id = b.id), 0) AS salary_outflow,
               COALESCE((SELECT SUM(e.amount) FROM branch_expenses e WHERE e.branch_id = b.id AND e.status != 'Rejected'), 0) AS branch_expense
        FROM branches b
        WHERE {b_clause}
        ORDER BY b.id
        """,
        b_params,
    )
    for row in branch_summary:
        row["net_balance"] = row["fees_collected"] - (row["salary_outflow"] + row["branch_expense"])

    tx_clause, tx_params = _in_clause("t.branch_id", branch_ids)
    recent_tx = fetch_all(
        f"""
        SELECT t.*, b.name AS branch_name
        FROM financial_transactions t
        JOIN branches b ON b.id = t.branch_id
        WHERE {tx_clause}
        ORDER BY t.txn_date DESC, t.id DESC
        LIMIT 8
        """,
        tx_params,
    )

    inst_clause, inst_params = _in_clause("s.branch_id", branch_ids)
    upcoming_due = fetch_all(
        f"""
        SELECT si.id, s.student_code, s.name AS student_name, b.name AS branch_name, si.label, si.amount, si.due_date, si.status
        FROM student_installments si
        JOIN students s ON s.id = si.student_id
        JOIN branches b ON b.id = s.branch_id
        WHERE {inst_clause} AND si.status IN ('Pending', 'Overdue')
        ORDER BY si.due_date ASC
        LIMIT 6
        """,
        inst_params,
    )

    return {
        "ok": True,
        "read_only": user["role"] == "Branch Owner",
        "branch_ids": branch_ids,
        "kpis": {
            "total_fees_collected": fee_row["fees_collected"] if fee_row else 0,
            "pending_and_overdue_fees": fee_row["pending_fees"] if fee_row else 0,
            "overdue_accounts_count": int(fee_row["overdue_count"] or 0) if fee_row else 0,
            "total_salary_expenses": payroll_row["salary_expenses"] if payroll_row else 0,
            "total_branch_expenses": exp_row["branch_expenses"] if exp_row else 0,
        },
        "branch_summary": branch_summary,
        "recent_transactions": recent_tx,
        "upcoming_installments": upcoming_due,
    }


@router.get("/finance/fees/students")
def list_fee_students(
    branch_id: Optional[int] = Query(default=None),
    q: Optional[str] = Query(default=None),
    status: Optional[str] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("s.branch_id", branch_ids)
    clauses = [clause]
    all_params = list(params)

    if status and status != "All":
        clauses.append("s.fee_status = %s")
        all_params.append(status)
    if q and q.strip():
        like = f"%{q.strip()}%"
        clauses.append("(s.name LIKE %s OR s.student_code LIKE %s OR c.name LIKE %s)")
        all_params.extend([like, like, like])

    students = fetch_all(
        f"""
        SELECT s.id, s.student_code, s.name, s.email, s.phone, s.branch_id, b.name AS branch,
               c.name AS course, s.total_fee, s.concession, s.paid_amount, s.fee_status AS status
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        WHERE {' AND '.join(clauses)}
        ORDER BY s.id
        """,
        tuple(all_params),
    )

    if students:
        stu_ids = [int(s["id"]) for s in students]
        ic, ip = _in_clause("student_id", stu_ids)
        installments = fetch_all(
            f"SELECT * FROM student_installments WHERE {ic} ORDER BY installment_no",
            ip,
        )
        by_stu: dict[int, list] = {}
        for inst in installments:
            by_stu.setdefault(int(inst["student_id"]), []).append(inst)
        for s in students:
            s["installments"] = by_stu.get(int(s["id"]), [])

    return {"ok": True, "students": students}


@router.post("/finance/fees/students/{student_id}/payments")
def record_student_payment(
    student_id: int,
    payload: PaymentCreate,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    student = fetch_one("SELECT * FROM students WHERE id = %s", (student_id,))
    if not student:
        raise HTTPException(status_code=404, detail="Student not found.")

    resolve_finance_branch_scope(user, int(student["branch_id"]))

    if payload.amount <= 0 and payload.concession <= 0:
        raise HTTPException(status_code=400, detail="Amount or concession must be greater than zero.")

    is_refund = payload.payment_type == "Refund"
    receipt_no = f"RCP-{int(time.time() * 1000) % 1000000}"
    ref_no = f"{payload.mode.upper().replace(' ', '')}-{int(time.time() * 1000) % 1000000}"
    txn_code = f"TXN-{int(time.time() * 1000) % 1000000}"

    with db_transaction() as (_conn, cur):
        next_conc = float(student["concession"]) + (0.0 if is_refund else float(payload.concession))
        next_paid = (
            max(0.0, float(student["paid_amount"]) - float(payload.amount))
            if is_refund
            else float(student["paid_amount"]) + float(payload.amount)
        )
        net_payable = max(0.0, float(student["total_fee"]) - next_conc)
        next_status = "Paid" if next_paid >= net_payable else "Partial" if next_paid > 0 else "Pending"

        cur.execute(
            "UPDATE students SET concession = %s, paid_amount = %s, fee_status = %s WHERE id = %s",
            (next_conc, next_paid, next_status, student_id),
        )

        if payload.amount > 0:
            cur.execute(
                """
                INSERT INTO fee_payments (receipt_no, student_id, branch_id, amount, payment_type, payment_mode, reference_no, payment_date, notes, recorded_by)
                VALUES (%s, %s, %s, %s, %s, %s, %s, CURDATE(), %s, %s)
                """,
                (receipt_no, student_id, student["branch_id"], payload.amount, payload.payment_type, payload.mode, ref_no, payload.note, user["id"]),
            )
            cur.execute(
                """
                INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
                VALUES (%s, CURDATE(), %s, %s, %s, %s, %s, %s, 'Completed', %s)
                """,
                (
                    txn_code,
                    "Refund" if is_refund else "Fee",
                    student["branch_id"],
                    f"{student['name']} ({student['student_code']})",
                    payload.amount,
                    payload.mode,
                    ref_no,
                    user["id"],
                ),
            )

        write_audit_log(
            cur,
            actor=user,
            action="RECORD_FEE_REFUND" if is_refund else "RECORD_FEE_PAYMENT",
            entity_type="students",
            entity_id=student["student_code"],
            branch_id=student["branch_id"],
            new_values={"amount": payload.amount, "concession": payload.concession, "receipt_no": receipt_no},
        )

    return {"ok": True, "receipt_no": receipt_no, "fee_status": next_status}


@router.get("/finance/payroll")
def list_payroll(
    branch_id: Optional[int] = Query(default=None),
    status: Optional[str] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("p.branch_id", branch_ids)
    clauses = [clause]
    all_params = list(params)
    if status and status != "All":
        clauses.append("p.status = %s")
        all_params.append(status)

    rows = fetch_all(
        f"""
        SELECT p.*, e.emp_code, e.name, e.designation, e.bank_account_masked, b.name AS branch
        FROM payroll_runs p
        JOIN employees e ON e.id = p.employee_id
        JOIN branches b ON b.id = p.branch_id
        WHERE {' AND '.join(clauses)}
        ORDER BY p.id
        """,
        tuple(all_params),
    )
    return {"ok": True, "payroll": rows}


@router.post("/finance/payroll/{payroll_id}/mark-paid")
def mark_payroll_paid(
    payroll_id: int,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    pr = fetch_one(
        "SELECT p.*, e.name AS emp_name FROM payroll_runs p JOIN employees e ON e.id = p.employee_id WHERE p.id = %s",
        (payroll_id,),
    )
    if not pr:
        raise HTTPException(status_code=404, detail="Payroll record not found.")

    resolve_finance_branch_scope(user, int(pr["branch_id"]))
    txn_code = f"TXN-{int(time.time() * 1000) % 1000000}"
    ref_no = f"NEFT-SAL-{int(time.time() * 1000) % 100000}"

    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE payroll_runs SET status = 'Paid', paid_date = CURDATE() WHERE id = %s", (payroll_id,))
        cur.execute(
            """
            INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
            VALUES (%s, CURDATE(), 'Salary', %s, %s, %s, 'Bank Transfer', %s, 'Completed', %s)
            """,
            (txn_code, pr["branch_id"], pr["emp_name"], pr["net_payable"], ref_no, user["id"]),
        )
        write_audit_log(
            cur,
            actor=user,
            action="MARK_SALARY_PAID",
            entity_type="payroll_runs",
            entity_id=pr["payroll_code"],
            branch_id=pr["branch_id"],
            new_values={"status": "Paid", "net_payable": pr["net_payable"]},
        )

    return {"ok": True}


@router.get("/finance/expenses")
def list_expenses(
    branch_id: Optional[int] = Query(default=None),
    status: Optional[str] = Query(default=None),
    category: Optional[str] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("e.branch_id", branch_ids)
    clauses = [clause]
    all_params = list(params)
    if status and status != "All":
        clauses.append("e.status = %s")
        all_params.append(status)
    if category and category != "All":
        clauses.append("e.category = %s")
        all_params.append(category)

    rows = fetch_all(
        f"""
        SELECT e.*, b.name AS branch
        FROM branch_expenses e
        JOIN branches b ON b.id = e.branch_id
        WHERE {' AND '.join(clauses)}
        ORDER BY e.expense_date DESC, e.id DESC
        """,
        tuple(all_params),
    )
    return {"ok": True, "expenses": rows}


@router.post("/finance/expenses")
def create_expense(
    payload: ExpenseCreate,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    resolve_finance_branch_scope(user, payload.branch_id)
    if payload.amount <= 0:
        raise HTTPException(status_code=400, detail="Amount must be greater than zero.")

    exp_code = f"EXP-{int(time.time() * 1000) % 1000000}"
    apr_code = f"APR-{int(time.time() * 1000) % 1000000}"

    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO branch_expenses (expense_code, branch_id, category, vendor_name, description, amount, expense_date, payment_mode, status, receipt_name, submitted_by)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Pending', %s, %s)
            """,
            (
                exp_code,
                payload.branch_id,
                payload.category,
                payload.vendor.strip(),
                payload.description.strip(),
                payload.amount,
                payload.date,
                payload.payment_mode,
                payload.receipt_name,
                user["id"],
            ),
        )
        exp_id = cur.lastrowid

        cur.execute(
            """
            INSERT INTO approval_requests (approval_code, request_type, entity_type, entity_id, branch_id, title, details, amount, status, requested_by)
            VALUES (%s, 'Branch Expense', 'branch_expenses', %s, %s, %s, %s, %s, 'Pending', %s)
            """,
            (
                apr_code,
                exp_id,
                payload.branch_id,
                payload.description.strip(),
                f"Expense {exp_code} | Vendor: {payload.vendor} | Bill: {payload.receipt_name}",
                payload.amount,
                user["id"],
            ),
        )
        write_audit_log(
            cur,
            actor=user,
            action="CREATE_EXPENSE",
            entity_type="branch_expenses",
            entity_id=exp_code,
            branch_id=payload.branch_id,
            new_values={"amount": payload.amount, "category": payload.category},
        )

    return {"ok": True, "id": exp_id, "expense_code": exp_code}


class CourseFeeCreate(BaseModel):
    course_code: Optional[str] = None
    name: str
    duration: str = "6 Months"
    tuition_fee: float
    lab_fee: float = 0.0
    exam_fee: float = 0.0


@router.get("/finance/courses")
def list_finance_courses(user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner"))):
    rows = fetch_all("SELECT * FROM courses WHERE is_active = 1 ORDER BY id")
    return {"ok": True, "courses": rows}


@router.post("/finance/courses")
def create_finance_course(
    payload: CourseFeeCreate,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    code = (payload.course_code or f"CRS-{int(time.time() * 1000) % 10000}").strip()
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO courses (course_code, name, duration, tuition_fee, lab_fee, exam_fee)
            VALUES (%s, %s, %s, %s, %s, %s)
            """,
            (code, payload.name.strip(), payload.duration.strip(), payload.tuition_fee, payload.lab_fee, payload.exam_fee),
        )
        cid = cur.lastrowid
        write_audit_log(
            cur,
            actor=user,
            action="CREATE_COURSE_FEE",
            entity_type="courses",
            entity_id=code,
            new_values={"name": payload.name, "tuition_fee": payload.tuition_fee},
        )
    row = fetch_one("SELECT * FROM courses WHERE id = %s", (cid,))
    return {"ok": True, "course": row}


@router.post("/finance/expenses/{expense_id}/mark-paid")
def mark_expense_paid(
    expense_id: int,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    exp = fetch_one("SELECT * FROM branch_expenses WHERE id = %s", (expense_id,))
    if not exp:
        raise HTTPException(status_code=404, detail="Expense not found.")
    resolve_finance_branch_scope(user, int(exp["branch_id"]))
    if exp["status"] == "Rejected":
        raise HTTPException(status_code=400, detail="Cannot pay a rejected expense.")
    if exp["status"] == "Paid":
        return {"ok": True, "message": "Expense already paid."}

    txn_code = f"TXN-{int(time.time() * 1000) % 1000000}"
    ref_no = f"EXP-{exp['expense_code']}"
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE branch_expenses SET status = 'Paid' WHERE id = %s", (expense_id,))
        cur.execute(
            """
            INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
            VALUES (%s, CURDATE(), 'Expense', %s, %s, %s, %s, %s, 'Completed', %s)
            """,
            (txn_code, exp["branch_id"], exp["vendor_name"], exp["amount"], exp["payment_mode"], ref_no, user["id"]),
        )
        write_audit_log(
            cur,
            actor=user,
            action="MARK_EXPENSE_PAID",
            entity_type="branch_expenses",
            entity_id=exp["expense_code"],
            branch_id=int(exp["branch_id"]),
            new_values={"amount": float(exp["amount"]), "txn_code": txn_code},
        )
    return {"ok": True, "txn_code": txn_code}


@router.patch("/finance/transactions/{txn_id}/verify")
def verify_transaction(
    txn_id: int,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    txn = fetch_one("SELECT * FROM financial_transactions WHERE id = %s", (txn_id,))
    if not txn:
        raise HTTPException(status_code=404, detail="Transaction not found.")
    resolve_finance_branch_scope(user, int(txn["branch_id"]))
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE financial_transactions SET status = 'Completed' WHERE id = %s",
            (txn_id,),
        )
        write_audit_log(
            cur,
            actor=user,
            action="VERIFY_TRANSACTION",
            entity_type="financial_transactions",
            entity_id=txn["txn_code"],
            branch_id=int(txn["branch_id"]),
            new_values={"verified_by": user["id"]},
        )
    return {"ok": True, "txn_code": txn["txn_code"], "verified": True}


@router.post("/finance/callbacks/{callback_id}/resolve")
def resolve_callback(
    callback_id: int,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    cb = fetch_one("SELECT * FROM student_callback_requests WHERE id = %s", (callback_id,))
    if not cb:
        raise HTTPException(status_code=404, detail="Callback request not found.")
    resolve_finance_branch_scope(user, int(cb["branch_id"]))
    with db_transaction() as (_conn, cur):
        cur.execute(
            "UPDATE student_callback_requests SET status = 'Resolved', resolved_by = %s, resolved_at = NOW() WHERE id = %s",
            (user["id"], callback_id),
        )
    return {"ok": True, "status": "Resolved"}


@router.get("/finance/transactions")
def list_transactions(
    branch_id: Optional[int] = Query(default=None),
    txn_type: Optional[str] = Query(default=None),
    mode: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("t.branch_id", branch_ids)
    clauses = [clause]
    all_params = list(params)

    if txn_type and txn_type != "All":
        clauses.append("t.txn_type = %s")
        all_params.append(txn_type)
    if mode and mode != "All":
        clauses.append("t.payment_mode = %s")
        all_params.append(mode)
    if q and q.strip():
        like = f"%{q.strip()}%"
        clauses.append("(t.txn_code LIKE %s OR t.party_name LIKE %s OR t.reference_no LIKE %s)")
        all_params.extend([like, like, like])

    rows = fetch_all(
        f"""
        SELECT t.*, b.name AS branch
        FROM financial_transactions t
        JOIN branches b ON b.id = t.branch_id
        WHERE {' AND '.join(clauses)}
        ORDER BY t.txn_date DESC, t.id DESC
        """,
        tuple(all_params),
    )
    return {"ok": True, "transactions": rows}


@router.get("/finance/reports")
def get_financial_report(
    report_type: str = Query(default="financial"),
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    # Budget Utilization report was explicitly removed
    if report_type in ("budget-util", "budget_utilization", "budgets"):
        raise HTTPException(status_code=404, detail="Budget Utilization report has been removed.")

    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("branch_id", branch_ids)

    if report_type == "fee-overdue":
        rows = fetch_all(
            f"""
            SELECT s.student_code, s.name, b.name AS branch, (s.total_fee - s.concession) AS net_fee,
                   s.paid_amount, GREATEST(0, s.total_fee - s.concession - s.paid_amount) AS balance, s.fee_status AS status
            FROM students s JOIN branches b ON b.id = s.branch_id
            WHERE {clause.replace('branch_id', 's.branch_id')}
            ORDER BY balance DESC
            """,
            params,
        )
        return {"ok": True, "report_type": report_type, "rows": rows}

    if report_type == "payroll":
        rows = fetch_all(
            f"""
            SELECT e.emp_code, e.name, b.name AS branch,
                   (p.basic_salary + p.allowances + p.bonuses) AS gross_pay,
                   (p.deductions + p.leave_deduction + p.salary_advance) AS total_deductions,
                   p.net_payable, p.status
            FROM payroll_runs p
            JOIN employees e ON e.id = p.employee_id
            JOIN branches b ON b.id = p.branch_id
            WHERE {clause.replace('branch_id', 'p.branch_id')}
            ORDER BY e.emp_code
            """,
            params,
        )
        return {"ok": True, "report_type": report_type, "rows": rows}

    if report_type == "branch-pnl":
        b_clause, b_params = _in_clause("b.id", branch_ids)
        rows = fetch_all(
            f"""
            SELECT b.name AS branch,
                   COALESCE((SELECT SUM(s.paid_amount) FROM students s WHERE s.branch_id = b.id), 0) AS fee_revenue,
                   COALESCE((SELECT SUM(p.net_payable) FROM payroll_runs p WHERE p.branch_id = b.id), 0) AS payroll_cost,
                   COALESCE((SELECT SUM(e.amount) FROM branch_expenses e WHERE e.branch_id = b.id AND e.status != 'Rejected'), 0) AS branch_expenses
            FROM branches b
            WHERE {b_clause}
            ORDER BY b.id
            """,
            b_params,
        )
        for r in rows:
            r["net_pnl"] = r["fee_revenue"] - (r["payroll_cost"] + r["branch_expenses"])
        return {"ok": True, "report_type": report_type, "rows": rows}

    # Default: financial summary from transactions
    rows = fetch_all(
        f"""
        SELECT DATE_FORMAT(txn_date, '%%Y-%%m') AS period,
               COALESCE(SUM(CASE WHEN txn_type = 'Fee' THEN amount ELSE 0 END), 0) AS fee_income,
               COALESCE(SUM(CASE WHEN txn_type IN ('Salary', 'Expense', 'Refund') THEN amount ELSE 0 END), 0) AS total_expenditure
        FROM financial_transactions
        WHERE {clause}
        GROUP BY DATE_FORMAT(txn_date, '%%Y-%%m')
        ORDER BY period
        """,
        params,
    )
    for r in rows:
        r["net_surplus"] = r["fee_income"] - r["total_expenditure"]
        r["margin_pct"] = round((r["net_surplus"] / r["fee_income"]) * 100) if r["fee_income"] > 0 else 0
    return {"ok": True, "report_type": "financial", "rows": rows}


@router.get("/finance/reminders")
def get_reminders(
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    clause, params = _in_clause("l.branch_id", branch_ids)

    rules = fetch_all("SELECT * FROM reminder_rules ORDER BY id")
    logs = fetch_all(
        f"""
        SELECT l.*, b.name AS branch
        FROM reminder_dispatch_logs l
        JOIN branches b ON b.id = l.branch_id
        WHERE {clause}
        ORDER BY l.id DESC
        LIMIT 100
        """,
        params,
    )
    cb_clause, cb_params = _in_clause("c.branch_id", branch_ids)
    callbacks = fetch_all(
        f"""
        SELECT c.*, s.name AS student_name, b.name AS branch
        FROM student_callback_requests c
        JOIN students s ON s.id = c.student_id
        JOIN branches b ON b.id = c.branch_id
        WHERE {cb_clause}
        ORDER BY c.id DESC
        """,
        cb_params,
    )
    # Note: Student Reminder Consent Preferences have been removed.
    return {
        "ok": True,
        "rules": rules,
        "logs": logs,
        "callbacks": callbacks,
        "provider_status": get_whatsapp_provider_status(),
    }


@router.get("/finance/reminders/due-candidates")
def get_due_candidates(
    branch_id: Optional[int] = Query(default=None),
    scope: Literal["all_due", "due_rules", "upcoming_3_and_today", "overdue"] = Query(default="all_due"),
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    candidates = get_due_installments(branch_ids=branch_ids, scope=scope)
    return {
        "ok": True,
        "candidates": candidates,
        "count": len(candidates),
        "provider_status": get_whatsapp_provider_status(),
    }


@router.post("/finance/reminders/send-bulk")
def send_bulk_whatsapp_reminders(
    payload: BulkWhatsAppPayload,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    branch_ids = resolve_finance_branch_scope(user, payload.branch_id)
    summary = run_bulk_due_date_dispatch(
        branch_ids=branch_ids,
        scope=payload.scope,
        installment_ids=payload.installment_ids,
        override_phone=payload.override_phone,
        force_live=payload.force_live,
        provider_override=payload.provider,
        skip_duplicate_today=False,
    )
    with db_transaction() as (_conn, cur):
        write_audit_log(
            cur,
            actor=user,
            action="BULK_WHATSAPP_REMINDERS",
            entity_type="reminder_dispatch_logs",
            entity_id=payload.scope,
            branch_id=payload.branch_id,
            new_values={
                "scope": payload.scope,
                "matched": summary["matched"],
                "sent": summary["sent"],
                "failed": summary["failed"],
                "overriddenRecipient": summary["overriddenRecipient"],
            },
        )
    return {**summary, "provider_status": get_whatsapp_provider_status()}


@router.patch("/finance/reminders/rules/{rule_id}")
def toggle_reminder_rule(
    rule_id: int,
    user: dict = Depends(require_roles("Super Admin", "Accountant")),
):
    rule = fetch_one("SELECT * FROM reminder_rules WHERE id = %s", (rule_id,))
    if not rule:
        raise HTTPException(status_code=404, detail="Reminder rule not found.")
    next_enabled = 0 if rule["enabled"] else 1
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE reminder_rules SET enabled = %s WHERE id = %s", (next_enabled, rule_id))
    return {"ok": True, "enabled": bool(next_enabled)}


@router.post("/reminders/send-whatsapp")
def send_whatsapp_endpoint(payload: WhatsAppSendPayload):
    phone = normalize_phone_e164(payload.phone)
    if not phone:
        raise HTTPException(status_code=400, detail="Phone number is required.")

    message_content = (payload.message or "").strip() or build_whatsapp_message(
        payload.triggerType,
        payload.studentName,
        payload.amount,
        payload.dueDate,
    )
    res = send_whatsapp_message(
        phone,
        message_content,
        force_live=payload.forceLive,
        provider_override=payload.provider,
    )
    if not res["ok"]:
        raise HTTPException(status_code=400, detail={"ok": False, "phone": phone, "messageContent": message_content, **res})
    return {"ok": True, "phone": phone, "triggerType": payload.triggerType, "messageContent": message_content, **res}


@router.get("/reminders/whatsapp-status/{sid}")
def get_whatsapp_status(sid: str):
    return fetch_twilio_message_status(sid)
