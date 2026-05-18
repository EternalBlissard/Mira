from __future__ import annotations

import os
import uuid
import logging

from fastapi import APIRouter, UploadFile, File, HTTPException

log = logging.getLogger("mira.upload")
router = APIRouter()

UPLOAD_DIR = "/tmp/mira_uploads"
MAX_SIZE = 10 * 1024 * 1024  # 10 MB
ALLOWED_TYPES = {"image/jpeg", "image/png"}
EXT_MAP = {"image/jpeg": "jpg", "image/png": "png"}


@router.post("/api/upload")
async def upload_image(file: UploadFile = File(...)):
    if file.content_type not in ALLOWED_TYPES:
        raise HTTPException(400, f"Only JPG/PNG accepted, got {file.content_type}")

    data = await file.read()
    if len(data) > MAX_SIZE:
        raise HTTPException(400, f"File too large ({len(data)} bytes). Max 10MB.")

    os.makedirs(UPLOAD_DIR, exist_ok=True)
    ext = EXT_MAP.get(file.content_type, "jpg")
    filename = f"{uuid.uuid4().hex}.{ext}"
    path = os.path.join(UPLOAD_DIR, filename)

    with open(path, "wb") as f:
        f.write(data)

    host = os.environ.get("MIRA_HOST", "http://localhost:8000")
    image_url = f"{host}/uploads/{filename}"
    log.info("Saved upload: %s -> %s", file.filename, image_url)

    return {"image_url": image_url, "filename": filename}