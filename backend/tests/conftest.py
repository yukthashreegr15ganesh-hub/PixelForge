"""Pytest fixtures providing isolated temp storage and sample image data."""

from __future__ import annotations

import sys
from pathlib import Path

import pytest
from fastapi.testclient import TestClient

BACKEND_DIR = Path(__file__).resolve().parents[1]
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.config import Settings
from app.main import create_app
from scripts.generate_samples import generate_all


@pytest.fixture()
def sample_dir(tmp_path: Path) -> Path:
    out = tmp_path / "samples"
    generate_all(out)
    return out


@pytest.fixture()
def test_settings(tmp_path: Path) -> Settings:
    return Settings(
        storage_dir=tmp_path / "storage",
        max_file_size_mb=5,
        max_batch_files=20,
        max_image_pixels=20_000_000,
    )


@pytest.fixture()
def client(test_settings: Settings) -> TestClient:
    app = create_app(test_settings)
    with TestClient(app) as tc:
        yield tc
