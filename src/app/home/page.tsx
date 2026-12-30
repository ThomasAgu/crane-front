"use client";
import { useApps } from "@/hooks/useApps";
import NavBar from "@/components/layout/NavBar";
import Dashboard from "@/components/apps/Dashboard";
import EmptyHomeDashboard from "@/components/apps/EmptyHomeDashboard";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import type { AppDto } from "@/lib/dto/AppDto";
import styles from "./home.module.css";

export default function HomePage() {
  const { apps, loading, error, refreshApps, removeApp } = useApps();
  const { alertState, showAlert, handleCloseAlert } = useAlert();

  // El aviso no puede estar en la tarjeta, porque desaparece con la aplicación.
  const handleDelete = (appId: AppDto["id"]) => {
    removeApp(appId);
    showAlert("La aplicación se eliminó.", "success", "Aplicación eliminada");
  };

  const render = () => {
    if (loading) return <LoadingState label="Cargando tus aplicaciones…" shape="page" />;
    if (error && apps.length === 0) return <ErrorState title={error} onRetry={refreshApps} />;

    if (apps.length === 0) {
      return (
        <div className={`${styles.noAppsContainer} enter`}>
          <EmptyHomeDashboard />
        </div>
      );
    }

    return (
      <div className={`${styles.appsContainer} enter`}>
        <header className={styles.homeHeader}>
          <p className={styles.homeEyebrow}>CRANE · Aplicaciones</p>
          <h1 className={styles.homeTitle}>Aplicaciones</h1>
          <p className={styles.homeDescription}>
            Administrá tus aplicaciones y accedé rápidamente a sus recursos.
          </p>
        </header>
        <Dashboard apps={apps} onUpdate={refreshApps} onDelete={handleDelete} />
      </div>
    );
  };

  return (
    <NavBar>
      {render()}
      <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} global />
    </NavBar>
  );
}
