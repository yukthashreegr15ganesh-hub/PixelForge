import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Image as ImageIcon,
  HardDriveDownload,
  Percent,
  Layers,
  ArrowUpRight,
  RefreshCw,
} from 'lucide-react';
import {
  ResponsiveContainer,
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
  Cell,
} from 'recharts';
import { api } from '../api/client';
import { formatBytes, formatDateTime, formatPercent } from '../utils/formatters';

const CHART_COLORS = ['#2563EB', '#7C3AED', '#0EA5E9', '#10B981', '#F59E0B'];

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadStats = async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await api.getStats();
      setStats(data);
    } catch (err) {
      setError(err.message || 'Unable to load analytics.');
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    loadStats();
  }, []);

  const cards = [
    {
      label: 'Total Images Processed',
      value: stats ? stats.total_images_processed.toLocaleString() : '0',
      icon: ImageIcon,
      accent: 'bg-blue-50 text-blue-600',
    },
    {
      label: 'Total Bytes Saved',
      value: stats ? formatBytes(stats.total_bytes_saved) : '0 B',
      icon: HardDriveDownload,
      accent: 'bg-emerald-50 text-emerald-600',
    },
    {
      label: 'Average Compression',
      value: stats ? formatPercent(stats.average_compression_percentage) : '0%',
      icon: Percent,
      accent: 'bg-violet-50 text-violet-600',
    },
    {
      label: 'Total Processing Jobs',
      value: stats ? stats.total_batch_jobs.toLocaleString() : '0',
      icon: Layers,
      accent: 'bg-sky-50 text-sky-600',
    },
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">Analytics Dashboard</h1>
          <p className="text-sm text-slate-500 mt-0.5">
            Live processing metrics calculated from real completed jobs.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <button
            type="button"
            onClick={loadStats}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-xl bg-white border border-slate-200 text-xs font-semibold text-slate-700 hover:bg-slate-50 transition"
          >
            <RefreshCw className={`w-3.5 h-3.5 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </button>
          <Link
            to="/upload"
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-gradient-to-r from-blue-600 to-violet-600 text-white text-xs font-semibold shadow-sm hover:opacity-95 transition"
          >
            New Upload
            <ArrowUpRight className="w-3.5 h-3.5" />
          </Link>
        </div>
      </div>

      {error && (
        <div className="rounded-xl bg-rose-50 border border-rose-200 px-4 py-3 text-sm text-rose-700">
          {error}
        </div>
      )}

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        {cards.map(({ label, value, icon: Icon, accent }) => (
          <div key={label} className="bg-white rounded-2xl border border-slate-200 p-5 shadow-sm">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-slate-500">{label}</span>
              <div className={`w-9 h-9 rounded-xl ${accent} flex items-center justify-center`}>
                <Icon className="w-4 h-4" />
              </div>
            </div>
            <div className="text-2xl font-bold text-slate-900 mt-3">{value}</div>
          </div>
        ))}
      </div>

      {/* Charts + Recent Activity */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <h2 className="text-base font-bold text-slate-900">Output Format Distribution</h2>
          <p className="text-xs text-slate-500 mb-4">Processed files grouped by target format</p>

          {stats?.format_distribution?.length ? (
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={stats.format_distribution}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#E2E8F0" />
                  <XAxis dataKey="format" tick={{ fontSize: 12, fill: '#475569' }} />
                  <YAxis allowDecimals={false} tick={{ fontSize: 12, fill: '#475569' }} />
                  <Tooltip
                    formatter={(value, name) =>
                      name === 'count' ? [`${value} images`, 'Processed'] : [formatBytes(value), 'Saved']
                    }
                  />
                  <Bar dataKey="count" radius={[8, 8, 0, 0]}>
                    {stats.format_distribution.map((entry, idx) => (
                      <Cell key={entry.format} fill={CHART_COLORS[idx % CHART_COLORS.length]} />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          ) : (
            <div className="h-64 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              No processed images recorded yet. Upload and process images to view format distribution.
            </div>
          )}
        </div>

        <div className="lg:col-span-3 bg-white rounded-2xl border border-slate-200 p-6 shadow-sm">
          <div className="flex items-center justify-between mb-4">
            <div>
              <h2 className="text-base font-bold text-slate-900">Recent Processing Activity</h2>
              <p className="text-xs text-slate-500">Latest single and batch jobs</p>
            </div>
            <Link to="/history" className="text-xs font-semibold text-blue-600 hover:underline">
              View all
            </Link>
          </div>

          {stats?.recent_activity?.length ? (
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="pb-2.5 font-semibold">Job Type</th>
                    <th className="pb-2.5 font-semibold">Status</th>
                    <th className="pb-2.5 font-semibold">Files</th>
                    <th className="pb-2.5 font-semibold">Saved</th>
                    <th className="pb-2.5 font-semibold">Date</th>
                    <th className="pb-2.5 font-semibold text-right">Action</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {stats.recent_activity.map((job) => (
                    <tr key={job.job_id} className="hover:bg-slate-50/80">
                      <td className="py-3 font-semibold text-slate-800 capitalize">{job.job_type}</td>
                      <td className="py-3">
                        <span
                          className={`px-2 py-0.5 rounded-full text-[11px] font-semibold ${
                            job.status === 'completed'
                              ? 'bg-emerald-50 text-emerald-700'
                              : job.status === 'partial'
                              ? 'bg-amber-50 text-amber-700'
                              : 'bg-rose-50 text-rose-700'
                          }`}
                        >
                          {job.status}
                        </span>
                      </td>
                      <td className="py-3 text-slate-600">
                        {job.succeeded_files}/{job.total_files}
                      </td>
                      <td className="py-3 text-emerald-700 font-medium">
                        {formatBytes(job.total_bytes_saved)} ({formatPercent(job.average_compression_percentage)})
                      </td>
                      <td className="py-3 text-slate-500">{formatDateTime(job.created_at)}</td>
                      <td className="py-3 text-right">
                        <Link
                          to={`/results/${job.job_id}`}
                          className="text-blue-600 font-semibold hover:underline"
                        >
                          Inspect
                        </Link>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="h-64 rounded-xl bg-slate-50 border border-dashed border-slate-200 flex items-center justify-center text-xs text-slate-500 text-center px-4">
              No processing activity yet. Run a resize, compression, conversion, or batch job to populate history.
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
