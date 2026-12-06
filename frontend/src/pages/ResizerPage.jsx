import React, { useEffect, useState } from 'react';
import { Maximize2, Lock, Unlock, Loader2, AlertCircle } from 'lucide-react';
import ImageSelectorBar from '../components/ImageSelectorBar';
import BeforeAfterComparison from '../components/BeforeAfterComparison';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';

export default function ResizerPage() {
  const { uploadedImages, selectedImageId, presets, preferences, setLatestJob } = useApp();
  const activeImage = uploadedImages.find((i) => i.image_id === selectedImageId) || uploadedImages[0];

  const [mode, setMode] = useState(preferences.defaultResizeMode || 'fit');
  const [width, setWidth] = useState('');
  const [height, setHeight] = useState('');
  const [scalePercent, setScalePercent] = useState(50);
  const [preset, setPreset] = useState('');
  const [maintainAspectRatio, setMaintainAspectRatio] = useState(preferences.defaultMaintainAspectRatio);
  const [preventUpscale, setPreventUpscale] = useState(preferences.preventUpscaleByDefault);
  const [interpolation, setInterpolation] = useState('auto');
  const [padColor, setPadColor] = useState('#FFFFFF');
  const [outputFormat, setOutputFormat] = useState('');
  const [quality, setQuality] = useState(90);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [resultItem, setResultItem] = useState(null);

  useEffect(() => {
    if (activeImage && !width && !height) {
      setWidth(String(Math.max(1, Math.round(activeImage.width * 0.5))));
      setHeight(String(Math.max(1, Math.round(activeImage.height * 0.5))));
    }
  }, [activeImage]);

  const handleWidthChange = (val) => {
    setWidth(val);
    setPreset('');
    if (maintainAspectRatio && activeImage && val) {
      const wNum = Number(val);
      if (wNum > 0) {
        setHeight(String(Math.max(1, Math.round((wNum * activeImage.height) / activeImage.width))));
      }
    }
  };

  const handleHeightChange = (val) => {
    setHeight(val);
    setPreset('');
    if (maintainAspectRatio && activeImage && val) {
      const hNum = Number(val);
      if (hNum > 0) {
        setWidth(String(Math.max(1, Math.round((hNum * activeImage.width) / activeImage.height))));
      }
    }
  };

  const applyPreset = (key) => {
    setPreset(key);
    const p = presets[key];
    if (p) {
      setWidth(String(p.width));
      setHeight(String(p.height));
      if (mode === 'percentage') setMode('fit');
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!activeImage) return;
    setLoading(true);
    setError(null);

    try {
      const resizePayload = {
        mode,
        maintain_aspect_ratio: maintainAspectRatio,
        prevent_upscale: preventUpscale,
        interpolation,
        pad_color: padColor,
      };

      if (mode === 'percentage') {
        resizePayload.scale_percent = Number(scalePercent);
      } else {
        if (preset) resizePayload.preset = preset;
        if (width) resizePayload.width = Number(width);
        if (height) resizePayload.height = Number(height);
      }

      const job = await api.resizeImage({
        image_id: activeImage.image_id,
        resize: resizePayload,
        output_format: outputFormat || null,
        quality: Number(quality),
      });

      setLatestJob(job);
      setResultItem(job.items?.[0] || null);
    } catch (err) {
      setError(err.message || 'Resize operation failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Intelligent Image Resizer</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Resize using OpenCV Lanczos/Area interpolation with distortion guards and presets.
        </p>
      </div>

      <ImageSelectorBar />

      {activeImage && (
        <form
          onSubmit={handleSubmit}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="resize-mode">
                Resize Mode
              </label>
              <select
                id="resize-mode"
                value={mode}
                onChange={(e) => setMode(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="fit">Fit (Preserve Aspect Ratio)</option>
                <option value="fill">Fill (Smart Center Crop)</option>
                <option value="pad">Pad (Letterbox to Exact Size)</option>
                <option value="percentage">Percentage Scale (%)</option>
                <option value="exact">Exact Stretch (Requires Unlock)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="resize-preset">
                Preset Dimensions
              </label>
              <select
                id="resize-preset"
                value={preset}
                onChange={(e) => applyPreset(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="">Custom Dimensions</option>
                {Object.entries(presets).map(([key, info]) => (
                  <option key={key} value={key}>
                    {info.label} ({info.width}×{info.height})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="resize-interp">
                Interpolation Kernel
              </label>
              <select
                id="resize-interp"
                value={interpolation}
                onChange={(e) => setInterpolation(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-500"
              >
                <option value="auto">Auto (Area Down / Lanczos Up)</option>
                <option value="area">Area (Best Downscaling)</option>
                <option value="lanczos">Lanczos4 (Sharp Upscaling)</option>
                <option value="bicubic">Bicubic</option>
                <option value="bilinear">Bilinear</option>
              </select>
            </div>
          </div>

          {mode === 'percentage' ? (
            <div className="bg-slate-50 rounded-xl p-4 border border-slate-200">
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-2">
                <span>Scale Percentage</span>
                <span className="text-blue-600">{scalePercent}%</span>
              </div>
              <input
                type="range"
                min={5}
                max={250}
                value={scalePercent}
                onChange={(e) => setScalePercent(Number(e.target.value))}
                aria-label="Scale percentage"
                className="w-full accent-blue-600"
              />
              <div className="text-xs text-slate-500 mt-1">
                Estimated output: {Math.max(1, Math.round((activeImage.width * scalePercent) / 100))} ×{' '}
                {Math.max(1, Math.round((activeImage.height * scalePercent) / 100))} px
              </div>
            </div>
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end">
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="resize-width">
                  Target Width (px)
                </label>
                <input
                  id="resize-width"
                  type="number"
                  min={1}
                  max={16000}
                  value={width}
                  onChange={(e) => handleWidthChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1.5" htmlFor="resize-height">
                  Target Height (px)
                </label>
                <input
                  id="resize-height"
                  type="number"
                  min={1}
                  max={16000}
                  value={height}
                  onChange={(e) => handleHeightChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500"
                />
              </div>

              <button
                type="button"
                onClick={() => setMaintainAspectRatio((v) => !v)}
                className={`inline-flex items-center justify-center gap-2 px-4 py-2 rounded-xl border text-xs font-semibold transition ${
                  maintainAspectRatio
                    ? 'bg-blue-50 border-blue-200 text-blue-700'
                    : 'bg-amber-50 border-amber-200 text-amber-800'
                }`}
              >
                {maintainAspectRatio ? <Lock className="w-3.5 h-3.5" /> : <Unlock className="w-3.5 h-3.5" />}
                {maintainAspectRatio ? 'Aspect Ratio Locked' : 'Aspect Ratio Unlocked'}
              </button>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center pt-2 border-t border-slate-100">
            <label className="flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
              <input
                type="checkbox"
                checked={preventUpscale}
                onChange={(e) => setPreventUpscale(e.target.checked)}
                className="rounded accent-blue-600"
              />
              Prevent accidental upscaling
            </label>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="resize-format">
                Output Format
              </label>
              <select
                id="resize-format"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-1.5 text-xs bg-slate-50"
              >
                <option value="">Keep Original ({activeImage.detected_format})</option>
                <option value="JPEG">JPEG</option>
                <option value="PNG">PNG</option>
                <option value="WEBP">WEBP</option>
              </select>
            </div>

            {mode === 'pad' ? (
              <div>
                <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="pad-color">
                  Pad Background Color
                </label>
                <input
                  id="pad-color"
                  type="color"
                  value={padColor}
                  onChange={(e) => setPadColor(e.target.value)}
                  className="w-full h-9 rounded-xl border border-slate-200 p-1 cursor-pointer"
                />
              </div>
            ) : (
              <div>
                <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
                  <span>Encoding Quality</span>
                  <span>{quality}%</span>
                </div>
                <input
                  type="range"
                  min={10}
                  max={100}
                  value={quality}
                  onChange={(e) => setQuality(Number(e.target.value))}
                  aria-label="Encoding quality"
                  className="w-full accent-blue-600"
                />
              </div>
            )}
          </div>

          {error && (
            <div className="flex items-center gap-2 rounded-xl bg-rose-50 border border-rose-200 px-4 py-2.5 text-xs text-rose-700">
              <AlertCircle className="w-4 h-4 shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={loading}
              className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 disabled:opacity-60 transition"
            >
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Maximize2 className="w-4 h-4" />}
              {loading ? 'Resizing...' : 'Apply Resize'}
            </button>
          </div>
        </form>
      )}

      {resultItem && <BeforeAfterComparison item={resultItem} />}
    </div>
  );
}
