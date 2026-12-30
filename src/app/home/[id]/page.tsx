'use client'

import React, { FC, useEffect, useState, useCallback } from "react";
import { useParams, useRouter } from "next/navigation";
import { useQueryClient } from "@tanstack/react-query";
import type { AppDto } from "@/lib/dto/AppDto";
import { AppService } from "@/lib/api/appService";
import { APPS_QUERY_KEY } from "@/hooks/useApps";
import { useSearchParams } from "next/navigation";
import NavBar from '@/components/layout/NavBar'
import AppBase from "@/components/apps/AppBase";
import { StatsPanel } from "@/components/apps/StatsPanel";
import LogsPanel from "@/components/apps/LogsPanel";
import AlertsPanel from "@/components/apps/AlertsPanel";
import ScenarioPanel from "@/components/apps/scenarios/ScenarioPanel";
import styles from '@/app/home/home.module.css'
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { GeneralPanel } from "@/components/apps/GeneralPanel";
import DeleteModal from "@/components/ui/DeleteModal";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";
import { useSseStream } from "@/hooks/useSseStream";
import Button from "@/components/ui/Button";
import type { SseMessage } from "@/lib/sseClient.mjs";

const MAX_LOG_LINES = 1000;

function limitLogHistory(value: string): string {
  return value.split(/\r?\n/).slice(-MAX_LOG_LINES).join("\n");
}

const AppDetailView: FC = () => {
  const params = useParams<{ id: string }>();
  const searchParams = useSearchParams();
  const status = searchParams.get("status") || "unknown";
  const appId = params?.id ?? "";
  const router = useRouter();
  const queryClient = useQueryClient();

  const [appStatus, setAppStatus] = useState<string>(status === 'Running' || status === 'Isolated' ? "Activo": "Inactivo");
  const [isolated, setIsolated] = useState(status === 'Isolated');
  const [app, setApp] = useState<AppDto>({} as AppDto);
  const [logs, setLogs] = useState<string>("");
  const [logsError, setLogsError] = useState<string | null>(null);
  const [logsLoadedAppId, setLogsLoadedAppId] = useState<string | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [loadError, setLoadError] = useState<string | null>(null);
  const [activeTab, setActiveTab] = useState<"general" | "stats" | "logs" | "alertas" | "scenarios">("general");
  const [isTemplate, setIsTemplate] = useState<boolean>(false);
  const [deleteModalOpen, setDeleteModalOpen] = useState(false);
  const { alertState, showAlert, handleCloseAlert } = useAlert();

    const fetchApp = useCallback(async () => {
    const res = await AppService.get(appId);
    setIsTemplate(res?.is_template);
    setApp(res ?? {} as AppDto);
  }, [appId]);

  const fetchLogs = useCallback(async () => {
    setLogsLoadedAppId(null);
    setLogs("");
    setLogsError(null);
    try {
      const currentLogs = await AppService.getLogs(appId);
      setLogs(limitLogHistory(currentLogs));
    } catch (error) {
      console.error("Error fetching app logs:", error);
      setLogsError(error instanceof Error ? error.message : "Error desconocido.");
    } finally {
      setLogsLoadedAppId(appId);
    }
  }, [appId]);

  const appendLogs = useCallback((message: SseMessage) => {
    try {
      const payload = JSON.parse(message.data) as { app_id: number | string; lines: string[] };
      if (String(payload.app_id) !== String(appId) || !Array.isArray(payload.lines)) return;
      const newLines = payload.lines.filter((line): line is string => typeof line === "string");
      if (newLines.length === 0) return;
      setLogs((current) => limitLogHistory(
        `${current}${current && !current.endsWith("\n") ? "\n" : ""}${newLines.join("\n")}`
      ));
    } catch (error) {
      console.error("Error processing logs stream event:", error);
    }
  }, [appId]);

  const loadApp = useCallback(async () => {
    setLoading(true);
    setLoadError(null);
    try {
      await fetchApp();
    } catch (error) {
      console.error("Error fetching app:", error);
      setLoadError(error instanceof Error ? error.message : "Error desconocido.");
    } finally {
      setLoading(false);
    }
  }, [fetchApp]);

  useEffect(() => {
    if (appId) void loadApp();
  }, [appId, loadApp]);

  useEffect(() => {
    if (activeTab === "logs") {
      void fetchLogs();
    }
  }, [activeTab, fetchLogs]);

  useSseStream({
    url: `/apps/${encodeURIComponent(appId)}/logs/stream?interval_seconds=2`,
    event: "logs",
    enabled: activeTab === "logs" && appStatus === "Activo" && logsLoadedAppId === appId,
    onEvent: appendLogs,
    onServerError: (error) => console.error("Logs stream error:", error),
    onConnectionError: (error) => console.error("Logs stream connection failed:", error),
  });

  const onAppAction = async (action: "start" | "stop" | "restart" | "scaleUp" | "scaleDown") => {
    try {
      if (action === "start") {
        await AppService.start(appId);
        setIsolated(false);
        setAppStatus("Activo");
      }
      if (action === "stop") {
        await AppService.stop(appId);
        setIsolated(false);
        setAppStatus("Inactivo");
      }
      if (action === "restart") await AppService.restart(appId);
      if (action === "scaleUp") await AppService.scale(appId);
      await fetchApp();
    } catch (err) {
      console.error(err);
      throw err;
    }
  };

  const handleConfirmDelete = async () => {
    setDeleteModalOpen(false);
    try {
      await AppService.delete(appId);
      await queryClient.invalidateQueries({ queryKey: APPS_QUERY_KEY });
      router.push("/home");
    } catch (error) {
      console.error(error);
      showAlert(
        error instanceof Error ? error.message : "No se pudo eliminar la aplicación.",
        "error",
        "Error al eliminar la aplicación"
      );
    }
  };

  if (loading) return <NavBar><LoadingState label="Cargando la aplicación…" shape="detail" /></NavBar>;

  if (loadError) {
    return (
      <NavBar>
        <div className={styles.homeDetailPage}>
          <ErrorState title="No se pudo cargar la aplicación." detail={loadError} onRetry={loadApp}>
            <Button variant="secondary" size="sm" onClick={() => router.push("/home")}>Volver al inicio</Button>
          </ErrorState>
        </div>
      </NavBar>
    );
  }

  return (
    <NavBar>
      <div className={styles.homeDetailPage} >
        <div className="mb-6 flex flex-wrap gap-1 rounded-xl border border-slate-200 bg-white/80 p-1 shadow-sm">
          <button className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "general" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`} onClick={() => setActiveTab("general")}>General</button>
          {!isTemplate && (
            <button className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "stats" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`} onClick={() => setActiveTab("stats")}>Estadísticas</button>
          )}
          {!isTemplate && (
              <button className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "logs" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`} onClick={() => setActiveTab("logs")}>Logs</button>
          )}
          {!isTemplate && (
            <button className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "alertas" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`} onClick={() => setActiveTab("alertas")}>Alertas</button>
          )}
          {!isTemplate && (
            <button className={`rounded-lg px-4 py-2 text-sm font-semibold transition ${activeTab === "scenarios" ? "bg-blue-600 text-white shadow-sm" : "text-slate-600 hover:bg-blue-50 hover:text-blue-700"}`} onClick={() => setActiveTab("scenarios")}>Escenarios</button>
          )}
        </div>

        <AppBase
          app={app}
          appStatus={appStatus}
          isolated={isolated}
          onAppAction={onAppAction}
          onOpenLaboratory={() => router.push(`/laboratory?appId=${app.id}`)}
          onDeleteRequest={() => setDeleteModalOpen(true)}
        />
        <div key={activeTab} className="enter">
          {activeTab === "general" && <GeneralPanel app={app} appStatus={appStatus} isolated={isolated} />}
          {activeTab === "stats" && <StatsPanel appId={appId} appStatus={appStatus} />}
          {activeTab === "logs" && (
            <LogsPanel
              logs={logsLoadedAppId === appId ? logs : ""}
              appStatus={appStatus}
              error={logsError}
              onRetry={fetchLogs}
            />
          )}
          {activeTab === "alertas" && <AlertsPanel appId={appId} />}
          {activeTab === "scenarios" && <ScenarioPanel app={app} />}
        </div>
        {deleteModalOpen && (
          <DeleteModal
            itemName={app.name}
            itemType="aplicación"
            deleteFunction={handleConfirmDelete}
            setActive={setDeleteModalOpen}
          />
        )}
        <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />
      </div>
    </NavBar>
  );
};

export default AppDetailView;