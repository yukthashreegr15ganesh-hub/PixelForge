import React, { useState } from 'react';
import { RotateCcw, Trash2, CheckCircle2, Server } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { api } from '../api/client';

export default function SettingsPage() {
  const { preferences, updatePreferences, resetPreferences, limits } = useApp();
  const [cleanupResult, setCleanupResult] = useState(null);
  const [healthStatus, setHealthStatus] = useState(null);

  const handleCleanup = async () => {
    try {
      const res = await api.cleanupTemp();
      setCleanupResult(`Removed ${res.uploads_removed} expired upload dirs and ${res.jobs_removed} expired job dirs.`);
    } catch (err) {
      setCleanupResult(err.message || 'Cleanup failed.');
    }
  };

  const checkHealth = async () => {
    try {
      const res = await api.health();
      setHealthStatus(`Connected: ${res.app} v${res.version} (${res.status})`);
    } catch (err) {
      setHealthStatus(`Error: ${err.message}`);
    }
  };

  return (
    <div className="space-y-6 max-w-4xl">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Settings & System Controls</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Configure default processing parameters and manage temporary storage cleanup.
          </p>
        </div>
        <button
          type="button"
          onClick={resetPreferences}
          className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50"
        >
          <RotateCcw className="w-3.5 h-3.5" />
          Reset Defaults
        </button>
      </div>

      {/* Default Processing Preferences */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-5">
        <h2 className="text-base font-bold text-slate-900">Default Processing Preferences</h2>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Default JPEG Quality</span>
              <span>{preferences.defaultJpegQuality}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={preferences.defaultJpegQuality}
              onChange={(e) => updatePreferences({ defaultJpegQuality: Number(e.target.value) })}
              className="w-full accent-blue-600"
            />
          </div>

          <div>
            <div className="flex justify-between text-xs font-semibold text-slate-700 mb-1">
              <span>Default WEBP Quality</span>
              <span>{preferences.defaultWebpQuality}%</span>
            </div>
            <input
              type="range"
              min={10}
              max={100}
              value={preferences.defaultWebpQuality}
              onChange={(e) => updatePreferences({ defaultWebpQuality: Number(e.target.value) })}
              className="w-full accent-violet-600"
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default Resize Mode
            </label>
            <select
              value={preferences.defaultResizeMode}
              onChange={(e) => updatePreferences({ defaultResizeMode: e.target.value })}
              className="w-full rounded-xl border border-slate-200 px-3 py-2 text-xs bg-slate-50"
            >
              <option value="fit">Fit (Preserve Aspect Ratio)</option>
              <option value="fill">Fill (Center Crop)</option>
              <option value="pad">Pad (Letterbox)</option>
              <option value="percentage">Percentage (%)</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-semibold text-slate-700 mb-1">
              Default JPEG Alpha Matte Color
            </label>
            <div className="flex items-center gap-2">
              <input
                type="color"
                value={preferences.defaultBackgroundColor}
                onChange={(e) => updatePreferences({ defaultBackgroundColor: e.target.value.toUpperCase() })}
                className="w-10 h-9 rounded-lg border border-slate-200 p-0.5 cursor-pointer"
              />
              <span className="text-xs font-mono text-slate-600">{preferences.defaultBackgroundColor}</span>
            </div>
          </div>
        </div>

        <div className="flex flex-wrap gap-6 pt-2 border-t border-slate-100">
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.defaultMaintainAspectRatio}
              onChange={(e) => updatePreferences({ defaultMaintainAspectRatio: e.target.checked })}
              className="rounded accent-blue-600"
            />
            Lock aspect ratio by default
          </label>
          <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={preferences.preventUpscaleByDefault}
              onChange={(e) => updatePreferences({ preventUpscaleByDefault: e.target.checked })}
              className="rounded accent-blue-600"
            />
            Prevent accidental upscaling by default
          </label>
        </div>
      </div>

      {/* Backend Limits & Maintenance */}
      <div className="bg-white rounded-2xl border border-slate-200 p-6 shadow-sm space-y-4">
        <h2 className="text-base font-bold text-slate-900">Backend Security Limits & Maintenance</h2>

        {limits && (
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-500 block">Max File Size</span>
              <strong className="text-slate-900">{limits.max_file_size_mb} MB</strong>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-500 block">Max Batch Files</span>
              <strong className="text-slate-900">{limits.max_batch_files}</strong>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-500 block">Max Dimension</span>
              <strong className="text-slate-900">{limits.max_dimension.toLocaleString()} px</strong>
            </div>
            <div className="rounded-xl bg-slate-50 border border-slate-200 p-3">
              <span className="text-slate-500 block">Temp Retention</span>
              <strong className="text-slate-900">{limits.temp_ttl_hours} hours</strong>
            </div>
          </div>
        )}

        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={checkHealth}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-blue-50 text-blue-700 text-xs font-semibold hover:bg-blue-100"
          >
            <Server className="w-3.5 h-3.5" />
            Check Backend Health
          </button>

          <button
            type="button"
            onClick={handleCleanup}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-50 text-rose-700 text-xs font-semibold hover:bg-rose-100"
          >
            <Trash2 className="w-3.5 h-3.5" />
            Purge Expired Temp Files
          </button>
        </div>

        {(healthStatus || cleanupResult) && (
          <div className="rounded-xl bg-emerald-50 border border-emerald-200 px-4 py-2.5 text-xs text-emerald-800 flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-600 shrink-0" />
            <span>{cleanupResult || healthStatus}</span>
          </div>
        )}
      </div>
    </div>
  );
}
