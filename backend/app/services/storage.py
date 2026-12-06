"""SQLite persistence and UUID-isolated temporary file management."""

from __future__ import annotations

import json
import shutil
import sqlite3
from datetime import datetime, timezone
from pathlib import Path
from typing import Any, Optional

from app.core.config import Settings, settings
from app.models.schemas import (
    AnalyticsStatsResponse,
    FormatStat,
    ImageMetadata,
    JobResponse,
    ProcessedImageResult,
    RecentJobSummary,
)
from app.utils.file_security import cleanup_expired_directories, safe_resolve


class StorageService:
    """Manages UUID-isolated upload/job directories and SQLite analytics."""

    def __init__(self, app_settings: Settings = settings) -> None:
        self.settings = app_settings
        self.ensure_directories()
        self.init_db()

    def ensure_directories(self) -> None:
        self.settings.storage_dir.mkdir(parents=True, exist_ok=True)
        self.settings.uploads_dir.mkdir(parents=True, exist_ok=True)
        self.settings.jobs_dir.mkdir(parents=True, exist_ok=True)

    def _connect(self) -> sqlite3.Connection:
        conn = sqlite3.connect(self.settings.db_path, check_same_thread=False)
        conn.row_factory = sqlite3.Row
        conn.execute("PRAGMA foreign_keys = ON;")
        return conn

    def init_db(self) -> None:
        with self._connect() as conn:
            conn.executescript(
                """
                CREATE TABLE IF NOT EXISTS uploads (
                    image_id TEXT PRIMARY KEY,
                    original_filename TEXT NOT NULL,
                    safe_filename TEXT NOT NULL,
                    file_path TEXT NOT NULL,
                    detected_format TEXT NOT NULL,
                    mime_type TEXT NOT NULL,
                    declared_mime_type TEXT,
                    mime_mismatch INTEGER NOT NULL DEFAULT 0,
                    width INTEGER NOT NULL,
                    height INTEGER NOT NULL,
                    file_size_bytes INTEGER NOT NULL,
                    color_mode TEXT NOT NULL,
                    has_transparency INTEGER NOT NULL DEFAULT 0,
                    exif_orientation INTEGER,
                    uploaded_at TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS jobs (
                    job_id TEXT PRIMARY KEY,
                    job_type TEXT NOT NULL,
                    status TEXT NOT NULL,
                    created_at TEXT NOT NULL,
                    total_files INTEGER NOT NULL,
                    succeeded_files INTEGER NOT NULL,
                    failed_files INTEGER NOT NULL,
                    total_original_bytes INTEGER NOT NULL,
                    total_processed_bytes INTEGER NOT NULL,
                    total_bytes_saved INTEGER NOT NULL,
                    average_compression_percentage REAL NOT NULL,
                    zip_path TEXT,
                    settings_json TEXT NOT NULL
                );

                CREATE TABLE IF NOT EXISTS job_items (
                    result_id TEXT PRIMARY KEY,
                    job_id TEXT NOT NULL REFERENCES jobs(job_id) ON DELETE CASCADE,
                    image_id TEXT NOT NULL,
                    original_filename TEXT NOT NULL,
                    output_filename TEXT,
                    output_path TEXT,
                    status TEXT NOT NULL,
                    error TEXT,
                    original_format TEXT NOT NULL,
                    output_format TEXT,
                    original_width INTEGER NOT NULL,
                    original_height INTEGER NOT NULL,
                    new_width INTEGER,
                    new_height INTEGER,
                    original_size_bytes INTEGER NOT NULL,
                    processed_size_bytes INTEGER,
                    bytes_saved INTEGER,
                    compression_percentage REAL,
                    psnr REAL,
                    ssim REAL,
                    had_transparency INTEGER NOT NULL DEFAULT 0
                );
                """
            )

    def save_upload(self, meta: ImageMetadata, file_bytes: bytes) -> Path:
        """Persist uploaded bytes inside a UUID directory without overwriting anything."""
        upload_dir = self.settings.uploads_dir / meta.image_id
        upload_dir.mkdir(parents=True, exist_ok=True)
        dest_path = safe_resolve(self.settings.uploads_dir, upload_dir / meta.safe_filename)
        dest_path.write_bytes(file_bytes)

        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO uploads (
                    image_id, original_filename, safe_filename, file_path,
                    detected_format, mime_type, declared_mime_type, mime_mismatch,
                    width, height, file_size_bytes, color_mode, has_transparency,
                    exif_orientation, uploaded_at
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    meta.image_id,
                    meta.original_filename,
                    meta.safe_filename,
                    str(dest_path),
                    meta.detected_format,
                    meta.mime_type,
                    meta.declared_mime_type,
                    int(meta.mime_mismatch),
                    meta.width,
                    meta.height,
                    meta.file_size_bytes,
                    meta.color_mode,
                    int(meta.has_transparency),
                    meta.exif_orientation,
                    meta.uploaded_at.isoformat(),
                ),
            )
        return dest_path

    def get_upload(self, image_id: str) -> Optional[dict[str, Any]]:
        with self._connect() as conn:
            row = conn.execute("SELECT * FROM uploads WHERE image_id = ?", (image_id,)).fetchone()
            return dict(row) if row else None

    def get_upload_path(self, image_id: str) -> Optional[Path]:
        rec = self.get_upload(image_id)
        if not rec:
            return None
        path = safe_resolve(self.settings.uploads_dir, Path(rec["file_path"]))
        return path if path.is_file() else None

    def get_job_dir(self, job_id: str) -> Path:
        job_dir = safe_resolve(self.settings.jobs_dir, self.settings.jobs_dir / job_id)
        job_dir.mkdir(parents=True, exist_ok=True)
        return job_dir

    def save_job(self, job: JobResponse, item_paths: dict[str, Optional[Path]], zip_path: Optional[Path]) -> None:
        with self._connect() as conn:
            conn.execute(
                """
                INSERT INTO jobs (
                    job_id, job_type, status, created_at, total_files,
                    succeeded_files, failed_files, total_original_bytes,
                    total_processed_bytes, total_bytes_saved,
                    average_compression_percentage, zip_path, settings_json
                ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                """,
                (
                    job.job_id,
                    job.job_type,
                    job.status,
                    job.created_at.isoformat(),
                    job.total_files,
                    job.succeeded_files,
                    job.failed_files,
                    job.total_original_bytes,
                    job.total_processed_bytes,
                    job.total_bytes_saved,
                    job.average_compression_percentage,
                    str(zip_path) if zip_path else None,
                    json.dumps(job.settings_summary),
                ),
            )

            for item in job.items:
                out_p = item_paths.get(item.result_id)
                conn.execute(
                    """
                    INSERT INTO job_items (
                        result_id, job_id, image_id, original_filename, output_filename,
                        output_path, status, error, original_format, output_format,
                        original_width, original_height, new_width, new_height,
                        original_size_bytes, processed_size_bytes, bytes_saved,
                        compression_percentage, psnr, ssim, had_transparency
                    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
                    """,
                    (
                        item.result_id,
                        job.job_id,
                        item.image_id,
                        item.original_filename,
                        item.output_filename,
                        str(out_p) if out_p else None,
                        item.status,
                        item.error,
                        item.original_format,
                        item.output_format,
                        item.original_width,
                        item.original_height,
                        item.new_width,
                        item.new_height,
                        item.original_size_bytes,
                        item.processed_size_bytes,
                        item.bytes_saved,
                        item.compression_percentage,
                        item.psnr,
                        item.ssim,
                        int(item.had_transparency),
                    ),
                )

    def _row_to_item(self, row: sqlite3.Row) -> ProcessedImageResult:
        result_id = row["result_id"]
        image_id = row["image_id"]
        is_ok = row["status"] == "completed" and row["output_path"] is not None
        return ProcessedImageResult(
            image_id=image_id,
            result_id=result_id,
            original_filename=row["original_filename"],
            output_filename=row["output_filename"],
            status=row["status"],
            error=row["error"],
            original_format=row["original_format"],
            output_format=row["output_format"],
            original_width=row["original_width"],
            original_height=row["original_height"],
            new_width=row["new_width"],
            new_height=row["new_height"],
            original_size_bytes=row["original_size_bytes"],
            processed_size_bytes=row["processed_size_bytes"],
            bytes_saved=row["bytes_saved"],
            compression_percentage=row["compression_percentage"],
            psnr=row["psnr"],
            ssim=row["ssim"],
            had_transparency=bool(row["had_transparency"]),
            original_preview_url=f"/api/v1/images/{image_id}/preview",
            processed_preview_url=f"/api/v1/images/{result_id}/download?inline=true" if is_ok else None,
            download_url=f"/api/v1/images/{result_id}/download" if is_ok else None,
        )

    def get_job(self, job_id: str) -> Optional[JobResponse]:
        with self._connect() as conn:
            job_row = conn.execute("SELECT * FROM jobs WHERE job_id = ?", (job_id,)).fetchone()
            if not job_row:
                return None
            item_rows = conn.execute("SELECT * FROM job_items WHERE job_id = ?", (job_id,)).fetchall()
            items = [self._row_to_item(r) for r in item_rows]
            zip_exists = bool(job_row["zip_path"] and Path(job_row["zip_path"]).is_file())
            return JobResponse(
                job_id=job_row["job_id"],
                job_type=job_row["job_type"],
                status=job_row["status"],
                created_at=datetime.fromisoformat(job_row["created_at"]),
                total_files=job_row["total_files"],
                succeeded_files=job_row["succeeded_files"],
                failed_files=job_row["failed_files"],
                total_original_bytes=job_row["total_original_bytes"],
                total_processed_bytes=job_row["total_processed_bytes"],
                total_bytes_saved=job_row["total_bytes_saved"],
                average_compression_percentage=job_row["average_compression_percentage"],
                zip_download_url=f"/api/v1/jobs/{job_id}/download-zip" if zip_exists else None,
                settings_summary=json.loads(job_row["settings_json"]),
                items=items,
            )

    def list_jobs(self, limit: int = 25) -> list[RecentJobSummary]:
        with self._connect() as conn:
            rows = conn.execute(
                "SELECT * FROM jobs ORDER BY created_at DESC LIMIT ?",
                (limit,),
            ).fetchall()
            return [
                RecentJobSummary(
                    job_id=r["job_id"],
                    job_type=r["job_type"],
                    status=r["status"],
                    created_at=datetime.fromisoformat(r["created_at"]),
                    total_files=r["total_files"],
                    succeeded_files=r["succeeded_files"],
                    failed_files=r["failed_files"],
                    total_original_bytes=r["total_original_bytes"],
                    total_processed_bytes=r["total_processed_bytes"],
                    total_bytes_saved=r["total_bytes_saved"],
                    average_compression_percentage=r["average_compression_percentage"],
                )
                for r in rows
            ]

    def resolve_download_target(self, identifier: str) -> Optional[tuple[Path, str, str]]:
        """Resolve either a processed result_id or an uploaded image_id (latest processed or original)."""
        with self._connect() as conn:
            # 1. Exact result_id match
            item = conn.execute(
                "SELECT output_path, output_filename, output_format FROM job_items WHERE result_id = ? AND status = 'completed'",
                (identifier,),
            ).fetchone()
            if item and item["output_path"]:
                p = safe_resolve(self.settings.jobs_dir, Path(item["output_path"]))
                if p.is_file():
                    fmt = (item["output_format"] or "PNG").lower()
                    mime = f"image/{'jpeg' if fmt == 'jpg' else fmt}"
                    return p, item["output_filename"] or p.name, mime

            # 2. Latest processed result for an image_id
            latest = conn.execute(
                """
                SELECT ji.output_path, ji.output_filename, ji.output_format
                FROM job_items ji
                JOIN jobs j ON j.job_id = ji.job_id
                WHERE ji.image_id = ? AND ji.status = 'completed'
                ORDER BY j.created_at DESC LIMIT 1
                """,
                (identifier,),
            ).fetchone()
            if latest and latest["output_path"]:
                p = safe_resolve(self.settings.jobs_dir, Path(latest["output_path"]))
                if p.is_file():
                    fmt = (latest["output_format"] or "PNG").lower()
                    mime = f"image/{'jpeg' if fmt == 'jpg' else fmt}"
                    return p, latest["output_filename"] or p.name, mime

            # 3. Fallback to original upload if present
            upload = conn.execute(
                "SELECT file_path, safe_filename, mime_type FROM uploads WHERE image_id = ?",
                (identifier,),
            ).fetchone()
            if upload:
                p = safe_resolve(self.settings.uploads_dir, Path(upload["file_path"]))
                if p.is_file():
                    return p, upload["safe_filename"], upload["mime_type"]

        return None

    def get_job_zip_path(self, job_id: str) -> Optional[Path]:
        with self._connect() as conn:
            row = conn.execute("SELECT zip_path FROM jobs WHERE job_id = ?", (job_id,)).fetchone()
            if not row or not row["zip_path"]:
                return None
            p = safe_resolve(self.settings.jobs_dir, Path(row["zip_path"]))
            return p if p.is_file() else None

    def delete_job(self, job_id: str) -> bool:
        """Delete job record and permanently remove its temporary job directory and files."""
        with self._connect() as conn:
            row = conn.execute("SELECT job_id FROM jobs WHERE job_id = ?", (job_id,)).fetchone()
            if not row:
                return False
            conn.execute("DELETE FROM jobs WHERE job_id = ?", (job_id,))

        job_dir = safe_resolve(self.settings.jobs_dir, self.settings.jobs_dir / job_id)
        if job_dir.exists() and job_dir.is_dir():
            shutil.rmtree(job_dir, ignore_errors=True)
        return True

    def get_analytics_stats(self) -> AnalyticsStatsResponse:
        """Aggregate real processing statistics directly from SQLite records."""
        with self._connect() as conn:
            totals = conn.execute(
                """
                SELECT
                    COUNT(CASE WHEN status = 'completed' THEN 1 END) AS total_images,
                    COALESCE(SUM(CASE WHEN status = 'completed' THEN original_size_bytes ELSE 0 END), 0) AS total_orig,
                    COALESCE(SUM(CASE WHEN status = 'completed' THEN processed_size_bytes ELSE 0 END), 0) AS total_proc,
                    COALESCE(SUM(CASE WHEN status = 'completed' THEN bytes_saved ELSE 0 END), 0) AS total_saved,
                    COALESCE(AVG(CASE WHEN status = 'completed' THEN compression_percentage END), 0.0) AS avg_pct
                FROM job_items
                """
            ).fetchone()

            job_count_row = conn.execute("SELECT COUNT(*) AS cnt FROM jobs").fetchone()

            fmt_rows = conn.execute(
                """
                SELECT
                    output_format AS format,
                    COUNT(*) AS count,
                    COALESCE(SUM(bytes_saved), 0) AS bytes_saved
                FROM job_items
                WHERE status = 'completed' AND output_format IS NOT NULL
                GROUP BY output_format
                ORDER BY count DESC
                """
            ).fetchall()

        recent = self.list_jobs(limit=10)
        return AnalyticsStatsResponse(
            total_images_processed=int(totals["total_images"] or 0),
            total_bytes_saved=int(totals["total_saved"] or 0),
            total_original_bytes=int(totals["total_orig"] or 0),
            total_processed_bytes=int(totals["total_proc"] or 0),
            average_compression_percentage=round(float(totals["avg_pct"] or 0.0), 2),
            total_batch_jobs=int(job_count_row["cnt"] or 0),
            format_distribution=[
                FormatStat(
                    format=r["format"],
                    count=int(r["count"]),
                    bytes_saved=int(r["bytes_saved"]),
                )
                for r in fmt_rows
            ],
            recent_activity=recent,
        )

    def cleanup_expired_temp_files(self) -> dict[str, int]:
        uploads_removed = cleanup_expired_directories(self.settings.uploads_dir, self.settings.temp_ttl_hours)
        jobs_removed = cleanup_expired_directories(self.settings.jobs_dir, self.settings.temp_ttl_hours)

        # Prune upload metadata rows whose files were removed from disk
        if uploads_removed > 0:
            with self._connect() as conn:
                rows = conn.execute("SELECT image_id, file_path FROM uploads").fetchall()
                stale_ids = [r["image_id"] for r in rows if not Path(r["file_path"]).is_file()]
                if stale_ids:
                    conn.executemany("DELETE FROM uploads WHERE image_id = ?", [(i,) for i in stale_ids])

        return {"uploads_removed": uploads_removed, "jobs_removed": jobs_removed}
