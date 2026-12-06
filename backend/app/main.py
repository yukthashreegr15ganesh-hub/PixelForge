"""FastAPI application factory and CORS/lifespan setup for PixelForge."""

from __future__ import annotations

from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.routes import router
from app.core.config import Settings, settings
from app.services.batch_processor import BatchProcessor
from app.services.storage import StorageService


def create_app(custom_settings: Settings | None = None) -> FastAPI:
    """Create and configure the FastAPI application instance."""
    active_settings = custom_settings or settings

    @asynccontextmanager
    async def lifespan(app: FastAPI):
        app.state.storage.cleanup_expired_temp_files()
        yield

    application = FastAPI(
        title="PixelForge API",
        description="Intelligent Batch Image Resizer, Compressor & Format Converter powered by Pillow & OpenCV.",
        version="1.0.0",
        docs_url="/docs",
        redoc_url="/redoc",
        lifespan=lifespan,
    )

    storage = StorageService(active_settings)
    application.state.storage = storage
    application.state.batch_processor = BatchProcessor(storage)

    application.add_middleware(
        CORSMiddleware,
        allow_origins=active_settings.cors_origin_list,
        allow_origin_regex=active_settings.cors_origin_regex or None,
        allow_credentials=False,
        allow_methods=["*"],
        allow_headers=["*"],
        expose_headers=["Content-Disposition"],
    )

    application.include_router(router)
    return application


app = create_app()
