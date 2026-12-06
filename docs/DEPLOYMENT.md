# PixelForge – Deployment Assessment

## 1. Local Production Build Verification

### Backend (FastAPI + Uvicorn)
```powershell
cd backend
.\.venv\Scripts\uvicorn.exe app.main:app --host 0.0.0.0 --port 8000 --workers 2
```
> Note: Ensure `PIXELFORGE_CORS_ORIGINS` includes your deployed frontend origin.

### Frontend (Vite Static Bundle)
```powershell
cd frontend
npm run build
```
Outputs optimized static assets into `frontend/dist/`, deployable to any static host (Vercel, Netlify, Cloudflare Pages, Nginx).

---

## 2. Free-Tier Deployment Options (No Credit Card Required)

| Component | Recommended Free Hosting | Notes |
|---|---|---|
| Frontend (`frontend/dist`) | Cloudflare Pages / Netlify / GitHub Pages | Set `VITE_API_BASE_URL` to your deployed backend URL. |
| Backend (`backend/`) | Render (Free Web Service) / Hugging Face Spaces (Docker) / Railway Trial | Install `requirements.txt` and start `uvicorn app.main:app --host 0.0.0.0 --port $PORT`. |

### Environment Variables Checklist
- `PIXELFORGE_CORS_ORIGINS`: Comma-separated allowed frontend URLs.
- `PIXELFORGE_MAX_FILE_SIZE_MB`: Default `25` (tune to `10`–`15` on 512 MB free containers).
- `PIXELFORGE_MAX_IMAGE_PIXELS`: Default `40000000` (prevents OOM on memory-constrained containers).
- `PIXELFORGE_TEMP_TTL_HOURS`: Default `24` (automatic stale directory purge at startup and via `/api/v1/cleanup`).
- `VITE_API_BASE_URL`: Backend URL when frontend and backend are hosted on separate origins.

---

## 3. Production Readiness Checklist
- [x] Magic-byte file validation (never trusts extensions or MIME headers).
- [x] Path traversal & filename sanitization across uploads and ZIP exports.
- [x] Decompression bomb protection (`Image.MAX_IMAGE_PIXELS`).
- [x] Real SQLite analytics persistence (gitignored `storage/`).
- [x] Automated Pytest (9 tests) and Vitest (5 tests) passing.
- [x] Vite production bundle (`npm run build`) verified cleanly.
