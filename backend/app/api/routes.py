"""FastAPI route handlers for PixelForge image processing, jobs, downloads, and analytics."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from typing import Optional

from fastapi import APIRouter, Depends, File, HTTPException, Query, Request, UploadFile, status
from fastapi.responses import FileResponse

from app.core.config import RESIZE_PRESETS
from app.models.schemas import (
    AnalyticsStatsResponse,
    BatchProcessRequest,
    CompressionOptions,
    CompressRequest,
    ConversionOptions,
    ConvertRequest,
    ImageMetadata,
    JobResponse,
    RecentJobSummary,
    ResizeRequest,
    UploadRejectedFile,
    UploadResponse,
)
from app.services.batch_processor import BatchProcessor
from app.services.storage import StorageService
from app.services.validator import ImageValidationError, validate_image_bytes
from app.utils.file_security import sanitize_filename


router = APIRouter()


def get_storage(request: Request) -> StorageService:
    return request.app.state.storage


def get_batch_processor(request: Request) -> BatchProcessor:
    return request.app.state.batch_processor


@router.get("/health", tags=["System"])
def health_check(storage: StorageService = Depends(get_storage)) -> dict:
    """Return service health status, version, and active configuration limits."""
    return {
        "status": "ok",
        "app": storage.settings.app_name,
        "version": "1.0.0",
        "limits": {
            "max_file_size_mb": storage.settings.max_file_size_mb,
            "max_batch_files": storage.settings.max_batch_files,
            "max_image_pixels": storage.settings.max_image_pixels,
            "max_dimension": storage.settings.max_dimension,
        },
        "presets": RESIZE_PRESETS,
    }


@router.get("/api/v1/presets", tags=["System"])
def get_presets(storage: StorageService = Depends(get_storage)) -> dict:
    """Return built-in dimension presets and runtime upload/processing limits."""
    return {
        "presets": RESIZE_PRESETS,
        "limits": {
            "max_file_size_mb": storage.settings.max_file_size_mb,
            "max_batch_files": storage.settings.max_batch_files,
            "max_image_pixels": storage.settings.max_image_pixels,
            "max_dimension": storage.settings.max_dimension,
            "temp_ttl_hours": storage.settings.temp_ttl_hours,
        },
    }


@router.post(
    "/api/v1/images/upload",
    response_model=UploadResponse,
    status_code=status.HTTP_201_CREATED,
    tags=["Images"],
)
async def upload_images(
    files: list[UploadFile] = File(...),
    storage: StorageService = Depends(get_storage),
) -> UploadResponse:
    """Upload one or more images, validate magic bytes and integrity, and store safely."""
    if not files:
        raise HTTPException(status_code=status.HTTP_400_BAD_REQUEST, detail="No files provided.")

    if len(files) > storage.settings.max_batch_files:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Too many files. Maximum allowed per batch is {storage.settings.max_batch_files}.",
        )

    uploaded: list[ImageMetadata] = []
    rejected: list[UploadRejectedFile] = []

    for upload in files:
        orig_name = upload.filename or "untitled"
        safe_name = sanitize_filename(orig_name)
        try:
            # Read at most limit + 1 byte so oversized payloads are caught fast
            limit = storage.settings.max_file_size_bytes
            raw_bytes = await upload.read(limit + 1)
            info = validate_image_bytes(
                raw_bytes,
                declared_mime_type=upload.content_type,
                max_size_bytes=limit,
            )
            image_id = str(uuid.uuid4())
            # Ensure stored filename has an extension matching detected format if none
            if "." not in safe_name:
                safe_name = f"{safe_name}.{info.detected_format.lower()}"

            meta = ImageMetadata(
                image_id=image_id,
                original_filename=orig_name,
                safe_filename=safe_name,
                detected_format=info.detected_format,
                mime_type=info.mime_type,
                declared_mime_type=info.declared_mime_type,
                mime_mismatch=info.mime_mismatch,
                width=info.width,
                height=info.height,
                file_size_bytes=info.file_size_bytes,
                color_mode=info.color_mode,
                has_transparency=info.has_transparency,
                exif_orientation=info.exif_orientation,
                uploaded_at=datetime.now(timezone.utc),
                preview_url=f"/api/v1/images/{image_id}/preview",
            )
            storage.save_upload(meta, raw_bytes)
            uploaded.append(meta)
        except ImageValidationError as exc:
            rejected.append(UploadRejectedFile(filename=orig_name, error=str(exc)))
        finally:
            await upload.close()

    if not uploaded:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail={
                "message": rejected[0].error if len(rejected) == 1 else "All uploaded files failed validation.",
                "rejected": [r.model_dump() for r in rejected],
            },
        )

    return UploadResponse(
        uploaded=uploaded,
        rejected=rejected,
        total_uploaded=len(uploaded),
        total_rejected=len(rejected),
    )


def _ensure_upload_exists(storage: StorageService, image_id: str) -> None:
    if not storage.get_upload(image_id):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Image '{image_id}' not found.",
        )


@router.post("/api/v1/images/resize", response_model=JobResponse, tags=["Processing"])
def resize_single_image(
    payload: ResizeRequest,
    storage: StorageService = Depends(get_storage),
    processor: BatchProcessor = Depends(get_batch_processor),
) -> JobResponse:
    """Resize a previously uploaded image with aspect-ratio protection."""
    _ensure_upload_exists(storage, payload.image_id)
    job = processor.process_job(
        image_ids=[payload.image_id],
        job_type="resize",
        enable_resize=True,
        resize_options=payload.resize,
        compression_options=CompressionOptions(
            jpeg_quality=payload.quality,
            webp_quality=payload.quality,
        ),
        conversion_options=ConversionOptions(
            target_format=payload.output_format,
            background_color=payload.background_color,
        ),
    )
    if job.status == "failed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=job.items[0].error or "Resize failed.",
        )
    return job


@router.post("/api/v1/images/compress", response_model=JobResponse, tags=["Processing"])
def compress_single_image(
    payload: CompressRequest,
    storage: StorageService = Depends(get_storage),
    processor: BatchProcessor = Depends(get_batch_processor),
) -> JobResponse:
    """Compress a previously uploaded image using JPEG, PNG, or WEBP optimization."""
    _ensure_upload_exists(storage, payload.image_id)
    job = processor.process_job(
        image_ids=[payload.image_id],
        job_type="compress",
        enable_resize=False,
        compression_options=payload.compression,
        conversion_options=ConversionOptions(
            target_format=payload.output_format,
            background_color=payload.background_color,
        ),
    )
    if job.status == "failed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=job.items[0].error or "Compression failed.",
        )
    return job


@router.post("/api/v1/images/convert", response_model=JobResponse, tags=["Processing"])
def convert_single_image(
    payload: ConvertRequest,
    storage: StorageService = Depends(get_storage),
    processor: BatchProcessor = Depends(get_batch_processor),
) -> JobResponse:
    """Convert an uploaded image to JPEG, PNG, or WEBP with alpha background handling."""
    _ensure_upload_exists(storage, payload.image_id)
    job = processor.process_job(
        image_ids=[payload.image_id],
        job_type="convert",
        enable_resize=False,
        compression_options=CompressionOptions(
            jpeg_quality=payload.quality,
            webp_quality=payload.quality,
        ),
        conversion_options=ConversionOptions(
            target_format=payload.target_format,
            background_color=payload.background_color,
        ),
    )
    if job.status == "failed":
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=job.items[0].error or "Format conversion failed.",
        )
    return job


@router.post("/api/v1/images/batch-process", response_model=JobResponse, tags=["Processing"])
def batch_process_images(
    payload: BatchProcessRequest,
    processor: BatchProcessor = Depends(get_batch_processor),
) -> JobResponse:
    """Process multiple uploaded images with unified resize, compression, and conversion settings."""
    return processor.process_job(
        image_ids=payload.image_ids,
        job_type="batch",
        enable_resize=payload.enable_resize,
        resize_options=payload.resize,
        compression_options=payload.compression,
        conversion_options=payload.conversion,
    )


@router.get("/api/v1/jobs", response_model=list[RecentJobSummary], tags=["Jobs"])
def list_jobs(
    limit: int = Query(default=25, ge=1, le=100),
    storage: StorageService = Depends(get_storage),
) -> list[RecentJobSummary]:
    """List recent processing jobs for the History and Dashboard views."""
    return storage.list_jobs(limit=limit)


@router.get("/api/v1/jobs/{job_id}", response_model=JobResponse, tags=["Jobs"])
def get_job_details(
    job_id: str,
    storage: StorageService = Depends(get_storage),
) -> JobResponse:
    """Retrieve status, per-image metrics, and download URLs for a job."""
    job = storage.get_job(job_id)
    if not job:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Job '{job_id}' not found.")
    return job


@router.get("/api/v1/images/{image_id}/preview", tags=["Downloads"])
def preview_original_image(
    image_id: str,
    storage: StorageService = Depends(get_storage),
) -> FileResponse:
    """Serve the unmodified original uploaded image inline for comparison."""
    rec = storage.get_upload(image_id)
    path = storage.get_upload_path(image_id)
    if not rec or not path:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Image '{image_id}' not found.")
    return FileResponse(path=path, media_type=rec["mime_type"])


@router.get("/api/v1/images/{image_id}/download", tags=["Downloads"])
def download_image(
    image_id: str,
    inline: bool = Query(default=False),
    storage: StorageService = Depends(get_storage),
) -> FileResponse:
    """Download a processed result (or original image) by result_id or image_id."""
    resolved = storage.resolve_download_target(image_id)
    if not resolved:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Image '{image_id}' not found.")
    path, filename, mime_type = resolved
    disposition = "inline" if inline else "attachment"
    return FileResponse(
        path=path,
        media_type=mime_type,
        filename=filename if not inline else None,
        headers={"Content-Disposition": f'{disposition}; filename="{filename}"'},
    )


@router.get("/api/v1/jobs/{job_id}/download-zip", tags=["Downloads"])
def download_job_zip(
    job_id: str,
    storage: StorageService = Depends(get_storage),
) -> FileResponse:
    """Download all successfully processed files from a job as a secure ZIP archive."""
    zip_path = storage.get_job_zip_path(job_id)
    if not zip_path:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"ZIP archive for job '{job_id}' not found.",
        )
    return FileResponse(
        path=zip_path,
        media_type="application/zip",
        filename=f"pixelforge_batch_{job_id[:8]}.zip",
    )


@router.delete("/api/v1/jobs/{job_id}", tags=["Jobs"])
def delete_job(
    job_id: str,
    storage: StorageService = Depends(get_storage),
) -> dict:
    """Delete a processing job and remove all its temporary processed files and ZIPs."""
    deleted = storage.delete_job(job_id)
    if not deleted:
        raise HTTPException(status_code=status.HTTP_404_NOT_FOUND, detail=f"Job '{job_id}' not found.")
    return {"deleted": True, "job_id": job_id}


@router.get("/api/v1/stats", response_model=AnalyticsStatsResponse, tags=["Analytics"])
def get_analytics_stats(
    storage: StorageService = Depends(get_storage),
) -> AnalyticsStatsResponse:
    """Return real aggregated processing statistics from the SQLite store."""
    return storage.get_analytics_stats()


@router.post("/api/v1/cleanup", tags=["System"])
def trigger_cleanup(storage: StorageService = Depends(get_storage)) -> dict:
    """Remove expired temporary upload and job directories older than configured TTL."""
    result = storage.cleanup_expired_temp_files()
    return {"status": "ok", **result}
