import re
from functools import lru_cache
from pathlib import Path
from typing import Literal
from urllib.parse import parse_qs, urlencode, urlparse, urlunparse

from pydantic import model_validator
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT_ENV_FILE = Path(__file__).resolve().parents[3] / ".env"


class Settings(BaseSettings):
    model_config = SettingsConfigDict(
        env_file=ROOT_ENV_FILE,
        env_file_encoding="utf-8",
        extra="ignore",
    )

    APP_NAME: str = "Astroveda API"
    APP_ENV: str = "development"
    DEBUG: bool = False
    API_V1_PREFIX: str = "/api/v1"
    BACKEND_PORT: int

    DATABASE_URL: str = "postgresql://user:password@localhost/astroveda"
    REDIS_URL: str = "redis://localhost:6379/0"

    JWT_SECRET_KEY: str = "change-me"
    JWT_ALGORITHM: str = "HS256"
    JWT_ACCESS_TOKEN_EXPIRE_MINUTES: int = 60
    JWT_REFRESH_TOKEN_EXPIRE_DAYS: int = 30
    ADMIN_JWT_SECRET_KEY: str = "change-me-admin"
    ADMIN_ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    ADMIN_REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    ADMIN_INACTIVITY_TIMEOUT_MINUTES: int = 30
    SUPER_ADMIN_EMAIL: str | None = None
    SUPER_ADMIN_PASSWORD: str | None = None
    SUPER_ADMIN_FULL_NAME: str = "Super Admin"
    COOKIE_SECURE: bool = True
    COOKIE_HTTPONLY: bool = True
    COOKIE_SAMESITE: Literal["lax", "strict", "none"] = "lax"

    # OTP Auth
    OTP_PROVIDER: Literal["static", "exotel", "msg91", "twilio"] = "exotel"
    OTP_STATIC_CODE: str | None = None
    OTP_HASH_SECRET: str | None = None
    TERMS_VERSION: str = "1.0"

    # Exotel SMS (India DLT-compliant)
    EXOTEL_API_KEY: str | None = None
    EXOTEL_API_TOKEN: str | None = None
    EXOTEL_SID: str | None = None
    EXOTEL_SUBDOMAIN: str = "api.exotel.com"
    EXOTEL_SENDER_ID: str = "ASTVED"
    EXOTEL_DLT_ENTITY_ID: str | None = None
    EXOTEL_DLT_TEMPLATE_ID: str | None = None

    MSG91_AUTH_KEY: str | None = None
    MSG91_TEMPLATE_ID: str | None = None
    MSG91_SENDER_ID: str = "ASTVED"

    # Payment Gateway
    PAYMENT_PROVIDER: Literal["mock", "razorpay"] = "razorpay"
    RAZORPAY_KEY_ID: str | None = None
    RAZORPAY_KEY_SECRET: str | None = None
    RAZORPAY_WEBHOOK_SECRET: str | None = None

    # File Storage ("local" | "s3")
    STORAGE_PROVIDER: Literal["local", "s3"] = "local"
    LOCAL_UPLOAD_DIR: str = "uploads"
    BACKEND_PUBLIC_URL: str | None = None
    S3_BUCKET: str | None = None
    S3_REGION: str = "ap-south-1"
    S3_ACCESS_KEY_ID: str | None = None
    S3_SECRET_ACCESS_KEY: str | None = None
    S3_ENDPOINT_URL: str | None = None
    S3_PUBLIC_BASE_URL: str | None = None

    CORS_ORIGINS: list[str] = ["http://localhost:5173", "http://localhost:5174"]

    @model_validator(mode="after")
    def validate_otp_settings(self) -> "Settings":
        if self.APP_ENV.lower() == "production" and (
            self.OTP_PROVIDER == "static" or self.OTP_STATIC_CODE is not None
        ):
            raise ValueError("Static OTP is forbidden when APP_ENV='production'")
        if self.OTP_STATIC_CODE is not None and not re.fullmatch(r"\d{6}", self.OTP_STATIC_CODE):
            raise ValueError("OTP_STATIC_CODE must be set to a 6-digit string in .env")
        if self.APP_ENV.lower() == "production" and self.PAYMENT_PROVIDER == "mock":
            raise ValueError("PAYMENT_PROVIDER='mock' is forbidden when APP_ENV='production'")
        has_admin_email = bool(self.SUPER_ADMIN_EMAIL and self.SUPER_ADMIN_EMAIL.strip())
        has_admin_password = bool(self.SUPER_ADMIN_PASSWORD)
        if has_admin_email != has_admin_password:
            raise ValueError("Both SUPER_ADMIN_EMAIL and SUPER_ADMIN_PASSWORD must be set together in .env")
        if self.STORAGE_PROVIDER == "s3" and not (self.S3_BUCKET and self.S3_BUCKET.strip()):
            raise ValueError("S3_BUCKET is required when STORAGE_PROVIDER='s3'")
        return self

    @property
    def effective_otp_hash_secret(self) -> str:
        return self.OTP_HASH_SECRET or self.JWT_SECRET_KEY

    @property
    def async_database_url(self) -> str:
        """Convert standard Neon postgresql:// URL to asyncpg-compatible URL."""
        parsed = urlparse(self.DATABASE_URL)
        scheme = "postgresql+asyncpg"
        query = parse_qs(parsed.query)
        # asyncpg does not accept sslmode or channel_binding as URL query params
        query.pop("sslmode", None)
        query.pop("channel_binding", None)
        clean_query = urlencode(query, doseq=True)
        return urlunparse(parsed._replace(scheme=scheme, query=clean_query))

    @property
    def database_ssl_required(self) -> bool:
        """Enable TLS for Neon DB or any URL with sslmode=require."""
        return "neon.tech" in self.DATABASE_URL or "sslmode=require" in self.DATABASE_URL


@lru_cache
def get_settings() -> Settings:
    return Settings()


settings = get_settings()
