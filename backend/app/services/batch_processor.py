"""Batch image processing orchestrator with per-item fault isolation and secure ZIP export."""

from __future__ import annotations

import uuid
from datetime import datetime, timezone
from pathlib import Path
from typing import Literal, Optional

from app.core.config import FORMAT_EXTENSIONS
from app.models.schemas import (
    CompressionOptions,
    ConversionOptions,
    JobResponse,
    ProcessedImageResult,
    ResizeOptions,
)
from app.services.compressor import encode_and_compress
from app.services.converter import normalize_output_format
from app.services.resizer import resize_image
from app.services.storage import StorageService
from app.services.validator import load_preprocessed_image
from app.utils.file_security import create_secure_zip, safe_resolve, sanitize_filename


class BatchProcessor:
    """Executes single-image and multi-image pipelines safely without altering originals."""

    def __init__(self, storage: StorageService) -> None:
        self.storage = storage

    def process_job(
        self,
        image_ids: list[str],
        job_type: Literal["resize", "compress", "convert", "batch"],
        enable_resize: bool = False,
        resize_options: Optional[ResizeOptions] = None,
        compression_options: Optional[CompressionOptions] = None,
        conversion_options: Optional[ConversionOptions] = None,
    ) -> JobResponse:
        job_id = str(uuid.uuid4())
        created_at = datetime.now(timezone.utc)
        job_dir = self.storage.get_job_dir(job_id)

        resize_opts = resize_options or ResizeOptions()
        comp_opts = compression_options or CompressionOptions()
        conv_opts = conversion_options or ConversionOptions()

        results: list[ProcessedImageResult] = []
        item_paths: dict[str, Optional[Path]] = {}
        zip_entries: list[tuple[Path, str]] = []

        total_orig_bytes = 0
        total_proc_bytes = 0
        succeeded = 0
        failed = 0
        compression_percentages: list[float] = []

        for image_id in image_ids:
            result_id = str(uuid.uuid4())
            upload_rec = self.storage.get_upload(image_id)
            if not upload_rec:
                failed += 1
                results.append(
                    ProcessedImageResult(
                        image_id=image_id,
                        result_id=result_id,
                        original_filename="unknown",
                        status="failed",
                        error=f"Uploaded image '{image_id}' not found or expired.",
                        original_format="UNKNOWN",
                        original_width=0,
                        original_height=0,
                        original_size_bytes=0,
                        original_preview_url=f"/api/v1/images/{image_id}/preview",
                    )
                )
                continue

            orig_path = safe_resolve(self.storage.settings.uploads_dir, Path(upload_rec["file_path"]))
            if not orig_path.is_file():
                failed += 1
                results.append(
                    ProcessedImageResult(
                        image_id=image_id,
                        result_id=result_id,
                        original_filename=upload_rec["original_filename"],
                        status="failed",
                        error="Original uploaded file is no longer present on disk.",
                        original_format=upload_rec["detected_format"],
                        original_width=upload_rec["width"],
                        original_height=upload_rec["height"],
                        original_size_bytes=upload_rec["file_size_bytes"],
                        had_transparency=bool(upload_rec["has_transparency"]),
                        original_preview_url=f"/api/v1/images/{image_id}/preview",
                    )
                )
                continue

            try:
                raw_bytes = orig_path.read_bytes()
                upright_img, _orientation, has_alpha = load_preprocessed_image(raw_bytes)
                orig_w, orig_h = upright_img.size

                working_img = upright_img
                if enable_resize:
                    working_img = resize_image(working_img, resize_opts)

                target_fmt = normalize_output_format(
                    conv_opts.target_format,
                    upload_rec["detected_format"],
                )
                encoded = encode_and_compress(
                    img=working_img,
                    target_format=target_fmt,
                    compression=comp_opts,
                    original_img_for_metrics=upright_img,
                    original_size_bytes=upload_rec["file_size_bytes"],
                    background_color=conv_opts.background_color,
                )

                stem = Path(upload_rec["safe_filename"]).stem
                ext = FORMAT_EXTENSIONS[encoded.output_format]
                output_filename = sanitize_filename(f"{stem}_optimized{ext}")
                disk_filename = f"{result_id[:8]}_{output_filename}"
                out_path = safe_resolve(self.storage.settings.jobs_dir, job_dir / disk_filename)
                out_path.write_bytes(encoded.data)

                item_paths[result_id] = out_path
                zip_entries.append((out_path, output_filename))

                succeeded += 1
                total_orig_bytes += upload_rec["file_size_bytes"]
                total_proc_bytes += encoded.processed_size_bytes
                compression_percentages.append(encoded.compression_percentage)

                results.append(
                    ProcessedImageResult(
                        image_id=image_id,
                        result_id=result_id,
                        original_filename=upload_rec["original_filename"],
                        output_filename=output_filename,
                        status="completed",
                        original_format=upload_rec["detected_format"],
                        output_format=encoded.output_format,
                        original_width=orig_w,
                        original_height=orig_h,
                        new_width=encoded.width,
                        new_height=encoded.height,
                        original_size_bytes=upload_rec["file_size_bytes"],
                        processed_size_bytes=encoded.processed_size_bytes,
                        bytes_saved=encoded.bytes_saved,
                        compression_percentage=encoded.compression_percentage,
                        psnr=encoded.psnr,
                        ssim=encoded.ssim,
                        had_transparency=has_alpha,
                        original_preview_url=f"/api/v1/images/{image_id}/preview",
                        processed_preview_url=f"/api/v1/images/{result_id}/download?inline=true",
                        download_url=f"/api/v1/images/{result_id}/download",
                    )
                )
            except Exception as exc:
                failed += 1
                results.append(
                    ProcessedImageResult(
                        image_id=image_id,
                        result_id=result_id,
                        original_filename=upload_rec["original_filename"],
                        status="failed",
                        error=str(exc),
                        original_format=upload_rec["detected_format"],
                        original_width=upload_rec["width"],
                        original_height=upload_rec["height"],
                        original_size_bytes=upload_rec["file_size_bytes"],
                        had_transparency=bool(upload_rec["has_transparency"]),
                        original_preview_url=f"/api/v1/images/{image_id}/preview",
                    )
                )

        zip_path: Optional[Path] = None
        if zip_entries:
            zip_file = job_dir / f"pixelforge_{job_id[:8]}.zip"
            zip_path = create_secure_zip(zip_entries, zip_file, self.storage.settings.jobs_dir)

        total_saved = total_orig_bytes - total_proc_bytes
        avg_pct = round(sum(compression_percentages) / len(compression_percentages), 2) if compression_percentages else 0.0

        if succeeded == len(image_ids):
            job_status: Literal["completed", "partial", "failed"] = "completed"
        elif succeeded > 0:
            job_status = "partial"
        else:
            job_status = "failed"

        settings_summary = {
            "enable_resize": enable_resize,
            "resize": resize_opts.model_dump() if enable_resize else None,
            "compression": comp_opts.model_dump(),
            "conversion": conv_opts.model_dump(),
        }

        job = JobResponse(
            job_id=job_id,
            job_type=job_type,
            status=job_status,
            created_at=created_at,
            total_files=len(image_ids),
            succeeded_files=succeeded,
            failed_files=failed,
            total_original_bytes=total_orig_bytes,
            total_processed_bytes=total_proc_bytes,
            total_bytes_saved=total_saved,
            average_compression_percentage=avg_pct,
            zip_download_url=f"/api/v1/jobs/{job_id}/download-zip" if zip_path else None,
            settings_summary=settings_summary,
            items=results,
        )

        self.storage.save_job(job, item_paths, zip_path)
        return job
