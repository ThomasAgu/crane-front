import React, { FC, useCallback, useEffect, useMemo, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ReportService } from "@/lib/api/reportService";
import { AppService } from "@/lib/api/appService";
import { StatsReportDto } from "@/lib/dto/StatsReportDto";
import { AlertReportDto } from "@/lib/dto/AlertReportDto";
import { ContainerStatsDto } from "@/lib/dto/ContainerStats";
import { TimeRange } from "@/lib/types/TimeRange";
import { KPICard } from "./KPICard";
import { MetricsDashboard } from "./OverlappedMetricsDashboard";
import { RealtimeDashboard } from "./RealtimeDashboard";
import { AlertDashboard } from "./AlertDashboard";
import TimeRangeSelector from "./TimeRangeSelector";
import { COLORS, fmt } from "./statsUtils";
import { useSseStream } from "@/hooks/useSseStream";
import { ChartNoAxesColumn } from "lucide-react";
import { EmptyState, ErrorState } from "@/components/ui/ScreenState";
import type { SseMessage } from "@/lib/sseClient.mjs";

export const StatsPanel: FC<{ appId: string; appStatus: string }> = ({ appId, appStatus }) => {
  const queryClient = useQueryClient();
  const [timeRange, setTimeRange] = useState<TimeRange>("1h");
  const [selectedService, setSelectedService] = useState<string | null>(null);
  const [selectedMetric, setSelectedMetric] = useState<"cpu" | "memory" | "net" | "disk">("cpu");
  const [liveAlerts, setLiveAlerts] = useState<AlertReportDto["alerts"]>([]);
  const [alertStreamError, setAlertStreamError] = useState<string | null>(null);

  // --- QUERY 1: HISTORIAL (Cacheado) ---
  const { data: statsData, isLoading: loadingHistory, error: historyError, refetch: refetchHistory } = useQuery({
    queryKey: ["stats", appId, timeRange], // Cache único por App y Rango
    queryFn: () => ReportService.getStats(appId, timeRange) as Promise<StatsReportDto>,
    enabled: timeRange !== "0", // No se ejecuta en modo Realtime
    staleTime: 1000 * 60 * 5,   // Considera la data "fresca" por 5 min
    gcTime: 1000 * 60 * 30,     // Mantiene el cache en memoria 30 min aunque no se use
  });

  // --- QUERY 2: REALTIME initial state ---
  const { data: realtimeData, isLoading: loadingRealtime, error: realtimeError, refetch: refetchRealtime } = useQuery({
    queryKey: ["realtime", appId],
    queryFn: async () => {
      const data = await AppService.getStats(appId);
      return (Array.isArray(data) ? data : [data]) as ContainerStatsDto[];
    },
    enabled: timeRange === "0", // Solo se ejecuta si es tiempo real
  });

  const {
    data: alertData,
    isLoading: loadingAlerts,
    error: alertError,
  } = useQuery({
    queryKey: ["alerts", appId, timeRange],
    queryFn: async (): Promise<AlertReportDto> => {
      if (timeRange === "0") {
        const { active_alerts: activeAlerts, count } = await ReportService.getActiveAlerts(appId);
        const alerts = activeAlerts;
        return {
          app_id: Number(appId),
          time_range: "1h",
          generated_at: new Date().toISOString(),
          alerts,
          summary: {
            total: count,
            firing: count,
            resolved: alerts.filter((alert) => alert.status === "resolved").length,
          },
        };
      }

      return ReportService.getAlerts(appId, timeRange);
    },
  });

  const handleStatsEvent = useCallback((message: SseMessage) => {
    try {
      const payload = JSON.parse(message.data) as {
        app_id: number | string;
        stats: ContainerStatsDto | ContainerStatsDto[];
      };
      if (String(payload.app_id) !== String(appId)) return;
      const stats = Array.isArray(payload.stats) ? payload.stats : [payload.stats];
      queryClient.setQueryData<ContainerStatsDto[]>(["realtime", appId], stats);
    } catch (error) {
      console.error("Error processing stats stream event:", error);
    }
  }, [appId, queryClient]);

  const highestAlertId = useMemo(() => {
    return alertData?.alerts.reduce<number | undefined>(
      (highest, alert) => highest === undefined || alert.id > highest ? alert.id : highest,
      undefined,
    );
  }, [alertData]);

  const handleAlertEvent = useCallback((message: SseMessage) => {
    try {
      const alert = JSON.parse(message.data) as AlertReportDto["alerts"][number];
      setAlertStreamError(null);
      setLiveAlerts((previous) =>
        previous.some((item) => String(item.id) === String(alert.id)) ? previous : [...previous, alert]
      );
    } catch (error) {
      console.error("Error processing alert stream event:", error);
    }
  }, []);

  useSseStream({
    url: `/apps/${encodeURIComponent(appId)}/stats/stream?interval_seconds=5`,
    event: "stats",
    enabled: timeRange === "0" && appStatus === "Activo" && !loadingRealtime,
    onEvent: handleStatsEvent,
    onServerError: (error) => {
      console.error("Stats stream error:", error);
    },
    onConnectionError: (error) => {
      console.error("Stats stream connection failed:", error);
    },
  });

  useSseStream({
    url: `/reports/${encodeURIComponent(appId)}/alerts/stream`,
    event: "alert",
    enabled: alertData !== undefined,
    afterId: highestAlertId,
    onEvent: handleAlertEvent,
    onServerError: (error) => setAlertStreamError(error.message),
    onConnectionError: (error) => setAlertStreamError(error.message),
  });

  useEffect(() => {
    setLiveAlerts([]);
    setAlertStreamError(null);
  }, [appId]);

  const displayedAlertData = useMemo(() => {
    if (!alertData || liveAlerts.length === 0) return alertData ?? null;
    const alerts = [...alertData.alerts];
    const knownIds = new Set(alerts.map((alert) => String(alert.id)));
    liveAlerts.forEach((alert) => {
      if (!knownIds.has(String(alert.id))) alerts.push(alert);
    });
    return {
      ...alertData,
      alerts,
      summary: {
        total: alerts.length,
        firing: alerts.filter((alert) => alert.status === "firing").length,
        resolved: alerts.filter((alert) => alert.status === "resolved").length,
      },
    };
  }, [alertData, liveAlerts]);

  // Estado unificado de carga
  const loading = loadingHistory || loadingRealtime;
  const alertErrorMessage = alertError
    ? alertError instanceof Error
      ? alertError.message
      : "No se pudieron cargar las alertas."
    : alertStreamError;

  // Lógica para setear el primer servicio disponible (solo una vez por dataset)
  useEffect(() => {
    if (!selectedService) {
      if (timeRange !== "0" && statsData?.data_points?.length) {
        setSelectedService(statsData.data_points[0].container_name);
      } else if (timeRange === "0" && realtimeData?.length) {
        setSelectedService(realtimeData[0].container_name);
      }
    }
  }, [statsData, realtimeData, timeRange, selectedService]);


  const uniqueServices = useMemo(() => {
    if (timeRange === "0" && realtimeData) {
      return realtimeData.map((c) => ({ name: c.container_name, id: c.container_id }));
    }
    if (!statsData?.data_points) return [];
    const serviceMap = new Map<string, string>();
    statsData.data_points.forEach((p) => serviceMap.set(p.container_name, p.container_id));
    return Array.from(serviceMap.entries()).map(([name, id]) => ({ name, id }));
  }, [statsData, realtimeData, timeRange]);

  const selectedServiceData = useMemo(() => {
    if (timeRange === "0" || !statsData?.data_points || !selectedService) return [];
    return statsData.data_points.filter((p) => p.container_name === selectedService);
  }, [statsData, selectedService, timeRange]);

  const kpiMetrics = useMemo(() => {
      if (timeRange === "0" && realtimeData && selectedService) {
        const container = realtimeData.find((c) => c.container_name === selectedService);
        if (!container) {
          return {
            cpu: { min: 0, max: 0, avg: 0 },
            memory: { min: 0, max: 0, avg: 0 },
            diskIO: { readTotal: 0, writeTotal: 0 },
            network: { uploadTotal: 0, downloadTotal: 0 },
          };
        }
  
        const memoryPercentage = container.memory_percentage;
  
        return {
          cpu: { min: container.cpu_percentage, max: container.cpu_percentage, avg: container.cpu_percentage },
          memory: { min: memoryPercentage, max: memoryPercentage, avg: memoryPercentage },
          diskIO: {
            readTotal: container.block_read / 1024 / 1024, // Convert to MB
            writeTotal: container.block_write / 1024 / 1024,
          },
          network: {
            uploadTotal: container.net_upload / 1024 / 1024, // Convert to MB
            downloadTotal: container.net_download / 1024 / 1024,
          },
        };
      }
  
      if (!statsData || !selectedService) {
        return {
          cpu: { min: 0, max: 0, avg: 0 },
          memory: { min: 0, max: 0, avg: 0 },
          diskIO: { readTotal: 0, writeTotal: 0 },
          network: { uploadTotal: 0, downloadTotal: 0 },
        };
      }
  
      const summary = statsData.summary?.[selectedService];
  
      // CPU metrics from summary
      const cpuMetrics = summary
        ? {
            min: summary.min_cpu,
            max: summary.max_cpu,
            avg: summary.avg_cpu,
          }
        : { min: 0, max: 0, avg: 0 };
  
      // Memory metrics from summary
      const memoryMetrics = summary
        ? {
            min: summary.min_memory,
            max: summary.max_memory,
            avg: summary.avg_memory,
          }
        : { min: 0, max: 0, avg: 0 };
  
      // Disk I/O totals (sum of read + write)
      const diskTotals = selectedServiceData && selectedServiceData.reduce(
        (acc, point) => ({
          read: acc.read + (point.block_read_mb || 0),
          write: acc.write + (point.block_write_mb || 0),
        }),
        { read: 0, write: 0 }
      ) || { read: 0, write: 0 };
  
      // Network I/O totals (sum of upload + download)
      const netTotals = selectedServiceData && selectedServiceData.reduce(
        (acc, point) => ({
          upload: acc.upload + (point.net_upload_mb || 0),
          download: acc.download + (point.net_download_mb || 0),
        }),
        { upload: 0, download: 0 }
      ) || { upload: 0, download: 0 };
  
      return {
        cpu: cpuMetrics,
        memory: memoryMetrics,
        diskIO: {
          readTotal: diskTotals.read,
          writeTotal: diskTotals.write,
        },
        network: {
          uploadTotal: netTotals.upload,
          downloadTotal: netTotals.download,
        },
      };
    }, [statsData, realtimeData, selectedService, selectedServiceData, timeRange]);
  
  // --- RENDERING ---

  if (timeRange === "0") {
    return (
      <div className="flex min-h-screen flex-col gap-6 bg-slate-50 p-6 text-slate-900">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Observabilidad</p>
          <div className="mt-1 flex flex-wrap items-center gap-3">
            <h1 className="text-2xl font-semibold tracking-tight">Estadísticas en tiempo real</h1>
            <span className="inline-flex items-center gap-2 rounded-full border border-emerald-200 bg-emerald-50 px-3 py-1 text-xs font-medium text-emerald-700">
              <span className="h-2 w-2 animate-pulse rounded-full bg-emerald-500" />
              Actualización cada 5 s
            </span>
          </div>
        </div>
        <TimeRangeSelector timeRange={timeRange} setTimeRange={setTimeRange} appStatus={appStatus} />
        {realtimeError && !realtimeData
          ? <ErrorState title="No se pudieron cargar las estadísticas." detail={realtimeError.message} onRetry={refetchRealtime} />
          : <RealtimeDashboard data={realtimeData || null} loading={loading} />}
        <AlertDashboard
          data={displayedAlertData}
          loading={loadingAlerts}
          error={alertErrorMessage}
        />
      </div>
    );
  }

  return (
    <div className="flex min-h-screen flex-col gap-6 bg-slate-50 p-6 text-slate-900">
      {/* Header & Selector de servicio igual que antes */}
      <div>
        <p className="text-xs font-semibold uppercase tracking-[0.16em] text-slate-500">Observabilidad</p>
        <h2 className="mt-1 text-2xl font-semibold tracking-tight">Estadísticas históricas</h2>
        <p className="mt-1 text-sm text-slate-500">Uso y actividad de los contenedores durante el período seleccionado.</p>
        <TimeRangeSelector timeRange={timeRange} setTimeRange={setTimeRange} appStatus={appStatus} />
      </div>

      {/* Selector de Servicio */}
      {uniqueServices.length > 0 && (
        <div className="flex flex-col gap-2 sm:max-w-sm">
           <label htmlFor="stats-service" className="text-sm font-semibold text-slate-700">Servicio</label>
           
           <select 
             id="stats-service"
             value={selectedService || ""} 
             onChange={(e) => setSelectedService(e.target.value)}
             className="rounded-xl border border-slate-200 bg-white px-4 py-3 text-sm text-slate-800 shadow-sm transition hover:border-slate-300 focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-100"
           >
             {uniqueServices.map((s) => <option key={s.id} value={s.name}>{s.name}</option>)}
           </select>
        </div>
      )}

      {/* KPI Cards & Dashboards */}
      <div className="flex flex-col xl:flex-row gap-6">
        <div className="w-full xl:w-1/3">
          {historyError && !statsData ? (
            <ErrorState title="No se pudieron cargar las estadísticas." detail={historyError.message} onRetry={refetchHistory} />
          ) : !loading && !statsData?.data_points?.length ? (
            <EmptyState icon={<ChartNoAxesColumn size={24} />} title="Sin mediciones en este período" description="Los datos aparecen mientras la aplicación está en ejecución." />
          ) : (
            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-2 gap-6 h-full">
               <KPICard title="CPU" value={`${fmt(kpiMetrics.cpu.avg, 2)}%`} color={COLORS.cpu} loading={loading} stats={kpiMetrics.cpu} />
               <KPICard title="Memoria" value={`${fmt(kpiMetrics.memory.avg, 2)}%`} color={COLORS.mem} loading={loading} stats={kpiMetrics.memory} />
               <KPICard title="Disco L/E" value={`${fmt(kpiMetrics.diskIO.readTotal, 1)} / ${fmt(kpiMetrics.diskIO.writeTotal, 1)} MB`} color={COLORS.disk} loading={loading} />
               <KPICard title="Red S/B" value={`${fmt(kpiMetrics.network.uploadTotal, 1)} / ${fmt(kpiMetrics.network.downloadTotal, 1)} MB`} color={COLORS.net} loading={loading} />
            </div>
          )}
        </div>
        <div className="w-full xl:w-2/3">
          <AlertDashboard
            data={alertData ?? null}
            loading={loadingAlerts}
            error={alertErrorMessage}
          />
        </div>
      </div>

      {selectedServiceData.length > 0 && (
        <MetricsDashboard 
          timeRange={timeRange}
          data={selectedServiceData} 
          selectedMetric={selectedMetric}
          onMetricChange={setSelectedMetric}
          loading={loading}
          alerts={displayedAlertData?.alerts ?? []}
        />
      )}
    </div>
  );
};