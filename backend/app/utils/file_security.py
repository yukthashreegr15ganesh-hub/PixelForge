"""Filename sanitization, path traversal guards, secure ZIP creation, and temp cleanup."""

from __future__ import annotations

import re
import shutil
import time
import zipfile
from pathlib import Path, PurePosixPath, PureWindowsPath


_SAFE_CHARS_RE = re.compile(r"[^A-Za-z0-9._-]+")


def sanitize_filename(filename: str | None, fallback_stem: str = "image") -> str:
    """Strip directory components and dangerous characters from an untrusted filename."""
    if not filename:
        return fallback_stem

    # Handle both Windows and POSIX path separators regardless of host OS
    name = PureWindowsPath(filename).name
    name = PurePosixPath(name).name
    name = name.replace("\x00", "").strip()

    if name in ("", ".", ".."):
        return fallback_stem

    cleaned = _SAFE_CHARS_RE.sub("_", name)
    cleaned = re.sub(r"\.{2,}", ".", cleaned).strip("._ ")
    if not cleaned:
        return fallback_stem

    # Limit length while keeping extension if present
    path_obj = Path(cleaned)
    stem = path_obj.stem[:80] or fallback_stem
    suffix = path_obj.suffix[:12]
    return f"{stem}{suffix}"


def safe_resolve(base_dir: Path, target_path: Path) -> Path:
    """Resolve target_path and verify it stays strictly inside base_dir."""
    base_resolved = base_dir.resolve()
    target_resolved = target_path.resolve()
    if not target_resolved.is_relative_to(base_resolved):
        raise ValueError("Path traversal detected: target escapes base directory")
    return target_resolved


def deduplicate_filename(filename: str, used_names: set[str]) -> str:
    """Return a collision-free filename within used_names and register it."""
    safe_name = sanitize_filename(filename)
    key = safe_name.lower()
    if key not in used_names:
        used_names.add(key)
        return safe_name

    p = Path(safe_name)
    stem = p.stem
    suffix = p.suffix
    counter = 2
    while True:
        candidate = f"{stem}_{counter}{suffix}"
        if candidate.lower() not in used_names:
            used_names.add(candidate.lower())
            return candidate
        counter += 1


def create_secure_zip(entries: list[tuple[Path, str]], zip_path: Path, base_dir: Path) -> Path:
    """Create a deflated ZIP archive using safe, deduplicated archive entry names."""
    resolved_zip = safe_resolve(base_dir, zip_path)
    resolved_zip.parent.mkdir(parents=True, exist_ok=True)

    used_names: set[str] = set()
    with zipfile.ZipFile(resolved_zip, mode="w", compression=zipfile.ZIP_DEFLATED, compresslevel=6) as zf:
        for file_path, arc_name in entries:
            resolved_src = safe_resolve(base_dir, file_path)
            if not resolved_src.is_file():
                continue
            unique_arc = deduplicate_filename(arc_name, used_names)
            zf.write(resolved_src, arcname=unique_arc)

    return resolved_zip


def cleanup_expired_directories(root_dir: Path, ttl_hours: int) -> int:
    """Delete subdirectories in root_dir older than ttl_hours; returns removed count."""
    if not root_dir.exists():
        return 0
    cutoff = time.time() - max(ttl_hours, 1) * 3600
    removed = 0
    for child in root_dir.iterdir():
        if child.is_dir():
            try:
                if child.stat().st_mtime < cutoff:
                    shutil.rmtree(child, ignore_errors=True)
                    removed += 1
            except OSError:
                continue
    return removed
