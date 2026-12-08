"""Image upload validation, sanitization, resizing, and safe path checks."""

import re
from io import BytesIO
from pathlib import Path
from uuid import uuid4

from fastapi import HTTPException, UploadFile, status
from PIL import Image, ImageOps, UnidentifiedImageError

ALLOWED_MIME_TYPES: dict[str, str] = {
    "image/jpeg": "JPEG",
    "image/png": "PNG",
    "image/webp": "WEBP",
}
ALLOWED_PIL_FORMATS: dict[str, str] = {
    "JPEG": "jpg",
    "PNG": "png",
    "WEBP": "webp",
}

UPLOAD_FILENAME_RE = re.compile(r"^[a-f0-9]{32}\.(jpg|png|webp)$")
SEED_FILENAME_RE = re.compile(r"^[a-z0-9_-]+\.(svg|png)$")


async def validate_and_save_image(
    upload: UploadFile,
    upload_dir: Path,
    max_bytes: int = 5 * 1024 * 1024,
    max_dimension: int = 1024,
) -> tuple[str, Path]:
    """Validate MIME + image header, strip EXIF, resize <= 1024px, and save with uuid4 name."""
    content_type = (upload.content_type or "").lower().strip()
    if content_type not in ALLOWED_MIME_TYPES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Unsupported image MIME type. Allowed types: JPEG, PNG, WEBP.",
        )

    raw_bytes = await upload.read(max_bytes + 1)
    if len(raw_bytes) == 0:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Uploaded image file is empty.",
        )
    if len(raw_bytes) > max_bytes:
        raise HTTPException(
            status_code=413,
            detail="Image exceeds the 5 MB maximum upload limit.",
        )

    try:
        with Image.open(BytesIO(raw_bytes)) as probe:
            probe.verify()
        with Image.open(BytesIO(raw_bytes)) as img:
            detected_format = (img.format or "").upper()
            if detected_format not in ALLOWED_PIL_FORMATS:
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid or spoofed image file header.",
                )
            transposed = ImageOps.exif_transpose(img)
            if transposed.width > max_dimension or transposed.height > max_dimension:
                transposed.thumbnail((max_dimension, max_dimension), Image.Resampling.LANCZOS)

            if detected_format == "JPEG" and transposed.mode not in ("RGB", "L"):
                transposed = transposed.convert("RGB")
            elif detected_format in ("PNG", "WEBP") and transposed.mode == "P":
                transposed = transposed.convert("RGBA")

            ext = ALLOWED_PIL_FORMATS[detected_format]
            safe_name = f"{uuid4().hex}.{ext}"
            upload_dir.mkdir(parents=True, exist_ok=True)
            dest = (upload_dir / safe_name).resolve()
            if dest.parent != upload_dir.resolve():
                raise HTTPException(
                    status_code=status.HTTP_400_BAD_REQUEST,
                    detail="Invalid destination path.",
                )

            save_kwargs: dict[str, object] = {"optimize": True}
            if detected_format in ("JPEG", "WEBP"):
                save_kwargs["quality"] = 85
            transposed.save(dest, format=detected_format, **save_kwargs)
    except HTTPException:
        raise
    except (UnidentifiedImageError, OSError, ValueError) as exc:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="File is not a valid image.",
        ) from exc

    return safe_name, dest


def validate_upload_filename(filename: str) -> str:
    """Validate that an uploaded filename matches the strict uuid4 pattern."""
    if not UPLOAD_FILENAME_RE.match(filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid image filename.",
        )
    return filename


def validate_seed_filename(filename: str) -> str:
    """Validate that a seed asset filename matches the allowlisted pattern."""
    if not SEED_FILENAME_RE.match(filename):
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Invalid seed asset filename.",
        )
    return filename
