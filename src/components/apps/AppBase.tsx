import React, { FC, useState } from "react";
import type { AppDto } from "@/lib/dto/AppDto";
import AppHostLinks from "./AppHostLinks";
import { FlaskConical, Layers2, Pause, Play, PlugZap, RefreshCcw, Trash } from "lucide-react";
import Button from "@/components/ui/Button";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";
import Badge, { ActiveBadge } from "@/components/ui/Badge";

type AppAction = "start" | "stop" | "restart" | "scaleUp";

type Props = {
  app: AppDto;
  appStatus: string;
  isolated?: boolean;
  onAppAction: (action: AppAction) => Promise<void>;
  onOpenLaboratory: () => void;
  onDeleteRequest: () => void;
};

const AppBase: FC<Props> = ({ app, appStatus, isolated = false, onAppAction, onOpenLaboratory, onDeleteRequest }) => {
  const [loadingAction, setLoadingAction] = useState<AppAction | null>(null);
  const { alertState, showAlert, handleCloseAlert } = useAlert();
  const operationFeedback = app.operation_feedback ?? [];

  const handleAppAction = async (action: AppAction) => {
    if (loadingAction) return;
    setLoadingAction(action);
    try {
      await onAppAction(action);
      const actionMessages: Record<AppAction, { message: string; title: string }> = {
        start: isolated
          ? { message: "La aplicación volvió a la red.", title: "Aplicación reconectada" }
          : { message: "La aplicación se inició.", title: "Aplicación iniciada" },
        stop: { message: "La aplicación se detuvo.", title: "Aplicación detenida" },
        restart: { message: "La aplicación se reinició.", title: "Aplicación reiniciada" },
        scaleUp: { message: "La aplicación se escaló.", title: "Aplicación escalada" },
      };
      showAlert(actionMessages[action].message, "success", actionMessages[action].title);
    } catch (error) {
      showAlert(
        error instanceof Error ? error.message : "Ocurrió un error al procesar la acción.",
        "error",
        "No se pudo completar la acción"
      );
    } finally {
      setLoadingAction(null);
    }
  };

  const renderActionButton = (action: AppAction, label: string, icon: React.ReactNode, variant: "primary" | "secondary" = "secondary") => (
    <Button
      variant={variant}
      size="sm"
      loading={loadingAction === action}
      disabled={loadingAction !== null}
      onClick={() => void handleAppAction(action)}
    >
      {icon}
      {loadingAction === action ? `${label}...` : label}
    </Button>
  );

  return (
    <div className="relative mb-6 rounded-2xl border border-slate-200 bg-gradient-to-br from-white via-white to-blue-50 p-6 shadow-sm">
      <header className="flex flex-wrap items-start justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">{app?.name ?? "Aplicación sin nombre"}</h1>
          <div className="mt-2 text-sm text-slate-500">
            {app.is_template ? <Badge tone="accent">Plantilla</Badge> : <ActiveBadge active={appStatus === "Activo"} isolated={isolated} />}
          </div>
        </div>

        <div className="flex flex-wrap gap-2 pt-1">
          <Button
            variant="secondary" size="sm"
            onClick={onOpenLaboratory}
          >
            <FlaskConical size={16} />
            Laboratorio
          </Button>
          {appStatus === "Inactivo" && !app.is_template && renderActionButton("start", "Iniciar", <Play aria-hidden="true" size={16} />, "primary")}
          {isolated && renderActionButton("start", "Reconectar", <PlugZap aria-hidden="true" size={16} />, "primary")}
          {appStatus === "Activo" && !app.is_template && renderActionButton("stop", "Detener", <Pause aria-hidden="true" size={16} />)}
          {appStatus === "Activo" && !isolated && !app.is_template && renderActionButton("restart", "Reiniciar", <RefreshCcw aria-hidden="true" size={16} />)}
          {appStatus === "Activo" && !isolated && !app.is_template && renderActionButton("scaleUp", "Escalar", <Layers2 aria-hidden="true" size={16} />)}
          <Button
            variant="dangerSubtle" size="sm"
            disabled={loadingAction !== null}
            onClick={onDeleteRequest}
          >
            <Trash aria-hidden="true" size={16} />
            Borrar
          </Button>
        </div>
      </header>
      {operationFeedback.map((feedback, index) => {
        if (!feedback.message) return null;
        const status = feedback.status.toLowerCase();
        const isSuccess = status === "success";
        const isRejected = status === "rejected";
        if (app.is_template && !isRejected) return null;
        return (
          <section
            key={`${status}-${feedback.checked_at ?? index}`}
            className={`mt-5 rounded-lg border p-4 ${
              isSuccess
                ? "border-green-200 bg-green-50 text-green-900"
                : "border-red-200 bg-red-50 text-red-900"
            }`}
            aria-label={isRejected ? "Estado del repositorio" : "Estado de inicio o actualización"}
          >
            <h2 className="text-sm font-semibold">
              {isRejected
                ? "Repositorio: solicitud rechazada"
                : `Compilación: ${isSuccess ? "exitosa" : "con errores"}`}
            </h2>
            <p className="mt-1 whitespace-pre-wrap break-words text-sm">
              {feedback.message}
            </p>
          </section>
        );
      })}
      <section className="mt-5 border-t border-slate-200 pt-4">
        <h2 className="mb-2 text-sm font-semibold uppercase tracking-wide text-slate-500">Accesos a servicios</h2>
        <AppHostLinks hosts={app.hosts} />
      </section>
        <hr className="mt-6 border-slate-200" />
      <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />
    </div>
  );
};

export default AppBase;