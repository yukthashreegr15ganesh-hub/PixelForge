import React, { useState } from 'react';
import { Minimize2, Loader2, AlertCircle } from 'lucide-react';
import ImageSelectorBar from '../components/ImageSelectorBar';
import BeforeAfterComparison from '../components/BeforeAfterComparison';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';

export default function CompressorPage() {
  const { uploadedImages, selectedImageId, preferences, setLatestJob } = useApp();
  const activeImage = uploadedImages.find((i) => i.image_id === selectedImageId) || uploadedImages[0];

  const [jpegQuality, setJpegQuality] = useState(preferences.defaultJpegQuality);
  const [jpegProgressive, setJpegProgressive] = useState(true);
  const [pngCompressLevel, setPngCompressLevel] = useState(preferences.defaultPngCompressLevel);
  const [pngQuantize, setPngQuantize] = useState(false);
  const [webpQuality, setWebpQuality] = useState(preferences.defaultWebpQuality);
  const [webpLossless, setWebpLossless] = useState(false);
  const [outputFormat, setOutputFormat] = useState('');
  const [backgroundColor, setBackgroundColor] = useState(preferences.defaultBackgroundColor);

  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [resultItem, setResultItem] = useState(null);

  const handleCompress = async (e) => {
    e.preventDefault();
    if (!activeImage) return;
    setLoading(true);
    setError(null);

    try {
      const job = await api.compressImage({
        image_id: activeImage.image_id,
        compression: {
          jpeg_quality: Number(jpegQuality),
          jpeg_progressive: jpegProgressive,
          png_compress_level: Number(pngCompressLevel),
          png_quantize: pngQuantize,
          webp_quality: Number(webpQuality),
          webp_lossless: webpLossless,
        },
        output_format: outputFormat || null,
        background_color: backgroundColor,
      });

      setLatestJob(job);
      setResultItem(job.items?.[0] || null);
    } catch (err) {
      setError(err.message || 'Compression failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Intelligent Image Compressor</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Optimize JPEG, PNG, and WEBP file sizes while preserving visual fidelity (PSNR & SSIM).
        </p>
      </div>

      <ImageSelectorBar />

      {activeImage && (
        <form
          onSubmit={handleCompress}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            {/* JPEG Settings */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">JPEG Quality</span>
                <span className="text-xs font-bold text-blue-600">{jpegQuality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={jpegQuality}
                onChange={(e) => setJpegQuality(Number(e.target.value))}
                aria-label="JPEG quality"
                className="w-full accent-blue-600"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={jpegProgressive}
                  onChange={(e) => setJpegProgressive(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                Progressive JPEG encoding
              </label>
            </div>

            {/* PNG Settings */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">PNG Zlib Level</span>
                <span className="text-xs font-bold text-violet-600">{pngCompressLevel} / 9</span>
              </div>
              <input
                type="range"
                min={0}
                max={9}
                value={pngCompressLevel}
                onChange={(e) => setPngCompressLevel(Number(e.target.value))}
                aria-label="PNG compression level"
                className="w-full accent-violet-600"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={pngQuantize}
                  onChange={(e) => setPngQuantize(e.target.checked)}
                  className="rounded accent-violet-600"
                />
                Smart 256-color palette optimization
              </label>
            </div>

            {/* WEBP Settings */}
            <div className="rounded-xl bg-slate-50 border border-slate-200/80 p-4 space-y-3">
              <div className="flex justify-between items-center">
                <span className="text-xs font-bold text-slate-800">WEBP Quality</span>
                <span className="text-xs font-bold text-blue-600">{webpQuality}%</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={webpQuality}
                onChange={(e) => setWebpQuality(Number(e.target.value))}
                aria-label="WEBP quality"
                className="w-full accent-blue-600"
              />
              <label className="flex items-center gap-2 text-xs text-slate-600 cursor-pointer">
                <input
                  type="checkbox"
                  checked={webpLossless}
                  onChange={(e) => setWebpLossless(e.target.checked)}
                  className="rounded accent-blue-600"
                />
                Lossless WEBP mode
              </label>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 pt-2 border-t border-slate-100">
            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="compress-output-format">
                Target Format
              </label>
              <select
                id="compress-output-format"
                value={outputFormat}
                onChange={(e) => setOutputFormat(e.target.value)}
                className="w-full rounded-xl border border-slate-200 px-3 py-2 text-sm bg-slate-50"
              >
                <option value="">Keep Original ({activeImage.detected_format})</option>
                <option value="JPEG">JPEG</option>
                <option value="PNG">PNG</option>
                <option value="WEBP">WEBP (Recommended for Web)</option>
              </select>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-700 mb-1" htmlFor="compress-bg">
                Transparency Fill Color (if targeting JPEG)
              </label>
              <div className="flex items-center gap-2">
                <input
                  id="compress-bg"
                  type="color"
                  value={backgroundColor}
                  onChange={(e) => setBackgroundColor(e.target.value.toUpperCase())}
                  className="h-9 w-12 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
                />
                <span className="text-xs font-mono text-slate-600">{backgroundColor}</span>
              </div>
            </div>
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
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <Minimize2 className="w-4 h-4" />}
              {loading ? 'Compressing...' : 'Compress Image'}
            </button>
          </div>
        </form>
      )}

      {resultItem && <BeforeAfterComparison item={resultItem} />}
    </div>
  );
}
