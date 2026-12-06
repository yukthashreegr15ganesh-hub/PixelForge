import React, { useState } from 'react';
import { RefreshCw, Loader2, AlertCircle, Info } from 'lucide-react';
import ImageSelectorBar from '../components/ImageSelectorBar';
import BeforeAfterComparison from '../components/BeforeAfterComparison';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';

const BACKGROUND_SWATCHES = [
  { label: 'White', value: '#FFFFFF' },
  { label: 'Black', value: '#000000' },
  { label: 'Light Grey', value: '#F1F5F9' },
  { label: 'Brand Blue', value: '#2563EB' },
];

export default function ConverterPage() {
  const { uploadedImages, selectedImageId, preferences, setLatestJob } = useApp();
  const activeImage = uploadedImages.find((i) => i.image_id === selectedImageId) || uploadedImages[0];

  const [targetFormat, setTargetFormat] = useState('WEBP');
  const [backgroundColor, setBackgroundColor] = useState(preferences.defaultBackgroundColor || '#FFFFFF');
  const [quality, setQuality] = useState(90);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [resultItem, setResultItem] = useState(null);

  const showBgSelector = targetFormat === 'JPEG' && activeImage?.has_transparency;

  const handleConvert = async (e) => {
    e.preventDefault();
    if (!activeImage) return;
    setLoading(true);
    setError(null);

    try {
      const job = await api.convertImage({
        image_id: activeImage.image_id,
        target_format: targetFormat,
        background_color: backgroundColor,
        quality: Number(quality),
      });
      setLatestJob(job);
      setResultItem(job.items?.[0] || null);
    } catch (err) {
      setError(err.message || 'Conversion failed.');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-bold text-slate-900">Format Converter</h1>
        <p className="text-sm text-slate-500 mt-0.5">
          Convert between JPEG, PNG, and WEBP with automatic transparency detection and backdrop compositing.
        </p>
      </div>

      <ImageSelectorBar />

      {activeImage && (
        <form
          onSubmit={handleConvert}
          className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-6"
        >
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <span className="block text-xs font-semibold text-slate-700 mb-2">Target Output Format</span>
              <div className="grid grid-cols-3 gap-3">
                {[
                  { id: 'JPEG', label: 'JPEG', desc: 'Small photos' },
                  { id: 'PNG', label: 'PNG', desc: 'Lossless + Alpha' },
                  { id: 'WEBP', label: 'WEBP', desc: 'Modern + Alpha' },
                ].map((fmt) => (
                  <button
                    key={fmt.id}
                    type="button"
                    onClick={() => setTargetFormat(fmt.id)}
                    className={`p-3.5 rounded-xl border text-left transition ${
                      targetFormat === fmt.id
                        ? 'border-blue-500 bg-blue-50/70 ring-2 ring-blue-500/20'
                        : 'border-slate-200 hover:bg-slate-50'
                    }`}
                  >
                    <div className="text-sm font-bold text-slate-900">{fmt.label}</div>
                    <div className="text-[11px] text-slate-500 mt-0.5">{fmt.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            <div>
              <div className="flex justify-between text-xs font-semibold text-slate-700 mb-2">
                <span>Conversion Quality ({targetFormat === 'PNG' ? 'Lossless' : `${quality}%`})</span>
              </div>
              <input
                type="range"
                min={10}
                max={100}
                value={quality}
                disabled={targetFormat === 'PNG'}
                onChange={(e) => setQuality(Number(e.target.value))}
                aria-label="Conversion quality"
                className="w-full accent-blue-600 disabled:opacity-40"
              />
              <p className="text-xs text-slate-500 mt-2">
                Source format: <strong>{activeImage.detected_format}</strong> ·{' '}
                {activeImage.has_transparency ? 'Contains alpha transparency' : 'Opaque image'}
              </p>
            </div>
          </div>

          {showBgSelector && (
            <div className="rounded-xl bg-blue-50/70 border border-blue-200 p-4 space-y-3">
              <div className="flex items-center gap-2 text-xs font-semibold text-blue-900">
                <Info className="w-4 h-4 text-blue-600" />
                <span>
                  This image has alpha transparency. JPEG does not support transparency—choose a matte background color:
                </span>
              </div>
              <div className="flex flex-wrap items-center gap-3">
                {BACKGROUND_SWATCHES.map((sw) => (
                  <button
                    key={sw.value}
                    type="button"
                    onClick={() => setBackgroundColor(sw.value)}
                    className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-lg border text-xs font-semibold transition ${
                      backgroundColor === sw.value
                        ? 'border-blue-600 bg-white text-blue-700 shadow-sm'
                        : 'border-slate-200 bg-white/80 text-slate-700'
                    }`}
                  >
                    <span
                      className="w-3.5 h-3.5 rounded-full border border-slate-300"
                      style={{ backgroundColor: sw.value }}
                    />
                    {sw.label}
                  </button>
                ))}
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700">
                  Custom:
                  <input
                    type="color"
                    value={backgroundColor}
                    onChange={(e) => setBackgroundColor(e.target.value.toUpperCase())}
                    aria-label="Custom background color"
                    className="w-8 h-8 rounded border border-slate-300 p-0.5 cursor-pointer"
                  />
                  <span className="font-mono">{backgroundColor}</span>
                </label>
              </div>
            </div>
          )}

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
              {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />}
              {loading ? 'Converting...' : `Convert to ${targetFormat}`}
            </button>
          </div>
        </form>
      )}

      {resultItem && <BeforeAfterComparison item={resultItem} />}
    </div>
  );
}
