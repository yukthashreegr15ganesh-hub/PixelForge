# PixelForge – Deployment Guide (Render Free + Firebase Hosting Spark)

PixelForge is deployed and verified on **100% free tiers without a credit card**:
- **Backend (FastAPI + Pillow + OpenCV):** Render Free Web Service (`https://pixelforge-api-yiix.onrender.com`, Blueprint `pixelforge-blueprint` / service `pixelforge-api`, Docker via [render.yaml](../render.yaml) & [backend/Dockerfile](../backend/Dockerfile))
- **Frontend (React + Vite SPA):** Firebase Hosting Spark Plan (`https://pixelforge-image-cv.web.app` / `https://pixelforge-image-cv.firebaseapp.com`, Project ID `pixelforge-image-cv` via [firebase.json](../firebase.json) & [.firebaserc](../.firebaserc))

---

## 1. Architecture & Configuration Files

| File | Purpose |
|---|---|
| `backend/Dockerfile` | Slim Python 3.11 container (`uvicorn --workers 1`, `/tmp/pixelforge_storage`, non-root user, `/health` check) |
| `backend/.dockerignore` | Keeps `.venv`, tests, temp files, DBs, and ZIPs out of the Docker build context |
| `render.yaml` | Render Blueprint (`plan: free`, `runtime: docker`, `healthCheckPath: /health`, memory-safe production limits) |
| `firebase.json` | Firebase Hosting config serving `frontend/dist` with SPA fallback rewrite (`** -> /index.html`) and cache/security headers |
| `.firebaserc` | Default Firebase project alias (`your-firebase-project` placeholder) |
| `frontend/.env.production.example` | Template for setting `VITE_API_BASE_URL` before production `vite build` |

---

## 2. Render Free Ephemeral Storage & Resource Limitations

> [!WARNING]
> **Ephemeral Filesystem on Render Free:**
> Render Free Web Services do **not** include persistent disk storage (Persistent Disks require a paid plan). Any files written inside `/tmp/pixelforge_storage`—including uploaded images, processed outputs, ZIP archives, and the SQLite analytics database (`pixelforge.db`)—are **ephemeral** and are **permanently wiped** whenever the container restarts, redeploys, or spins down due to inactivity.

Additional Render Free constraints accounted for in `render.yaml` and `backend/Dockerfile`:
1. **15-Minute Inactivity Spin-Down & Cold Starts**: After 15 minutes with no HTTP traffic, Render spins down the instance. The next request triggers a cold start (~30–60 seconds) and starts with a fresh empty `/tmp/pixelforge_storage`.
2. **512 MB RAM / 0.1 CPU Limit**:
   - `Dockerfile` runs `uvicorn` with `--workers 1` to avoid duplicating OpenCV/NumPy memory across multiple worker processes.
   - `render.yaml` sets conservative limits: `PIXELFORGE_MAX_FILE_SIZE_MB=15`, `PIXELFORGE_MAX_BATCH_FILES=25`, `PIXELFORGE_MAX_IMAGE_PIXELS=25000000`, and `PIXELFORGE_TEMP_TTL_HOURS=6`.
3. **Temporary File Cleanup**:
   - Expired subdirectories in `uploads/` and `jobs/` are automatically cleaned on container startup (`lifespan`) and via `POST /api/v1/cleanup` (or the Settings page).
   - Individual job directories and ZIP files can also be deleted immediately via `DELETE /api/v1/jobs/{job_id}`.
4. **Upgrade Path (Optional)**: If persistent history/analytics across restarts is needed later, mount a persistent volume (paid) or swap `StorageService` to external PostgreSQL + S3-compatible object storage.

---

## 3. Production API URLs & CORS Setup

1. **Frontend → Backend (`VITE_API_BASE_URL`)**:
   - Create `frontend/.env.production` (ignored by Git) containing your deployed Render URL with **no trailing slash**:
     ```env
     VITE_API_BASE_URL=https://<your-render-service>.onrender.com
     ```
   - Build the frontend (`npm run build`) so Vite embeds `VITE_API_BASE_URL` into `frontend/dist/`.
   - All API fetches, `<img>` previews, and `<a download>` links route through `resolveApiUrl()` in `frontend/src/api/client.js`.
2. **Backend → Frontend (`PIXELFORGE_CORS_ORIGINS`)**:
   - On Render Dashboard (or `render.yaml`), set `PIXELFORGE_CORS_ORIGINS` to a comma-separated list of your exact Firebase Hosting origins:
     ```env
     PIXELFORGE_CORS_ORIGINS=https://<your-firebase-project>.web.app,https://<your-firebase-project>.firebaseapp.com,http://localhost:5173,http://127.0.0.1:5173
     ```
   - Optional preview channels: set `PIXELFORGE_CORS_ORIGIN_REGEX` to e.g. `^https://<your-firebase-project>(--[a-z0-9-]+)?\.web\.app$`.
   - `CORSMiddleware` exposes `Content-Disposition` so cross-origin downloads preserve filenames cleanly.

---

## 4. Step-by-Step Deployment Instructions (Do Not Require Credit Card)

### Step A: Deploy FastAPI Backend on Render Free
1. Sign in to [Render](https://render.com) with GitHub.
2. Click **New + → Blueprint** (or **New Web Service**), select `yukthashreegr15ganesh-hub/PixelForge`, and confirm `render.yaml` (`plan: free`).
3. Wait for the Docker build & `/health` check to pass, and copy your live service URL (e.g. `https://pixelforge-api.onrender.com`).

### Step B: Build & Deploy React Frontend on Firebase Hosting Spark
1. Install Firebase CLI locally if not installed: `npm install -g firebase-tools`
2. Authenticate: `firebase login`
3. Update `.firebaserc` (or run `firebase use --add`) with your Firebase Project ID (on the free **Spark** plan).
4. Create `frontend/.env.production` with `VITE_API_BASE_URL=https://<your-render-service>.onrender.com`.
5. Build production static assets:
   ```powershell
   cd frontend
   npm run build
   ```
6. Deploy from the project root:
   ```powershell
   cd ..
   firebase deploy --only hosting
   ```
7. Update `PIXELFORGE_CORS_ORIGINS` in Render Environment settings with your live `https://<project>.web.app` and `https://<project>.firebaseapp.com` origins, then trigger a Render redeploy/save.

---

## 5. Live Deployment Verification Results

### Backend API Verification (`https://pixelforge-api-yiix.onrender.com`)
- `GET /health` -> `200 OK` (`max_file_size_mb: 15`, `max_batch_files: 25`, `max_image_pixels: 25000000`)
- `GET /docs` -> `200 OK`
- `GET /api/v1/presets` -> `200 OK` (8 presets)
- `POST /api/v1/images/upload` -> `201 Created` (valid JPEG/PNG) and `400 Bad Request` (invalid text-as-JPG rejected)
- `POST /api/v1/images/resize`, `compress`, `convert`, `batch-process` -> `200 OK`
- `GET /api/v1/images/{id}/preview`, `download`, `/api/v1/jobs/{job_id}/download-zip`, `DELETE /api/v1/jobs/{job_id}`, `POST /api/v1/cleanup` -> `200 OK`

### Live Frontend End-to-End Verification (`https://pixelforge-image-cv.web.app`)
- **Upload Studio:** Uploaded `sample_landscape_photo.jpg` (`1600×1067`) and `sample_transparent_logo.png` (`800×800`, `Alpha` badge).
- **Resizer / Compressor / Converter / Batch:** Verified resizing (`1600×1067 → 800×534`), JPEG compression (`77.8%` saved, `SSIM 0.9949`), transparent PNG → JPEG conversion with matte selector, and batch WEBP conversion (`2/2 succeeded`).
- **Comparison Studio & ZIP Download:** Verified interactive Before/After split slider and downloaded `pixelforge_batch_450b4eab.zip` (`13,766` bytes containing `sample_landscape_photo_optimized.webp` and `sample_transparent_logo_optimized.webp`).
- **Analytics Dashboard:** Verified live aggregated KPIs and Recharts output format distribution.

### Local Verification Checklist
- [x] `backend/Dockerfile` and `render.yaml` configured for Render Free (`plan: free`, single worker, `/health` check).
- [x] `firebase.json` configured with SPA rewrite (`** -> /index.html`), asset caching, and security headers.
- [x] `PIXELFORGE_CORS_ORIGINS` configured on Render for `https://pixelforge-image-cv.web.app` and `https://pixelforge-image-cv.firebaseapp.com`.
- [x] `.gitignore` excludes `storage/`, `backend/storage/`, `*.zip`, `*.db`, `.env`, `.env.*`, and `.firebase/`.
- [x] `Pytest` (`10 passed`), `Vitest` (`6 passed`), and `vite build` (`dist/`) verified locally.
