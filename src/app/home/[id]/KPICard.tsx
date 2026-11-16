import React, { FC } from "react";
import Loader from "@/components/ui/Loader";

interface KPICardProps {
  title: string;
  value: string;
  stats?: {
    min?: number;
    max?: number;
    avg?: number;
  };
  color: string;
  loading: boolean;
}

/**
 * KPI Card Component - Minimalistic
 * Displays a metric with its current value and min/max/avg stats
 * Clean, stats-focused design without visualizations
 */
export const KPICard: FC<KPICardProps> = ({ title, value, stats, color, loading }) => (
  <div
    aria-busy={loading}
    className="relative flex min-h-36 flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:-translate-y-0.5 hover:shadow-md"
  >
    <div className="absolute inset-x-0 top-0 h-1" style={{ backgroundColor: color }} />
    {loading && (
      <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/80 backdrop-blur-[1px]">
        <Loader loading={loading} width={40} height={40} />
      </div>
    )}

    <div className="flex items-center gap-2">
      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: color }} />
      <h3 className="text-xs font-semibold uppercase tracking-[0.12em] text-slate-500">
        {title}
      </h3>
    </div>
    <div className="mt-3 break-words text-2xl font-semibold leading-tight tracking-tight text-slate-900 sm:text-3xl">
      {value}
    </div>

    {stats && (
      <div className="mt-auto grid grid-cols-3 gap-2 border-t border-slate-100 pt-4">
        {stats.min !== undefined && (
          <div className="flex min-w-0 flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Mínimo</span>
            <span className="mt-1 truncate text-sm font-semibold text-slate-700" title={stats.min.toFixed(2)}>
              {stats.min.toFixed(2)}
            </span>
          </div>
        )}
        {stats.avg !== undefined && (
          <div className="flex min-w-0 flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Promedio</span>
            <span className="mt-1 truncate text-sm font-semibold text-slate-700" title={stats.avg.toFixed(2)}>
              {stats.avg.toFixed(2)}
            </span>
          </div>
        )}
        {stats.max !== undefined && (
          <div className="flex min-w-0 flex-col">
            <span className="text-[10px] font-medium uppercase tracking-wide text-slate-400">Máximo</span>
            <span className="mt-1 truncate text-sm font-semibold text-slate-700" title={stats.max.toFixed(2)}>
              {stats.max.toFixed(2)}
            </span>
          </div>
        )}
      </div>
    )}
  </div>
);
