import json
import time
from typing import Literal, Optional
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from backend.audit_utils import create_notification, write_audit_log
from backend.auth import get_current_user, require_roles
from backend.db import db_transaction, fetch_all, fetch_one

router = APIRouter(prefix="/api/industry", tags=["industry"])


def _resolve_company(user: dict) -> dict:
    row = fetch_one(
        "SELECT * FROM companies WHERE user_id = %s OR LOWER(hr_email) = LOWER(%s) ORDER BY id ASC LIMIT 1",
        (user["id"], user["email"]),
    )
    if not row:
        row = fetch_one("SELECT * FROM companies ORDER BY id ASC LIMIT 1")
    if not row:
        raise HTTPException(status_code=404, detail="Company profile not found.")
    return row


class CompanyUpdatePayload(BaseModel):
    name: Optional[str] = None
    sector: Optional[str] = None
    city: Optional[str] = None
    hr_name: Optional[str] = None
    hr_phone: Optional[str] = None
    website: Optional[str] = None
    about: Optional[str] = None


class OpportunityCreatePayload(BaseModel):
    branch_id: Optional[int] = None
    title: str
    kind: Literal["Internship", "Full-Time"] = "Full-Time"
    work_mode: Literal["On-site", "Hybrid", "Remote"] = "Hybrid"
    location: str = "Pune"
    compensation: str
    required_skills: list[str] = []
    openings_count: int = 1
    deadline: Optional[str] = None


class ApplicationStatusPayload(BaseModel):
    status: Literal["Applied", "Shortlisted", "Interview", "Selected", "Offered", "Hired", "Rejected"]


class InterviewSchedulePayload(BaseModel):
    application_id: int
    round_name: str = "Technical Round"
    scheduled_date: str
    scheduled_time: str = "11:00 AM"
    mode: Literal["Online", "Offline"] = "Online"
    meeting_link: str = ""


class OfferCreatePayload(BaseModel):
    application_id: Optional[int] = None
    opportunity_id: Optional[int] = None
    student_id: int
    branch_id: Optional[int] = None
    role_title: str
    offer_type: Literal["Internship", "Full-Time"] = "Full-Time"
    compensation: str
    joining_date: Optional[str] = None
    location: str = "Pune"
    notes: str = ""


@router.get("/company")
def get_company_profile(user: dict = Depends(get_current_user)):
    comp = _resolve_company(user)
    return {"ok": True, "company": comp}


@router.put("/company")
def update_company_profile(payload: CompanyUpdatePayload, user: dict = Depends(require_roles("Company", "Super Admin"))):
    comp = _resolve_company(user)
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            UPDATE companies
            SET name = COALESCE(%s, name),
                sector = COALESCE(%s, sector),
                city = COALESCE(%s, city),
                hr_name = COALESCE(%s, hr_name),
                hr_phone = COALESCE(%s, hr_phone),
                website = COALESCE(%s, website),
                about = COALESCE(%s, about)
            WHERE id = %s
            """,
            (payload.name, payload.sector, payload.city, payload.hr_name, payload.hr_phone, payload.website, payload.about, comp["id"]),
        )
    return {"ok": True, "company": fetch_one("SELECT * FROM companies WHERE id = %s", (comp["id"],))}


@router.get("/opportunities")
def list_opportunities(user: dict = Depends(get_current_user)):
    rows = fetch_all(
        """
        SELECT jo.*, c.name AS company_name, c.sector, b.name AS branch_name
        FROM job_opportunities jo
        JOIN companies c ON c.id = jo.company_id
        LEFT JOIN branches b ON b.id = jo.branch_id
        ORDER BY jo.id DESC
        """
    )
    return {"ok": True, "opportunities": rows}


@router.post("/opportunities")
def create_opportunity(payload: OpportunityCreatePayload, user: dict = Depends(require_roles("Company", "Super Admin"))):
    comp = _resolve_company(user)
    opp_code = f"OPP-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO job_opportunities (opp_code, company_id, branch_id, title, kind, work_mode, location, compensation, required_skills_json, openings_count, deadline, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'Open')
            """,
            (opp_code, comp["id"], payload.branch_id, payload.title.strip(), payload.kind, payload.work_mode, payload.location.strip(), payload.compensation.strip(), json.dumps(payload.required_skills), payload.openings_count, payload.deadline),
        )
        oid = cur.lastrowid
    return {"ok": True, "id": oid, "opp_code": opp_code}


@router.get("/candidates")
def list_talent_candidates(user: dict = Depends(require_roles("Company", "Super Admin", "Trainer"))):
    rows = fetch_all(
        """
        SELECT s.id, s.student_code, s.name, s.email, b.name AS branch, c.name AS course
        FROM students s
        JOIN branches b ON b.id = s.branch_id
        JOIN courses c ON c.id = s.course_id
        ORDER BY s.id
        """
    )
    return {"ok": True, "candidates": rows}


@router.get("/applications")
def list_applications(user: dict = Depends(require_roles("Company", "Super Admin", "Trainer"))):
    rows = fetch_all(
        """
        SELECT ja.*, s.student_code, s.name AS student_name, s.email AS student_email,
               jo.title AS role_title, c.name AS company_name
        FROM job_applications ja
        JOIN students s ON s.id = ja.student_id
        JOIN job_opportunities jo ON jo.id = ja.opportunity_id
        JOIN companies c ON c.id = jo.company_id
        ORDER BY ja.id DESC
        """
    )
    return {"ok": True, "applications": rows}


@router.post("/applications/{app_id}/status")
def update_application_status(app_id: int, payload: ApplicationStatusPayload, user: dict = Depends(require_roles("Company", "Super Admin", "Trainer"))):
    app_row = fetch_one("SELECT id, student_id FROM job_applications WHERE id = %s", (app_id,))
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE job_applications SET status = %s WHERE id = %s", (payload.status, app_id))
    return {"ok": True, "status": payload.status}


@router.get("/interviews")
def list_interviews(user: dict = Depends(require_roles("Company", "Super Admin", "Trainer"))):
    rows = fetch_all(
        """
        SELECT i.*, s.name AS student_name, c.name AS company_name
        FROM interviews i
        JOIN students s ON s.id = i.student_id
        JOIN companies c ON c.id = i.company_id
        ORDER BY i.scheduled_date DESC, i.id DESC
        """
    )
    return {"ok": True, "interviews": rows}


@router.post("/interviews")
def schedule_interview(payload: InterviewSchedulePayload, user: dict = Depends(require_roles("Company", "Super Admin"))):
    app_row = fetch_one(
        """
        SELECT ja.id, ja.student_id, jo.company_id
        FROM job_applications ja
        JOIN job_opportunities jo ON jo.id = ja.opportunity_id
        WHERE ja.id = %s
        """,
        (payload.application_id,),
    )
    if not app_row:
        raise HTTPException(status_code=404, detail="Application not found.")
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO interviews (application_id, student_id, company_id, round_name, scheduled_date, scheduled_time, mode, meeting_link, status)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, 'Scheduled')
            """,
            (app_row["id"], app_row["student_id"], app_row["company_id"], payload.round_name, payload.scheduled_date, payload.scheduled_time, payload.mode, payload.meeting_link.strip()),
        )
        iid = cur.lastrowid
        cur.execute("UPDATE job_applications SET status = 'Interview' WHERE id = %s", (app_row["id"],))
    return {"ok": True, "id": iid, "status": "Scheduled"}


@router.get("/offers")
def list_offers(user: dict = Depends(require_roles("Company", "Super Admin", "Branch Owner"))):
    rows = fetch_all(
        """
        SELECT o.*, s.name AS student_name, s.student_code, c.name AS company_name
        FROM job_offers o
        JOIN students s ON s.id = o.student_id
        JOIN companies c ON c.id = o.company_id
        ORDER BY o.id DESC
        """
    )
    return {"ok": True, "offers": rows}


@router.post("/offers")
def release_offer(payload: OfferCreatePayload, user: dict = Depends(require_roles("Company", "Super Admin"))):
    comp = _resolve_company(user)
    stu = fetch_one("SELECT id, branch_id, name FROM students WHERE id = %s", (payload.student_id,))
    if not stu:
        raise HTTPException(status_code=404, detail="Student not found.")
    code = f"OFR-{int(time.time() * 1000) % 100000}"
    with db_transaction() as (_conn, cur):
        cur.execute(
            """
            INSERT INTO job_offers (offer_code, application_id, opportunity_id, company_id, student_id, branch_id, role_title, offer_type, compensation, joining_date, location, notes, status, released_on)
            VALUES (%s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, %s, 'Offered', CURDATE())
            """,
            (code, payload.application_id, payload.opportunity_id, comp["id"], stu["id"], payload.branch_id or stu["branch_id"], payload.role_title.strip(), payload.offer_type, payload.compensation.strip(), payload.joining_date, payload.location.strip(), payload.notes.strip()),
        )
        oid = cur.lastrowid
        if payload.application_id:
            cur.execute("UPDATE job_applications SET status = 'Offered' WHERE id = %s", (payload.application_id,))
        create_notification(
            cur,
            target_role="Student",
            branch_id=int(stu["branch_id"]),
            alert_type="offer",
            title=f"New Job Offer from {comp['name']}",
            message=f"Offer {code} for {payload.role_title} ({payload.compensation}) released.",
        )
    return {"ok": True, "id": oid, "offer_code": code, "status": "Offered"}


@router.get("/invoices")
def list_corporate_invoices(user: dict = Depends(require_roles("Company", "Super Admin", "Accountant"))):
    rows = fetch_all(
        """
        SELECT ci.*, c.name AS company_name, b.name AS branch_name
        FROM corporate_invoices ci
        JOIN companies c ON c.id = ci.company_id
        JOIN branches b ON b.id = ci.branch_id
        ORDER BY ci.id DESC
        """
    )
    return {"ok": True, "invoices": rows}


@router.post("/invoices/{invoice_id}/pay")
def pay_corporate_invoice(invoice_id: int, user: dict = Depends(require_roles("Company", "Super Admin", "Accountant"))):
    inv = fetch_one("SELECT ci.*, c.name AS company_name FROM corporate_invoices ci JOIN companies c ON c.id = ci.company_id WHERE ci.id = %s", (invoice_id,))
    if not inv:
        raise HTTPException(status_code=404, detail="Corporate invoice not found.")
    if inv["status"] == "Paid":
        return {"ok": True, "message": "Invoice already paid."}
    txn_code = f"TXN-{int(time.time() * 1000) % 1000000}"
    with db_transaction() as (_conn, cur):
        cur.execute("UPDATE corporate_invoices SET status = 'Paid', paid_at = NOW() WHERE id = %s", (invoice_id,))
        cur.execute(
            """
            INSERT INTO financial_transactions (txn_code, txn_date, txn_type, branch_id, party_name, amount, payment_mode, reference_no, status, created_by)
            VALUES (%s, CURDATE(), 'Fee', %s, %s, %s, 'Bank Transfer', %s, 'Completed', %s)
            """,
            (txn_code, inv["branch_id"], inv["company_name"], inv["amount"], inv["invoice_code"], user["id"]),
        )
        write_audit_log(
            cur,
            actor=user,
            action="PAY_CORPORATE_INVOICE",
            entity_type="corporate_invoices",
            entity_id=inv["invoice_code"],
            branch_id=int(inv["branch_id"]),
            new_values={"amount": float(inv["amount"]), "txn_code": txn_code},
        )
    return {"ok": True, "txn_code": txn_code, "status": "Paid"}
