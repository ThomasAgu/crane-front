export type ScenarioCategory = "chaos" | "stress";

export interface ScenarioDto {
  id: number;
  name: string;
  description: string;
  category: ScenarioCategory;
  function_name: string;
}

export interface ScenarioExecutionRequestDto {
  scenario_id: number;
  target_scope: "service" | "application";
  service_name?: string;
  duration_seconds: number;
  parameters: Record<string, number | string>;
}

export interface StressMetricsDto {
  total_requests: number;
  failed_requests: number;
  avg_response_time_ms: number;
  p95_response_time_ms: number;
  p99_response_time_ms: number;
  max_response_time_ms: number;
  requests_per_second: number;
  error_rate_pct: number;
  per_endpoint_stats: Array<{ endpoint: string; requests: number; failures: number; avg_ms: number; p95_ms: number }>;
}

export interface ScenarioAlertDto {
  name: string;
  status: string;
  severity?: string;
  labels?: Record<string, string>;
  annotations?: { summary?: string; description?: string };
  captured_at?: number;
  fingerprint?: string | null;
}

export interface ScenarioReportDto {
  metadata: {
    scenario_id: number;
    scenario_name: string;
    scenario_category: ScenarioCategory;
    app_id: number;
    app_name: string;
    app_host: string;
    generated_at: string;
  };
  execution: {
    success: boolean;
    duration_seconds: number;
    error: string | null;
    events: Array<{ ts: number; msg: string }>;
  };
  stress_metrics: StressMetricsDto | null;
  alert_summary: {
    total_captured: number;
    total_firing: number;
    total_resolved: number;
    alerts: ScenarioAlertDto[];
    unique_alert_names: string[];
    reporter_wait?: { expected_alert_names?: string[] };
  };
  verdict: {
    result: "PASSED" | "DEGRADED" | "FAILED" | string;
    reasons: string[];
  };
}
