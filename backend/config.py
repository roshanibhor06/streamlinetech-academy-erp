import os
from pathlib import Path
from dotenv import load_dotenv

ROOT_DIR = Path(__file__).resolve().parent.parent
load_dotenv(ROOT_DIR / ".env")


class Settings:
    API_PORT: int = int(os.getenv("API_PORT") or os.getenv("PORT") or 8000)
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

    EMAIL_PROVIDER: str = (os.getenv("EMAIL_PROVIDER") or "resend").strip().lower()
    RESEND_API_KEY: str = (os.getenv("RESEND_API_KEY") or "").strip()
    RESEND_FROM_EMAIL: str = (
        os.getenv("RESEND_FROM_EMAIL") or "Streamline Tech Academy <onboarding@resend.dev>"
    ).strip()
    CA_EMAIL_TARGET_OVERRIDE: str = (os.getenv("CA_EMAIL_TARGET_OVERRIDE") or "").strip()

    TWILIO_ACCOUNT_SID: str = (os.getenv("TWILIO_ACCOUNT_SID") or "").strip()
    TWILIO_AUTH_TOKEN: str = (os.getenv("TWILIO_AUTH_TOKEN") or "").strip()
    TWILIO_WHATSAPP_FROM: str = (os.getenv("TWILIO_WHATSAPP_FROM") or "+17372508034").strip()
    TWILIO_CONTENT_SID: str = (os.getenv("TWILIO_CONTENT_SID") or "").strip()
    TWILIO_USE_FREEFORM_BODY: bool = (os.getenv("TWILIO_USE_FREEFORM_BODY") or "false").lower() == "true"

    # WHATSAPP_PROVIDER: str = (os.getenv("WHATSAPP_PROVIDER") or "auto").strip().lower()
    # WHATSAPP_API_KEY: str = (os.getenv("WHATSAPP_API_KEY") or "").strip()
    # WHATSAPP_PHONE_NUMBER_ID: str = (os.getenv("WHATSAPP_PHONE_NUMBER_ID") or "").strip()
    # WHATSAPP_TEMPLATE_NAME: str = (os.getenv("WHATSAPP_TEMPLATE_NAME") or "").strip()
    # WHATSAPP_LANGUAGE_CODE: str = (os.getenv("WHATSAPP_LANGUAGE_CODE") or "en_US").strip()

    WHATSAPP_PROVIDER: str = (os.getenv("WHATSAPP_PROVIDER") or "auto").strip().lower()
    WHATSAPP_ACCESS_TOKEN: str = (
        os.getenv("WHATSAPP_ACCESS_TOKEN") or os.getenv("WHATSAPP_API_KEY") or ""
    ).strip()
    WHATSAPP_API_KEY: str = WHATSAPP_ACCESS_TOKEN
    WHATSAPP_PHONE_NUMBER_ID: str = (os.getenv("WHATSAPP_PHONE_NUMBER_ID") or "").strip()
    WHATSAPP_BUSINESS_ACCOUNT_ID: str = (os.getenv("WHATSAPP_BUSINESS_ACCOUNT_ID") or "").strip()
    WHATSAPP_GRAPH_VERSION: str = (os.getenv("WHATSAPP_GRAPH_VERSION") or "v27.0").strip()
    WHATSAPP_TEMPLATE_NAME: str = (os.getenv("WHATSAPP_TEMPLATE_NAME") or "").strip()
    WHATSAPP_TEMPLATE_LANG: str = (
        os.getenv("WHATSAPP_TEMPLATE_LANG") or os.getenv("WHATSAPP_LANGUAGE_CODE") or "en_US"
    ).strip()
    WHATSAPP_LANGUAGE_CODE: str = WHATSAPP_TEMPLATE_LANG
    WHATSAPP_VERIFY_TOKEN: str = (os.getenv("WHATSAPP_VERIFY_TOKEN") or "").strip()



    CALLMEBOT_API_KEY: str = (os.getenv("CALLMEBOT_API_KEY") or "").strip()
    CALLMEBOT_PHONE: str = (os.getenv("CALLMEBOT_PHONE") or "").strip()
    WHATSAPP_TARGET_OVERRIDE: str = (os.getenv("WHATSAPP_TARGET_OVERRIDE") or "").strip()

    REMINDER_DRY_RUN: bool = (os.getenv("REMINDER_DRY_RUN") or "true").lower() != "false"
    REMINDER_AUTO_ENABLED: bool = (os.getenv("REMINDER_AUTO_ENABLED") or "false").lower() == "true"
    REMINDER_AUTO_INTERVAL_MINUTES: int = max(1, int(os.getenv("REMINDER_AUTO_INTERVAL_MINUTES") or 60))


settings = Settings()
