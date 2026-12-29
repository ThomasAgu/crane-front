import React, { FC, useMemo, useState } from "react";
import {
  ResponsiveContainer,
  LineChart,
  Line,
  CartesianGrid,
  Tooltip,
  XAxis,
  YAxis,
  ReferenceLine,
} from "recharts";
import { ContainerDataPointDto } from "@/lib/dto/StatsReportDto";
import { AlertDto } from "@/lib/dto/AlertReportDto";
import { COLORS, fmt, downsample } from "./statsUtils";
import Loader from "@/components/ui/Loader";

interface MetricsDashboardProps {
  timeRange: "1m" | "1h" | "1d" | "1w" | "1M";
  data: ContainerDataPointDto[];
  selectedMetric?: "cpu" | "memory" | "net" | "disk";
  onMetricChange?: (metric: "cpu" | "memory" | "net" | "disk") => void;
  loading: boolean;
  alerts?: AlertDto[];
}

type MetricType = "cpu" | "memory" | "net" | "disk";

interface AlertEvent {
  alert: AlertDto;
  timestamp: number;
  key: string;
  name: string;
}

interface AlertIncident {
  key: string;
  name: string;
  firing?: AlertEvent;
  resolved?: AlertEvent;
}

interface MetricConfig {
  label: string;
  unit: string;
  color: string;
  yAxisFormatter: (value: number) => string;
  tooltipFormatter: (value: number) => string;
}

const METRIC_CONFIG: Record<MetricType, MetricConfig> = {
  cpu: {
    label: "CPU",
    unit: "%",
    color: COLORS.cpu,
    yAxisFormatter: (value: number) => `${fmt(value, Math.abs(value) < 0.1 ? 3 : Math.abs(value) < 1 ? 2 : 1)}%`,
    tooltipFormatter: (value: number) => `${fmt(value, 1)}%`,
  },
  memory: {
    label: "Memoria",
    unit: "%",
    color: COLORS.mem,
    yAxisFormatter: (value: number) => `${fmt(value, Math.abs(value) < 0.1 ? 3 : Math.abs(value) < 1 ? 2 : 1)}%`,
    tooltipFormatter: (value: number) => `${fmt(value, 1)}%`,
  },
  net: {
    label: "Red",
    unit: "MB",
    color: COLORS.net,
    yAxisFormatter: (value: number) => `${fmt(value, 1)} MB`,
    tooltipFormatter: (value: number) => `${fmt(value, 2)} MB`,
  },
  disk: {
    label: "Disco",
    unit: "MB",
    color: COLORS.disk,
    yAxisFormatter: (value: number) => `${fmt(value, 1)} MB`,
    tooltipFormatter: (value: number) => `${fmt(value, 2)} MB`,
  },
};

const getAlertIdentity = (alert: AlertDto) => {
  if (alert.fingerprint) return `${alert.alert_name ?? alert.labels.alertname}:${alert.fingerprint}`;

  const labels = Object.entries(alert.labels).sort(([left], [right]) => left.localeCompare(right));
  return JSON.stringify([alert.alert_name ?? alert.labels.alertname, alert.severity, labels]);
};

/**
 * Single Metric Dashboard Component
 * Displays one metric (CPU, Memory, Network, or Disk) at a time
 */
export const MetricsDashboard: FC<MetricsDashboardProps> = ({
  timeRange,
  data,
  selectedMetric = "cpu",
  onMetricChange,
  loading,
  alerts = [],
}) => {
  const [activeMetric, setActiveMetric] = useState<MetricType>(selectedMetric);
  const [hoveredAlertKey, setHoveredAlertKey] = useState<string | null>(null);

  // Transform data for the chart

  const chartData = useMemo(() => {
    const transformed = data.map((point) => ({
      timestamp: new Date(point.timestamp).getTime(),
      cpu: point.cpu_percentage,
      memory: point.memory_percentage,
      net: point.net_upload_mb + point.net_download_mb,
      disk: point.block_read_mb + point.block_write_mb,
    })).filter((point) => Number.isFinite(point.timestamp))
      .sort((a, b) => a.timestamp - b.timestamp);

    const sampled = downsample(transformed, 100);
    const lastPoint = transformed[transformed.length - 1];
    if (lastPoint && sampled[sampled.length - 1] !== lastPoint) {
      sampled.push(lastPoint);
    }
    return sampled;
  }, [data]);

  const alertEvents = useMemo(() => {
    if (!chartData.length) return [];

    const start = chartData[0].timestamp;
    const end = chartData[chartData.length - 1].timestamp;
    return alerts
      .map((alert) => ({ alert, timestamp: Date.parse(alert.timestamp) }))
      .filter(({ timestamp }) => Number.isFinite(timestamp) && timestamp >= start && timestamp <= end)
      .sort((a, b) => a.timestamp - b.timestamp)
      .map((event): AlertEvent => ({
        ...event,
        key: `${event.alert.id}-${event.timestamp}`,
        name: event.alert.alert_name
          ?? (typeof event.alert.labels.alertname === "string" ? event.alert.labels.alertname : null)
          ?? "Alerta",
      }));
  }, [alerts, chartData]);

  const alertIncidents = useMemo(() => {
    const groups = new Map<string, AlertEvent[]>();
    alertEvents.forEach((event) => {
      const identity = getAlertIdentity(event.alert);
      const events = groups.get(identity) ?? [];
      events.push(event);
      groups.set(identity, events);
    });

    return Array.from(groups.entries()).flatMap(([identity, events]) => {
      const incidents: AlertIncident[] = [];
      [...events].sort((a, b) => a.timestamp - b.timestamp || a.alert.id - b.alert.id)
        .forEach((event) => {
          const current = incidents[incidents.length - 1];
          if (event.alert.status === "firing") {
            if (!current?.firing || current.resolved) {
              incidents.push({ key: `${identity}-${event.key}`, name: event.name, firing: event });
            }
          } else if (current?.firing && !current.resolved) {
            current.resolved = event;
          } else {
            incidents.push({ key: `${identity}-${event.key}`, name: event.name, resolved: event });
          }
        });
      return incidents;
    }).sort((a, b) => {
      const aTimestamp = a.firing?.timestamp ?? a.resolved?.timestamp ?? 0;
      const bTimestamp = b.firing?.timestamp ?? b.resolved?.timestamp ?? 0;
      return aTimestamp - bTimestamp;
    });
  }, [alertEvents]);

  const alertMarkers = useMemo(() => alertEvents.map((event) => {
    const nearestPoint = chartData.reduce((nearest, point) =>
      Math.abs(point.timestamp - event.timestamp) < Math.abs(nearest.timestamp - event.timestamp)
        ? point
        : nearest,
    chartData[0]);
    return {
      ...event,
      value: nearestPoint[activeMetric],
      pointTimestamp: nearestPoint.timestamp,
    };
  }), [activeMetric, alertEvents, chartData]);
  const hoveredAlert = alertEvents.find((event) => event.key === hoveredAlertKey);

  const handleMetricChange = (metric: MetricType) => {
    setActiveMetric(metric);
    onMetricChange?.(metric);
  };

  const config = METRIC_CONFIG[activeMetric];

  return (
    <div className="mt-2 w-full space-y-3">
      {/* Metric Selector Tabs */}
      <div className="flex flex-wrap gap-2">
        {(["cpu", "memory", "net", "disk"] as MetricType[]).map((metric) => (
          <button
            key={metric}
            onClick={() => handleMetricChange(metric)}
            className="cursor-pointer rounded-xl border px-4 py-2.5 text-sm font-medium transition"
            style={{
              backgroundColor:
                activeMetric === metric
                  ? METRIC_CONFIG[metric].color
                  : "rgba(255,255,255,0.05)",
              color: activeMetric === metric ? "white" : "#9ca3af",
              border:
                activeMetric === metric
                  ? `2px solid`
                  : `2px solid ${METRIC_CONFIG[metric].color}`
            }}
          >
            <span className="flex items-center gap-2">
              <span
                className="w-3 h-3 rounded-full"
                style={{ 
                  backgroundColor: 
                  activeMetric === metric 
                    ? "white" 
                    : METRIC_CONFIG[metric].color 
                  }}
              />
              {METRIC_CONFIG[metric].label}
            </span>
          </button>
        ))}
      </div>

      <div className="relative w-full rounded-2xl border border-slate-200 bg-white p-5 shadow-sm sm:p-6">

        {loading && (
          <div className="absolute inset-0 z-10 flex items-center justify-center rounded-2xl bg-white/70 backdrop-blur-[1px]">
            <Loader loading={loading} width={40} height={40} />
          </div>
        )}

        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-3">
            <div className="text-base font-semibold text-slate-900">
              {config.label}
            </div>
            <div className="rounded-md bg-slate-100 px-2 py-1 text-xs font-medium text-slate-600">
              {config.unit}
            </div>
          </div>
          <div className="text-xs text-slate-500">
            {chartData.length} mediciones
          </div>
        </div>

        <div className="h-72 sm:h-80">
          <ResponsiveContainer width="100%" height="100%">
            <LineChart 
              data={chartData}
              margin={{ top: 24, right: 20, bottom: 32, left: 4 }}
            >
              <CartesianGrid
                stroke="#e9edf3"
                strokeDasharray="3 3"
              />
              <XAxis
                type="number"
                dataKey="timestamp"
                scale="time"
                domain={["dataMin", "dataMax"]}
                stroke="#cbd5e1"
                tick={{ fill: "#64748b", fontSize: 11 }}
                tickLine={false}
                angle={-45}
                textAnchor="end"
                axisLine={{ stroke: "#e2e8f0" }}
                tickFormatter={(value) => {
                  const d = new Date(value);
                  switch (timeRange) {
                    case "1h":
                      return d.toLocaleTimeString("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    case "1d":
                      return d.toLocaleTimeString("es-AR", {
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    case "1w":
                      return d.toLocaleDateString("es-AR", {
                        weekday: "short",
                        hour: "2-digit",
                        minute: "2-digit",
                      });
                    case "1m":
                      return d.toLocaleDateString("es-AR", {
                        day: "2-digit",
                        hour: "2-digit",
                        month: "short",
                      });
                    default:
                      return d.toLocaleDateString("es-AR", {
                        day: "2-digit",
                        month: "short",
                      });
                  }
                }} 
              />
              <YAxis
                domain={["auto", "auto"]}
                stroke="#cbd5e1"
                tick={{ fill: "#64748b", fontSize: 11 }}
                tickLine={false}
                axisLine={{ stroke: "#e2e8f0" }}
                tickFormatter={(value) => config.yAxisFormatter(value)}
              />
              <Tooltip
                contentStyle={{
                  backgroundColor: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 12,
                  color: "#0f172a",
                  fontSize: 12,
                  boxShadow: "0 8px 24px rgba(15, 23, 42, 0.12)",
                }}
                labelFormatter={(value) => new Date(Number(value)).toLocaleString("es-AR", {
                  day: "2-digit",
                  month: "short",
                  hour: "2-digit",
                  minute: "2-digit",
                })}
                formatter={(value: number) => [
                  config.tooltipFormatter(value),
                  config.label,
                ]}
              />

              <Line
                type="monotone"
                dataKey={activeMetric}
                stroke={config.color}
                strokeWidth={2.5}
                dot={(props) => {
                  const pointTimestamp = props.payload?.timestamp;
                  const pointAlerts = alertMarkers.filter(
                    (event) => event.pointTimestamp === pointTimestamp,
                  );
                  if (pointAlerts.length === 0) return false;

                  const size = pointAlerts.some((event) => event.key === hoveredAlertKey) ? 7 : 5;
                  return (
                    <g>
                      {pointAlerts.map((event, index) => {
                        const radius = size + (pointAlerts.length - index - 1) * 2;
                        return (
                          <circle
                            key={event.key}
                            cx={props.cx}
                            cy={props.cy}
                            r={radius}
                            fill={event.alert.status === "firing" ? "#dc2626" : "#059669"}
                            stroke="#ffffff"
                            strokeWidth={2}
                          />
                        );
                      })}
                    </g>
                  );
                }}
                name={config.label}
                activeDot={{
                  r: 5,
                  strokeWidth: 2,
                  stroke: config.color,
                  fill: "#ffffff",
                }}
              />

              {hoveredAlert && (
                <ReferenceLine
                  x={hoveredAlert.timestamp}
                  stroke={hoveredAlert.alert.status === "firing" ? "#dc2626" : "#059669"}
                  strokeWidth={2}
                  strokeDasharray="5 3"
                  label={{
                    value: `${hoveredAlert.name} · ${hoveredAlert.alert.status === "firing" ? "Disparada" : "Resuelta"}`,
                    position: "insideTop",
                    fill: hoveredAlert.alert.status === "firing" ? "#b91c1c" : "#047857",
                    fontSize: 11,
                    fontWeight: 600,
                  }}
                />
              )}
            </LineChart>
          </ResponsiveContainer>
        </div>

        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 pt-4 text-xs text-slate-500">
          <span>
            Unidad: <strong className="font-semibold text-slate-700">{config.unit}</strong>
          </span>
          <span className="inline-flex items-center gap-2">
            <span className="h-2 w-2 rounded-full" style={{ backgroundColor: config.color }} />
            {config.label}
          </span>
        </div>

        {alertEvents.length > 0 && (
          <div className="mt-4 border-t border-slate-100 pt-4">
            <div className="mb-2 flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold text-slate-700">Incidentes de alerta en la gráfica</h3>
              <span className="text-[11px] text-slate-400">{alertIncidents.length} incidentes · {alertEvents.length} eventos</span>
            </div>
            <div className="flex max-h-28 flex-wrap gap-2 overflow-y-auto">
              {alertIncidents.map((incident, index) => {
                const inProgress = Boolean(incident.firing && !incident.resolved);
                const onlyResolved = !incident.firing && Boolean(incident.resolved);
                const renderEvent = (event: AlertEvent, kind: "firing" | "resolved") => {
                  const firing = kind === "firing";
                  const isHovered = hoveredAlertKey === event.key;
                  return (
                    <button
                      key={event.key}
                      type="button"
                      onMouseEnter={() => setHoveredAlertKey(event.key)}
                      onMouseLeave={() => setHoveredAlertKey(null)}
                      onFocus={() => setHoveredAlertKey(event.key)}
                      onBlur={() => setHoveredAlertKey(null)}
                      aria-label={`${incident.name}, ${firing ? "disparada" : "resuelta"} el ${new Date(event.timestamp).toLocaleString("es-AR")}. Enfocar evento en la gráfica.`}
                      title={`${incident.name} · ${firing ? "Disparada" : "Resuelta"} · ${new Date(event.timestamp).toLocaleString("es-AR")}`}
                      className={`inline-flex max-w-full items-center gap-1.5 rounded-md border px-2 py-1 text-[10px] transition focus:outline-none focus:ring-2 focus:ring-blue-400 ${
                        isHovered
                          ? firing
                            ? "border-red-300 bg-red-100 text-red-800 ring-1 ring-red-300"
                            : "border-emerald-300 bg-emerald-100 text-emerald-800 ring-1 ring-emerald-300"
                          : firing
                            ? "border-red-100 bg-red-50 text-red-700"
                            : "border-emerald-100 bg-emerald-50 text-emerald-700"
                      }`}
                    >
                      <span className={`h-1.5 w-1.5 shrink-0 rounded-full ${firing ? "bg-red-500" : "bg-emerald-500"}`} />
                      <span>{firing ? "Disparo" : "Resolución"}</span>
                      <time className="shrink-0 text-slate-500">
                        {new Date(event.timestamp).toLocaleString("es-AR", {
                          day: "2-digit",
                          month: "short",
                          hour: "2-digit",
                          minute: "2-digit",
                        })}
                      </time>
                    </button>
                  );
                };
                return (
                  <div key={incident.key} className="flex min-w-0 items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-2">
                    <div className="min-w-0">
                      <div className="max-w-40 truncate text-[10px] font-semibold text-slate-700" title={incident.name}>
                        {incident.name}
                      </div>
                      <div className="mt-1 text-[9px] text-slate-400">
                        Incidente {index + 1} · {inProgress ? "En curso" : onlyResolved ? "Inicio previo al período" : "Resuelto"}
                      </div>
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {incident.firing && renderEvent(incident.firing, "firing")}
                      {incident.resolved && renderEvent(incident.resolved, "resolved")}
                    </div>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

export default MetricsDashboard;
