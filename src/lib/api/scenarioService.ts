import apiRequest from "./apiClient";
import type {
  ScenarioDto,
  ScenarioExecutionRequestDto,
  ScenarioReportDto,
} from "@/lib/dto/ScenarioDto";

const getScenarios = () => apiRequest<ScenarioDto[]>("/scenario/");

const executeScenario = (
  appId: number,
  request: ScenarioExecutionRequestDto
) =>
  apiRequest<ScenarioReportDto>(
    `/scenario/app/${encodeURIComponent(String(appId))}/execute`,
    "POST",
    request,
    true,
    360_000
  );

export const ScenarioService = {
  getAll: getScenarios,
  execute: executeScenario,
};
