import asyncio
import re
import uuid
from pathlib import Path

from fastapi import UploadFile

from app.core.config import settings
from app.core.exceptions import AppException

ALLOWED_IMAGE_TYPES: dict[str, str] = {
    "image/png": "png",
    "image/jpeg": "jpg",
    "image/webp": "webp",
}
MAX_IMAGE_BYTES = 5 * 1024 * 1024  # 5 MB
BACKEND_ROOT = Path(__file__).resolve().parents[2]


def get_local_upload_root() -> Path:
    configured = Path(settings.LOCAL_UPLOAD_DIR)
    return configured if configured.is_absolute() else BACKEND_ROOT / configured


def _sanitize_folder(folder: str) -> str:
    cleaned = re.sub(r"[^a-zA-Z0-9_-]", "", folder.strip().lower())
    return cleaned or "uploads"


def _build_s3_url(key: str) -> str:
    if settings.S3_PUBLIC_BASE_URL:
        return f"{settings.S3_PUBLIC_BASE_URL.rstrip('/')}/{key}"
    if settings.S3_ENDPOINT_URL:
        return f"{settings.S3_ENDPOINT_URL.rstrip('/')}/{settings.S3_BUCKET}/{key}"
    return f"https://{settings.S3_BUCKET}.s3.{settings.S3_REGION}.amazonaws.com/{key}"


def _upload_to_s3_sync(key: str, data: bytes, content_type: str) -> str:
    try:
        import boto3
    except ImportError as exc:
        raise AppException(
            code="STORAGE_MISCONFIGURED",
            message="boto3 is required when STORAGE_PROVIDER='s3'",
            status_code=500,
        ) from exc

    client_kwargs: dict[str, str] = {"region_name": settings.S3_REGION}
    if settings.S3_ACCESS_KEY_ID and settings.S3_SECRET_ACCESS_KEY:
        client_kwargs["aws_access_key_id"] = settings.S3_ACCESS_KEY_ID
        client_kwargs["aws_secret_access_key"] = settings.S3_SECRET_ACCESS_KEY
    if settings.S3_ENDPOINT_URL:
        client_kwargs["endpoint_url"] = settings.S3_ENDPOINT_URL

    client = boto3.client("s3", **client_kwargs)
    client.put_object(
        Bucket=settings.S3_BUCKET,
        Key=key,
        Body=data,
        ContentType=content_type,
    )
    return _build_s3_url(key)


async def upload_image(
    file: UploadFile,
    folder: str = "products",
    base_url: str | None = None,
) -> str:
    """Persist an uploaded image to local disk or S3 and return its public URL."""
    content_type = (file.content_type or "").lower()
    ext = ALLOWED_IMAGE_TYPES.get(content_type)
    if not ext:
        raise AppException(
            code="INVALID_FILE_TYPE",
            message="Only PNG, JPEG, and WebP images are allowed",
            status_code=400,
        )

    data = await file.read()
    if not data:
        raise AppException(code="EMPTY_FILE", message="Uploaded file is empty", status_code=400)
    if len(data) > MAX_IMAGE_BYTES:
        raise AppException(
            code="FILE_TOO_LARGE",
            message="Image size must be 5 MB or less",
            status_code=400,
        )

    safe_folder = _sanitize_folder(folder)
    key = f"{safe_folder}/{uuid.uuid4().hex}.{ext}"

    if settings.STORAGE_PROVIDER == "s3":
        return await asyncio.to_thread(_upload_to_s3_sync, key, data, content_type)

    upload_root = get_local_upload_root()
    target = upload_root / key
    target.parent.mkdir(parents=True, exist_ok=True)
    await asyncio.to_thread(target.write_bytes, data)

    origin = (settings.BACKEND_PUBLIC_URL or base_url or "").rstrip("/")
    return f"{origin}/uploads/{key}" if origin else f"/uploads/{key}"
