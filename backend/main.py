import asyncio
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
import uvicorn
from backend.config import settings
from backend.routes.auth_routes import router as auth_router
from backend.routes.branches_routes import router as branches_router
from backend.routes.finance_routes import router as finance_router
from backend.routes.ca_routes import router as ca_router
from backend.routes.branch_access_routes import router as branch_access_router
from backend.routes.super_admin_routes import router as super_admin_router
from backend.routes.students_routes import router as students_router
from backend.routes.branch_owner_routes import router as branch_owner_router
from backend.routes.student_portal_routes import router as student_portal_router
from backend.routes.trainer_routes import router as trainer_router
from backend.routes.industry_routes import router as industry_router
from backend.routes.upload_export_routes import router as upload_export_router
from backend.services.reminder_scheduler import reminder_scheduler_loop


@asynccontextmanager
async def lifespan(_app: FastAPI):
    task = None
    if settings.REMINDER_AUTO_ENABLED:
        task = asyncio.create_task(reminder_scheduler_loop())
    try:
        yield
    finally:
        if task is not None:
            task.cancel()

app = FastAPI(
    title="Streamline Tech Academy ERP API",
    version="2.0.0",
    description="Python FastAPI + MySQL backend with RBAC, Accountant Branch Isolation, CA Approval Workflow, and Branch Owner Access Control.",
    lifespan=lifespan,
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

app.include_router(auth_router)
app.include_router(branches_router)
app.include_router(finance_router)
app.include_router(ca_router)
app.include_router(branch_access_router)
app.include_router(super_admin_router)
app.include_router(students_router)
app.include_router(branch_owner_router)
app.include_router(student_portal_router)
app.include_router(trainer_router)
app.include_router(industry_router)
app.include_router(upload_export_router)


if __name__ == "__main__":
    uvicorn.run("backend.main:app", host="127.0.0.1", port=settings.API_PORT, reload=False)
