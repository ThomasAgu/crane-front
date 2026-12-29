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
  stress_metrics: Record<string, unknown> | null;
  alert_summary: {
    total_captured: number;
    total_firing: number;
    total_resolved: number;
    alerts: Array<Record<string, unknown>>;
    unique_alert_names: string[];
  };
  verdict: {
    result: "PASSED" | "DEGRADED" | "FAILED" | string;
    reasons: string[];
  };
}
