import React, { FC } from "react";
import { Activity, ArrowDownToLine, ArrowUpFromLine, Database, HardDrive, Network, Server } from "lucide-react";
import { COLORS, fmt } from "./statsUtils";
import { ContainerStatsDto } from "@/lib/dto/ContainerStats";
import Loader from "@/components/ui/Loader";

interface RealtimeDashboardProps {
  data: ContainerStatsDto[] | null;
  loading: boolean;
}

/**
 * Real-time Dashboard Component
 * Displays current container stats (when timeRange is 0)
 */
export const RealtimeDashboard: FC<RealtimeDashboardProps> = ({ data, loading }) => {
  if (loading && !data) {
    return (
      <div className="flex min-h-[320px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="flex flex-col items-center gap-4">
          <div className="mb-1 text-sm font-medium text-slate-600">Cargando estadísticas en tiempo real...</div>
          <Loader loading={loading} width={50} height={50}/>
        </div>
      </div>
    );
  }

  if (!data || data?.length === 0) {
    return (
      <div className="flex min-h-[320px] w-full items-center justify-center rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-center">
          <div className="mx-auto mb-3 flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-100 text-slate-500">
            <Server size={22} />
          </div>
          <div className="text-lg font-semibold text-slate-800">La aplicación no está ejecutándose</div>
          <div className="mt-2 text-sm text-slate-500">No se pudo conectar con ningún contenedor.</div>
        </div>
      </div>
    );
  }

  return (
    <div className="w-full space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Contenedores</h2>
          <p className="mt-0.5 text-xs text-slate-500">Consumo actual de recursos</p>
        </div>
        <span className="rounded-full border border-slate-200 bg-white px-3 py-1 text-xs font-medium text-slate-600">
          {data.length} {data.length === 1 ? "contenedor" : "contenedores"}
        </span>
      </div>

      <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-3">
        {data.map((container) => {
          const memoryPercentage = Number.isFinite(container.memory_percentage) ? container.memory_percentage : 0;
          const cpuPercentage = Number.isFinite(container.cpu_percentage) ? container.cpu_percentage : 0;
          const memoryBarWidth = Math.max(0, Math.min(memoryPercentage, 100));
          const cpuBarWidth = Math.max(0, Math.min(cpuPercentage, 100));
          
          return (
            <div
              key={container.container_id}
              className="rounded-2xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-slate-300 hover:shadow-md"
            >
              <div className="mb-5 flex min-w-0 items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-50 text-blue-600">
                  <Server size={18} />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="truncate text-sm font-semibold text-slate-900" title={container.container_name}>
                    {container.container_name}
                  </div>
                  <div className="mt-1 truncate font-mono text-[11px] text-slate-400" title={container.container}>
                    {container.container.substring(0, 12)}
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-emerald-50 px-2.5 py-1 text-[10px] font-semibold uppercase tracking-wide text-emerald-700">
                  Activo
                </span>
              </div>

              <div className="space-y-4">
                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <Activity size={14} style={{ color: COLORS.cpu }} />
                      CPU
                    </span>
                    <span className="text-sm font-semibold tabular-nums text-slate-800">
                      {fmt(cpuPercentage, 2)}%
                    </span>
                  </div>
                  <div role="progressbar" aria-label="Uso de CPU" aria-valuenow={cpuBarWidth} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full transition-all" style={{ width: `${cpuBarWidth}%`, backgroundColor: COLORS.cpu }} />
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between gap-2">
                    <span className="flex items-center gap-2 text-xs font-medium text-slate-500">
                      <Database size={14} style={{ color: COLORS.mem }} />
                      Memoria
                    </span>
                    <span className="text-right text-sm tabular-nums text-slate-500">
                      {fmt(container.memory_used / 1024 / 1024, 0)} MB
                      <strong className="ml-2 font-semibold text-slate-800">{fmt(memoryPercentage, 1)}%</strong>
                    </span>
                  </div>
                  <div role="progressbar" aria-label="Uso de memoria" aria-valuenow={memoryBarWidth} aria-valuemin={0} aria-valuemax={100} className="h-1.5 overflow-hidden rounded-full bg-slate-100">
                    <div className="h-full rounded-full transition-all" style={{ width: `${memoryBarWidth}%`, backgroundColor: COLORS.mem }} />
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 border-t border-slate-100 pt-4">
                  <div>
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <HardDrive size={13} style={{ color: COLORS.disk }} />
                      Disco · KB
                    </span>
                    <span className="mt-1.5 block text-xs font-semibold tabular-nums text-slate-700">
                      {fmt(container.block_read / 1024, 0)} leído
                    </span>
                    <span className="mt-0.5 block text-xs tabular-nums text-slate-500">
                      {fmt(container.block_write / 1024, 0)} escrito
                    </span>
                  </div>
                  <div>
                    <span className="flex items-center gap-1.5 text-[11px] font-medium text-slate-400">
                      <Network size={13} style={{ color: COLORS.net }} />
                      Red · B
                    </span>
                    <span className="mt-1.5 flex items-center gap-1 text-xs font-semibold tabular-nums text-slate-700">
                      <ArrowUpFromLine size={12} className="text-slate-400" />
                      {fmt(container.net_upload, 0)}
                    </span>
                    <span className="mt-0.5 flex items-center gap-1 text-xs tabular-nums text-slate-500">
                      <ArrowDownToLine size={12} className="text-slate-400" />
                      {fmt(container.net_download, 0)}
                    </span>
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};

export default RealtimeDashboard;
