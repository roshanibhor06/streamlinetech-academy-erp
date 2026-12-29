from pathlib import Path
import time
from typing import Literal, Optional
from fastapi import APIRouter, Depends, File, Form, HTTPException, Query, UploadFile
from fastapi.responses import FileResponse, Response
from backend.auth import get_current_user, require_roles, resolve_finance_branch_scope, resolve_student_record
from backend.db import db_transaction, fetch_all, fetch_one
from backend.services.export_service import build_csv_bytes, build_pdf_bytes, build_xlsx_bytes

router = APIRouter(prefix="/api", tags=["uploads-and-exports"])

UPLOAD_DIR = Path(__file__).resolve().parent.parent / "uploads"
UPLOAD_DIR.mkdir(parents=True, exist_ok=True)
ALLOWED_EXTS = {".pdf", ".png", ".jpg", ".jpeg", ".webp", ".xlsx", ".csv", ".doc", ".docx"}
MAX_BYTES = 10 * 1024 * 1024


@router.post("/uploads")
async def upload_file(
    file: UploadFile = File(...),
    entity_type: str = Form(default="general"),
    entity_id: Optional[str] = Form(default=None),
    user: dict = Depends(get_current_user),
):
    orig_name = Path(file.filename or "upload.bin").name
    ext = Path(orig_name).suffix.lower()
    if ext not in ALLOWED_EXTS:
        raise HTTPException(status_code=400, detail=f"File type '{ext}' is not allowed.")

    content = await file.read()
    if len(content) > MAX_BYTES:
        raise HTTPException(status_code=400, detail="File exceeds 10 MB upload limit.")

    safe_stem = "".join(c for c in Path(orig_name).stem if c.isalnum() or c in ("-", "_"))[:40] or "file"
    stored_name = f"{int(time.time() * 1000)}_{safe_stem}{ext}"
    dest = UPLOAD_DIR / stored_name
    dest.write_bytes(content)

    file_code = f"FIL-{int(time.time() * 1000) % 1000000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO uploaded_files (file_code, uploaded_by, entity_type, entity_id, original_name, stored_name, content_type, size_bytes, storage_path)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s)
            """,
            (
                file_code,
                user["id"],
                entity_type,
                entity_id,
                orig_name,
                stored_name,
                file.content_type or "application/octet-stream",
                len(content),
                str(dest),
            ),
        )

    return {
        "ok": True,
        "file_code": file_code,
        "original_name": orig_name,
        "stored_name": stored_name,
        "url": f"/api/uploads/{stored_name}",
        "size_bytes": len(content),
    }


@router.get("/uploads/{stored_name}")
def download_uploaded_file(stored_name: str):
    clean = Path(stored_name).name
    if clean != stored_name:
        raise HTTPException(status_code=400, detail="Invalid filename.")
    target = UPLOAD_DIR / clean
    if not target.exists() or not target.is_file():
        raise HTTPException(status_code=404, detail="Uploaded file not found.")
    return FileResponse(path=str(target), filename=clean)


@router.get("/finance/export/{report_type}")
def export_finance_report(
    report_type: Literal["financial", "fee-overdue", "payroll", "branch-pnl", "transactions", "expenses"],
    fmt: Literal["xlsx", "pdf", "csv"] = Query(default="xlsx", alias="format"),
    branch_id: Optional[int] = Query(default=None),
    user: dict = Depends(require_roles("Super Admin", "Accountant", "Branch Owner")),
):
    branch_ids = resolve_finance_branch_scope(user, branch_id)
    ph = ",".join(["%s"] * len(branch_ids))

    if report_type == "fee-overdue":
        rows_db = fetch_all(
            f"""
            SELECT s.student_code, s.name, b.name AS branch, c.name AS course,
                   s.total_fee, s.concession, s.paid_amount,
                   GREATEST(0, s.total_fee - s.concession - s.paid_amount) AS balance,
                   s.fee_status
            FROM students s
            JOIN branches b ON b.id = s.branch_id
            JOIN courses c ON c.id = s.course_id
            WHERE s.branch_id IN ({ph})
            ORDER BY balance DESC
            """,
            tuple(branch_ids),
        )
        headers = ["Student ID", "Student Name", "Branch", "Course", "Total Fee", "Concession", "Paid", "Balance", "Status"]
        rows = [[r["student_code"], r["name"], r["branch"], r["course"], float(r["total_fee"]), float(r["concession"]), float(r["paid_amount"]), float(r["balance"]), r["fee_status"]] for r in rows_db]
    elif report_type == "payroll":
        rows_db = fetch_all(
            f"""
            SELECT p.payroll_code, e.name, e.designation, b.name AS branch, p.period_label,
                   p.basic_salary, p.allowances, p.bonuses, p.deductions, p.net_payable, p.status
            FROM payroll_runs p
            JOIN employees e ON e.id = p.employee_id
            JOIN branches b ON b.id = p.branch_id
            WHERE p.branch_id IN ({ph})
            """,
            tuple(branch_ids),
        )
        headers = ["Payroll Code", "Employee", "Designation", "Branch", "Period", "Basic", "Allowances", "Bonuses", "Deductions", "Net Payable", "Status"]
        rows = [[r["payroll_code"], r["name"], r["designation"], r["branch"], r["period_label"], float(r["basic_salary"]), float(r["allowances"]), float(r["bonuses"]), float(r["deductions"]), float(r["net_payable"]), r["status"]] for r in rows_db]
    elif report_type == "transactions":
        rows_db = fetch_all(
            f"""
            SELECT t.txn_code, t.txn_date, t.txn_type, b.name AS branch, t.party_name,
                   t.payment_mode, t.reference_no, t.amount, t.status
            FROM financial_transactions t
            JOIN branches b ON b.id = t.branch_id
            WHERE t.branch_id IN ({ph})
            ORDER BY t.id DESC
            """,
            tuple(branch_ids),
        )
        headers = ["Txn Code", "Date", "Type", "Branch", "Party", "Mode", "Reference", "Amount", "Status"]
        rows = [[r["txn_code"], r["txn_date"], r["txn_type"], r["branch"], r["party_name"], r["payment_mode"], r["reference_no"], float(r["amount"]), r["status"]] for r in rows_db]
    elif report_type == "expenses":
        rows_db = fetch_all(
            f"""
            SELECT e.expense_code, e.expense_date, b.name AS branch, e.category, e.vendor_name,
                   e.description, e.amount, e.payment_mode, e.status
            FROM branch_expenses e
            JOIN branches b ON b.id = e.branch_id
            WHERE e.branch_id IN ({ph})
            ORDER BY e.id DESC
            """,
            tuple(branch_ids),
        )
        headers = ["Expense Code", "Date", "Branch", "Category", "Vendor", "Description", "Amount", "Mode", "Status"]
        rows = [[r["expense_code"], r["expense_date"], r["branch"], r["category"], r["vendor_name"], r["description"], float(r["amount"]), r["payment_mode"], r["status"]] for r in rows_db]
    else:
        rows_db = fetch_all(
            f"""
            SELECT b.name AS branch_name,
                   COALESCE((SELECT SUM(s.paid_amount) FROM students s WHERE s.branch_id = b.id), 0) AS fee_income,
                   COALESCE((SELECT SUM(p.net_payable) FROM payroll_runs p WHERE p.branch_id = b.id), 0) AS salary_expense,
                   COALESCE((SELECT SUM(e.amount) FROM branch_expenses e WHERE e.branch_id = b.id AND e.status != 'Rejected'), 0) AS branch_expense
            FROM branches b
            WHERE b.id IN ({ph})
            """,
            tuple(branch_ids),
        )
        headers = ["Branch", "Fee Income", "Salary Expense", "Branch Expense", "Net Surplus"]
        rows = []
        for r in rows_db:
            inc = float(r["fee_income"])
            sal = float(r["salary_expense"])
            exp = float(r["branch_expense"])
            rows.append([r["branch_name"], inc, sal, exp, inc - sal - exp])

    filename = f"{report_type}-report.{fmt}"
    if fmt == "csv":
        data = build_csv_bytes(headers, rows)
        return Response(content=data, media_type="text/csv", headers={"Content-Disposition": f'attachment; filename="{filename}"'})
    if fmt == "pdf":
        lines = [" | ".join(headers)] + [" | ".join(str(x) for x in r) for r in rows]
        data = build_pdf_bytes(f"Streamline Tech Academy - {report_type.upper()} Report", lines)
        return Response(content=data, media_type="application/pdf", headers={"Content-Disposition": f'attachment; filename="{filename}"'})

    data = build_xlsx_bytes(report_type, headers, rows)
    return Response(
        content=data,
        media_type="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        headers={"Content-Disposition": f'attachment; filename="{filename}"'},
    )


@router.get("/finance/receipts/{receipt_no}/pdf")
def download_fee_receipt_pdf(
    receipt_no: str,
    user: dict = Depends(get_current_user),
):
    payment = fetch_one(
        """
        SELECT fp.*, s.student_code, s.name AS student_name, s.user_id, b.name AS branch_name, c.name AS course_name
        FROM fee_payments fp
        JOIN students s ON s.id = fp.student_id
        JOIN branches b ON b.id = fp.branch_id
        JOIN courses c ON c.id = s.course_id
        WHERE fp.receipt_no = %s
        """,
        (receipt_no,),
    )
    if not payment:
        raise HTTPException(status_code=404, detail="Receipt not found.")

    if user["role"] == "Student":
        stu = resolve_student_record(user)
        if not stu or int(stu["id"]) != int(payment["student_id"]):
            raise HTTPException(status_code=403, detail="Cannot download another student's receipt.")
    elif user["role"] not in ("Super Admin", "Accountant", "Branch Owner"):
        raise HTTPException(status_code=403, detail="Not authorized to download receipts.")

    lines = [
        f"Receipt Number : {payment['receipt_no']}",
        f"Student        : {payment['student_name']} ({payment['student_code']})",
        f"Branch         : {payment['branch_name']}",
        f"Course         : {payment['course_name']}",
        f"Payment Date   : {payment['payment_date']}",
        f"Payment Mode   : {payment['payment_mode']}",
        f"Reference / UTR: {payment['reference_no']}",
        f"Amount Paid    : INR {float(payment['amount']):,.2f}",
        f"Notes          : {payment.get('notes') or 'Verified Academy Fee Payment'}",
    ]
    pdf_bytes = build_pdf_bytes("Streamline Tech Academy - Official Fee Receipt", lines)
    return Response(
        content=pdf_bytes,
        media_type="application/pdf",
        headers={"Content-Disposition": f'attachment; filename="{receipt_no}.pdf"'},
    )
