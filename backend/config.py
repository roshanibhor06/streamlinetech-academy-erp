import os
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")


class Settings:
    API_PORT: int = int(os.getenv("API_PORT") or os.getenv("PORT") or 4000)
    MYSQL_HOST: str = (os.getenv("MYSQL_HOST") or "localhost").strip()
    MYSQL_PORT: int = int(os.getenv("MYSQL_PORT") or 3306)
    MYSQL_USER: str = (os.getenv("MYSQL_USER") or "root").strip()
    MYSQL_PASSWORD: str = os.getenv("MYSQL_PASSWORD") or ""
    MYSQL_DATABASE: str = (os.getenv("MYSQL_DATABASE") or "academy_erp_finance").strip()

    JWT_SECRET: str = (os.getenv("JWT_SECRET") or "streamline-erp-dev-jwt-secret-change-in-prod").strip()
    JWT_ALGORITHM: str = "HS256"
    JWT_EXPIRES_HOURS: int = 12

    SMTP_HOST: str = (os.getenv("SMTP_HOST") or "").strip()
    SMTP_PORT: int = int(os.getenv("SMTP_PORT") or 587)
    SMTP_USER: str = (os.getenv("SMTP_USER") or "").strip()
    SMTP_PASS: str = (os.getenv("SMTP_PASS") or "").replace(" ", "")
    SMTP_FROM_NAME: str = (os.getenv("SMTP_FROM_NAME") or "Streamline Tech ERP").strip()

    TWILIO_ACCOUNT_SID: str = (os.getenv("TWILIO_ACCOUNT_SID") or "").strip()
    TWILIO_AUTH_TOKEN: str = (os.getenv("TWILIO_AUTH_TOKEN") or "").strip()
    TWILIO_WHATSAPP_FROM: str = (os.getenv("TWILIO_WHATSAPP_FROM") or "+17372508034").strip()
    TWILIO_CONTENT_SID: str = (os.getenv("TWILIO_CONTENT_SID") or "").strip()
    TWILIO_USE_FREEFORM_BODY: bool = (os.getenv("TWILIO_USE_FREEFORM_BODY") or "false").lower() == "true"

    WHATSAPP_API_KEY: str = (os.getenv("WHATSAPP_API_KEY") or "").strip()
    WHATSAPP_PHONE_NUMBER_ID: str = (os.getenv("WHATSAPP_PHONE_NUMBER_ID") or "").strip()
    WHATSAPP_TEMPLATE_NAME: str = (os.getenv("WHATSAPP_TEMPLATE_NAME") or "").strip()
    REMINDER_DRY_RUN: bool = (os.getenv("REMINDER_DRY_RUN") or "true").lower() != "false"


settings = Settings()
