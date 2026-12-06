import React from 'react';
import { Link } from 'react-router-dom';
import {
  Sparkles,
  Maximize2,
  Minimize2,
  RefreshCw,
  Layers,
  ShieldCheck,
  ArrowRight,
  SlidersHorizontal,
  FileArchive,
} from 'lucide-react';

const FEATURES = [
  {
    title: 'Precision Resizing',
    desc: 'Custom dimensions, percentage scaling, social presets, fit/fill/pad modes, and automatic aspect-ratio protection.',
    icon: Maximize2,
    to: '/resizer',
    color: 'text-blue-600 bg-blue-50',
  },
  {
    title: 'Intelligent Compression',
    desc: 'Fine-tune JPEG, PNG, and WEBP compression with real-time SSIM/PSNR quality verification and size reduction metrics.',
    icon: Minimize2,
    to: '/compressor',
    color: 'text-violet-600 bg-violet-50',
  },
  {
    title: 'Smart Format Conversion',
    desc: 'Convert seamlessly between JPG, PNG, and WEBP with automatic alpha transparency detection and custom backdrop fill.',
    icon: RefreshCw,
    to: '/converter',
    color: 'text-indigo-600 bg-indigo-50',
  },
  {
    title: 'Batch Pipeline & ZIP',
    desc: 'Process dozens of images in parallel with isolated error reporting and one-click secure ZIP downloads.',
    icon: Layers,
    to: '/batch',
    color: 'text-sky-600 bg-sky-50',
  },
];

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-slate-50 text-slate-900">
      {/* Top Navbar */}
      <header className="bg-white/90 backdrop-blur border-b border-slate-200 sticky top-0 z-20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-blue-600 to-violet-600 flex items-center justify-center text-white shadow-sm">
              <Sparkles className="w-5 h-5" />
            </div>
            <span className="text-lg font-bold tracking-tight">PixelForge</span>
          </div>

          <div className="flex items-center gap-3">
            <Link
              to="/dashboard"
              className="px-4 py-2 rounded-xl text-sm font-medium text-slate-700 hover:bg-slate-100 transition"
            >
              Dashboard
            </Link>
            <Link
              to="/upload"
              className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-sm hover:opacity-95 transition"
            >
              Launch Studio
              <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-16 pb-14">
        <div className="max-w-3xl mx-auto text-center space-y-6">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-blue-50 border border-blue-200/80 text-blue-700 text-xs font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Powered by Pillow & OpenCV · Magic-Byte Validated · Zero Quality Guesswork
          </div>

          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-slate-900 leading-tight">
            Intelligent Batch Image{' '}
            <span className="bg-gradient-to-r from-blue-600 to-violet-600 bg-clip-text text-transparent">
              Resizer & Compressor
            </span>
          </h1>

          <p className="text-base sm:text-lg text-slate-600 leading-relaxed">
            Resize, optimize, convert formats, and inspect before/after visual fidelity across entire
            batches in seconds—while keeping original files untouched and EXIF orientation accurate.
          </p>

          <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
            <Link
              to="/upload"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-sm font-semibold shadow-md hover:opacity-95 transition"
            >
              Upload Images
              <ArrowRight className="w-4 h-4" />
            </Link>
            <Link
              to="/batch"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-white border border-slate-200 text-slate-700 text-sm font-semibold hover:bg-slate-50 transition shadow-sm"
            >
              <Layers className="w-4 h-4 text-violet-600" />
              Open Batch Studio
            </Link>
          </div>
        </div>
      </section>

      {/* Capabilities Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-16">
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-5">
          {FEATURES.map(({ title, desc, icon: Icon, to, color }) => (
            <Link
              key={title}
              to={to}
              className="group bg-white rounded-2xl border border-slate-200 p-6 shadow-sm hover:shadow-md hover:border-blue-300 transition-all flex flex-col justify-between"
            >
              <div>
                <div className={`w-11 h-11 rounded-xl ${color} flex items-center justify-center mb-4`}>
                  <Icon className="w-5 h-5" />
                </div>
                <h2 className="text-base font-bold text-slate-900 mb-2 group-hover:text-blue-700 transition">
                  {title}
                </h2>
                <p className="text-sm text-slate-600 leading-relaxed">{desc}</p>
              </div>
              <div className="mt-5 inline-flex items-center gap-1 text-xs font-semibold text-blue-600">
                Open tool <ArrowRight className="w-3.5 h-3.5" />
              </div>
            </Link>
          ))}
        </div>
      </section>

      {/* Engineering Highlights */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pb-20">
        <div className="bg-white rounded-2xl border border-slate-200 p-8 shadow-sm grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="flex gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0">
              <SlidersHorizontal className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Before / After Comparison</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Interactive split-slider and side-by-side preview with real byte savings, dimensions, and SSIM/PSNR metrics.
              </p>
            </div>
          </div>

          <div className="flex gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-violet-50 text-violet-600 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Hardened File Validation</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Inspects magic bytes, rejects corrupted payloads, guards against pixel bombs, and isolates UUID temp paths.
              </p>
            </div>
          </div>

          <div className="flex gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-600 flex items-center justify-center shrink-0">
              <FileArchive className="w-5 h-5" />
            </div>
            <div>
              <h3 className="text-sm font-bold text-slate-900">Clean ZIP Delivery</h3>
              <p className="text-xs text-slate-600 mt-1 leading-relaxed">
                Deduplicates identical filenames automatically and bundles every processed image into a secure ZIP archive.
              </p>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
