"use client";

import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { useParams, useRouter } from "next/navigation";
import { ArrowLeft, Check, X } from "lucide-react";
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { AlertSnackbar, useAlert } from "@/components/ui/AlertSnackbar";
import NavBar from "@/components/layout/NavBar";
import { RequirePermission } from "@/components/layout/RequirePermission";
import { ActionService } from "@/lib/api/actionService";
import { RepositoryService } from "@/lib/api/repositoryService";
import type { ActionDto } from "@/lib/dto/ActionDto";
import type { PublishedAppDto } from "@/lib/dto/AppDto";
import type { RepositoryDto } from "@/lib/dto/RepositoryDto";
import ServiceCard from "@/components/apps/ServiceCard";
import NetworkList from "@/components/apps/NetworkList";
import AlertCard from "@/components/apps/AlertCard";
import EnvironmentVariables from "@/components/apps/EnvironmentVariables";
import RepositoryRejectionForm from "@/components/store/RepositoryRejectionForm";
import Button from "@/components/ui/Button";
import styles from "@/components/store/store.module.css";
import { PublicationBadge } from "@/components/ui/Badge";
import { formatDateTime } from "@/lib/dates";

export default function StoreItemDetail() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const [repository, setRepository] = useState<RepositoryDto | null>(null);
  const [app, setApp] = useState<PublishedAppDto | null>(null);
  const [actions, setActions] = useState<ActionDto[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const { alertState, showAlert, handleCloseAlert } = useAlert();
  const [actionLoading, setActionLoading] = useState(false);
  const [showRejectionForm, setShowRejectionForm] = useState(false);

  const loadDetails = useCallback(async () => {
    if (!params?.id) return;
    try {
      setLoading(true);
      setError("");
      const [repositoryData, appData] = await Promise.all([
        RepositoryService.getRepository(params.id),
        RepositoryService.getRepositoryApp(params.id),
      ]);
      setRepository(repositoryData);
      setApp(appData);
    } catch (requestError) {
      console.error("Error al cargar el detalle del repositorio:", requestError);
      setError("No se pudo cargar el detalle del repositorio.");
    } finally {
      setLoading(false);
    }
  }, [params?.id]);

  useEffect(() => {
    loadDetails();
  }, [loadDetails]);

  useEffect(() => {
    // Sin esto las acciones de las alertas se ven con su nombre interno, pero la página sirve igual.
    ActionService.get_all().then(setActions).catch((requestError) => console.error("Error al cargar las acciones:", requestError));
  }, []);

  const moderate = async (action: "approve" | "reject", rejectionMessage?: string) => {
    if (!repository) return;
    try {
      setActionLoading(true);
      const updatedRepository = action === "approve"
        ? await RepositoryService.approveRepository(repository.id.toString())
        : await RepositoryService.rejectRepository(repository.id.toString(), rejectionMessage ?? "");
      setRepository(updatedRepository);
      if (action === "reject") {
        setShowRejectionForm(false);
      }
    } catch (requestError) {
      console.error(`Error al ${action === "approve" ? "aprobar" : "rechazar"} el repositorio:`, requestError);
      if (action === "approve") {
        showAlert(requestError instanceof Error ? requestError.message : "Intentalo de nuevo.", "error", "No se pudo aprobar la publicación");
        return;
      }
      throw requestError;
    } finally {
      setActionLoading(false);
    }
  };

  if (loading) return <NavBar><LoadingState label="Cargando la publicación…" shape="detail" /></NavBar>;
  if (error || !repository || !app) {
    return (
      <NavBar>
        <main className={styles.detailPage}>
          <ErrorState title={error || "Detalle no disponible."} onRetry={loadDetails}>
            <Button variant="secondary" size="sm" onClick={() => router.push("/store")}>Volver al repositorio</Button>
          </ErrorState>
        </main>
      </NavBar>
    );
  }

  return (
    <NavBar>
      <main className={`${styles.detailPage} enter`}>
        <Button variant="ghost" size="sm" className="mb-6" onClick={() => router.push("/store")}>
          <ArrowLeft size={17} /> Volver al repositorio
        </Button>

        <header className={styles.detailHeader}>
          <div>
            <p className={styles.detailEyebrow}>{app.is_template ? "Plantilla" : "Aplicación"}</p>
            <h1>{app.name}</h1>
            <p>{repository.description || "Sin descripción"}</p>
          </div>
          <PublicationBadge state={repository.state} />
        </header>

        {repository.state === "pending" && (
          <RequirePermission object="REPOSITORYMODERATOR" action="GET">
            <div className={styles.moderationPanel}>
              <strong>Esta propuesta está pendiente de revisión.</strong>
              <div className={styles.moderationActions}>
                <Button variant="dangerSubtle" disabled={actionLoading} onClick={() => setShowRejectionForm(true)}><X size={16} /> Rechazar</Button>
                <Button disabled={actionLoading} onClick={() => moderate("approve")}><Check size={16} /> Aprobar</Button>
              </div>
            </div>
          </RequirePermission>
        )}

        <section className={styles.detailGrid}>
          <article className={styles.detailSection}>
            <h2>Aplicación</h2>
            <dl className={styles.infoList}>
              <div><dt>ID</dt><dd>{app.id}</dd></div>
              <div>
                <dt>Usuario</dt>
                <dd>
                  <Link href={`/profile/${app.user_id}`} className="text-blue-600 hover:text-blue-700 underline">
                    #{app.user_id}
                  </Link>
                </dd>
              </div>
              <div><dt>Plantilla</dt><dd>{app.is_template ? "Sí" : "No"}</dd></div>
              <div><dt>Subida</dt><dd>{app.is_uploaded ? "Sí" : "No"}</dd></div>
              <div><dt>Creada</dt><dd>{formatDateTime(app.created_at)}</dd></div>
              <div><dt>Actualizada</dt><dd>{formatDateTime(app.updated_at)}</dd></div>
            </dl>
          </article>

          <article className={styles.detailSection}>
            <h2>Escalado</h2>
            <dl className={styles.infoList}>
              <div><dt>Mínimo</dt><dd>{app.min_scale ?? "No configurado"}</dd></div>
              <div><dt>Actual</dt><dd>{app.current_scale ?? "No configurado"}</dd></div>
              <div><dt>Máximo</dt><dd>{app.max_scale ?? "No configurado"}</dd></div>
              <div><dt>Parada forzada</dt><dd>{app.force_stop ? "Sí" : "No"}</dd></div>
            </dl>
          </article>
        </section>

        <section className={styles.detailSection}>
          <h2>Servicios ({app.services?.length ?? 0})</h2>
          <div className={styles.serviceDetailList}>
            {app.services?.length ? app.services.map((service, index) => (
              <ServiceCard key={`${service.name}-${index}`} service={service} index={index} />
            )) : <p>No hay servicios configurados.</p>}
          </div>
        </section>

        <section className={styles.detailSection}>
          <h2>Redes</h2>
          <NetworkList networks={app.services?.flatMap((service) => service.networks ?? []) ?? []} services={app.services ?? []} />
        </section>

        <section className={styles.detailSection}>
          <h2>Entorno</h2>
          <EnvironmentVariables variables={app.environment} />
          <p>Los valores están ocultos porque pueden contener contraseñas.</p>
        </section>

        {app.alerts?.length ? <section className={styles.detailSection}><h2>Alertas ({app.alerts.length})</h2><div className={styles.alertDetailList}>{app.alerts.map((alert) => <AlertCard key={alert.id} alert={alert} actions={actions} />)}</div></section> : null}

        {showRejectionForm && repository.state === "pending" && (
          <RepositoryRejectionForm
            repositoryName={repository.name}
            onSubmit={(message) => moderate("reject", message)}
            onCancel={() => setShowRejectionForm(false)}
            isLoading={actionLoading}
          />
        )}
        <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />
      </main>
    </NavBar>
  );
}