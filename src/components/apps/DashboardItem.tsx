'use client'

import { useRouter } from 'next/navigation'
import { useState } from 'react'
import type { AppDto } from '@/lib/dto/AppDto'
import { useAlert, AlertSnackbar } from '@/components/ui/AlertSnackbar'
import {
  Play,
  Pause,
  RefreshCcw,
  Trash,
  Layers2,
  UploadCloud,
  LayoutTemplate,
  FlaskConical,
  AppWindow,
  PlugZap,
} from 'lucide-react'
import { AppService } from '@/lib/api/appService'
import { RepositoryService } from '@/lib/api/repositoryService'
import DeleteModal from '@/components/ui/DeleteModal'
import RepositoryForm, {RepositoryFormData} from '@/components/store/RepositoryForm'
import Loader from '@/components/ui/Loader'
import Button from "@/components/ui/Button";
import style from './DashboardItem.module.css'
import Badge, { ActiveBadge, PublicationBadge } from "@/components/ui/Badge";
import { formatDate } from "@/lib/dates";

interface DashboardItemProps {
  app: AppDto
  onUpdate: () => void | Promise<void>
  onDelete: (appId: AppDto['id']) => void
}

export default function DashboardItem({ app, onUpdate, onDelete }: DashboardItemProps) {
  const router = useRouter();
  const [active, setActive] = useState(app.status !== 'Stopped');
  const [isolated, setIsolated] = useState(app.status === 'Isolated');
  const [loading, setLoading] = useState(false);
  const [deleteModal, setDeleteModal] = useState(false);
  const [uploadModal, setUploadModal] = useState(false);
  const isTemplate = app.is_template ?? false;
  const repositoryPending = app.repository_state === 'pending';
  const uploadLabel = repositoryPending
    ? "Solicitud pendiente de aprobación"
    : app.is_uploaded ? "Actualizar datos en repositorio" : "Subir al repositorio";
  const operationFeedback = app.operation_feedback ?? [];

  const { alertState, showAlert, handleCloseAlert } = useAlert();
  
  const stopClick = (e: React.MouseEvent<HTMLButtonElement>) => e.stopPropagation()

  const runAction = async (
    e: React.MouseEvent<HTMLButtonElement>,
    action: (id: string) => Promise<unknown>,
    isActive: boolean,
    message: string,
    title: string
  ) => {
    stopClick(e)
    setLoading(true)
    try {
      await action(String(app.id))
      setActive(isActive)
      setIsolated(false)
      onUpdate()
      showAlert(message, "success", title);
    } catch (error) {
      showAlert(
        error instanceof Error ? error.message : "Ocurrió un error al procesar la acción.",
        "error",
        "No se pudo completar la acción"
      );
    } finally {
      setLoading(false)
    }
  }

  const handleStart = (e: React.MouseEvent<HTMLButtonElement>) =>
    runAction(
      e, AppService.start, true,
      isolated ? "La aplicación volvió a la red." : "La aplicación se inició.",
      isolated ? "Aplicación reconectada" : "Aplicación iniciada"
    );

  const handleStop = (e: React.MouseEvent<HTMLButtonElement>) =>
    runAction(e, AppService.stop, false, "La aplicación se detuvo.", "Aplicación detenida");

  const handleRestart = (e: React.MouseEvent<HTMLButtonElement>) =>
    runAction(e, AppService.restart, true, "La aplicación se reinició.", "Aplicación reiniciada");

  const handleScale = (e: React.MouseEvent<HTMLButtonElement>) =>
    runAction(e, AppService.scale, active, "La aplicación se escaló.", "Aplicación escalada");

  const handleDelete = (e: React.MouseEvent<HTMLButtonElement>) => {
    stopClick(e)
    setDeleteModal(true);
  }

  const handleUploadClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    stopClick(e)
    setUploadModal(true);
  }

  const handleLaboratoryClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    stopClick(e)
    router.push(`/laboratory?appId=${app.id}`)
  }

  const handleUploadSubmit = async (formData: RepositoryFormData) => {
    setLoading(true);
    setUploadModal(false);
    const repositoryData = {
      name: formData.name,
      description: formData.description,
      services: app.services?.map(s => s.image).join(", ") || "",
      app_id: app.id,
      user_id: app.user_id,
      is_template: app.is_template ?? false,
      is_uploaded: app.is_uploaded
    };

    try {
      if (!app.is_uploaded) {
        await RepositoryService.createRepository(repositoryData);
        showAlert(
          "Se creó una solicitud para subir tu aplicación al repositorio. El equipo de Crane revisará tu solicitud.",
          "success",
          "Aplicación subida al repositorio"
        );
      } else {
        await RepositoryService.updateRepository(repositoryData);
        showAlert(
          "Los datos de tu aplicación en el repositorio se actualizaron correctamente.",
          "success",
          "Repositorio actualizado"
        );
      }
      
      onUpdate();
    } catch (error) {
      showAlert(
        error instanceof Error ? error.message : "Ocurrió un error al intentar procesar la solicitud.",
        "error",
        "No se pudo procesar la solicitud"
      );
    } finally {
      setLoading(false);
    }
  }

  const handleConfirmDelete = async (e: React.MouseEvent<HTMLButtonElement>) => {
    stopClick(e);
    setDeleteModal(false);
    setLoading(true);

    try {
      await AppService.delete(String(app.id));
      onDelete(app.id);
    } catch (error) {
      showAlert(
        error instanceof Error ? error.message : "Ocurrió un error al borrar la aplicación.",
        "error",
        "No se pudo borrar la aplicación"
      );
    } finally {
      setLoading(false);
    }
  };

  return (
    <div data-transition={`app-${app.id}`}
      onClick={() => router.push(`/home/${app.id}/?status=${app.status}`)}
      className={`${style.card} ${isTemplate ? style.templateCard : ''} ${
        deleteModal || uploadModal ? style.modalOpen : ''
      }`}
    >
      <div className={style.cardHeader}>
        <div className={style.projectIdentity}>
          <span className={`${style.projectIcon} ${isTemplate ? style.templateIcon : style.applicationIcon}`}>
            {isTemplate ? <LayoutTemplate size={21} /> : <AppWindow size={21} />}
          </span>
          <div className={style.projectHeading}>
            <h2 className={style.title}>{app.name}</h2>
            <Badge tone={isTemplate ? "accent" : "info"} className="mt-1.5">{isTemplate ? 'Plantilla' : 'Aplicación'}</Badge>
          </div>
        </div>

        <ActiveBadge active={active} isolated={isolated} />
      </div>

      <dl className={style.metadata}>
        <div className={style.metadataItem}>
          <dt>Escala actual</dt>
          <dd>{app.current_scale}</dd>
        </div>
        <div className={style.metadataItem}>
          <dt>Creado</dt>
          <dd>{formatDate(app.created_at)}</dd>
        </div>
        <div className={style.metadataItem}>
          <dt>Actualización del repositorio</dt>
          <dd>{formatDate(app.repository_updated_at)}</dd>
        </div>
        <div className={style.metadataItem}>
          <dt>Estado del repositorio</dt>
          <dd><PublicationBadge state={app.repository_state} /></dd>
        </div>
      </dl>

      <div className={style.startupStatusList}>
        {operationFeedback.map((feedback, index) => {
          if (!feedback.message) return null;
          const status = feedback.status.toLowerCase();
          const isSuccess = status === 'success';
          const isRejected = status === 'rejected';
          if (isTemplate && !isRejected) return null;
          const label = isRejected
            ? 'Repositorio rechazado'
            : `Compilación ${isSuccess ? 'exitosa' : 'con errores'}`;
          return (
            <Badge key={`${status}-${feedback.checked_at ?? index}`} tone={isSuccess ? "success" : "danger"} title={feedback.message} dot>
              {label}
            </Badge>
          );
        })}
      </div>

      <div className={style.actions}>
        {!isTemplate && isolated && (
          <Button variant="secondary" iconOnly onClick={handleStart} title="Reconectar" aria-label="Reconectar">
            <PlugZap size={20} />
          </Button>
        )}

        {!isTemplate && !isolated && (
          active ? (
            <>
              <Button
                variant="secondary" iconOnly
                onClick={handleStop}
                title="Detener"
                aria-label="Detener"
              >
                <Pause size={20} />
              </Button>

              <Button
                variant="secondary" iconOnly
                onClick={handleRestart}
                title="Reiniciar"
                aria-label="Reiniciar"
              >
                <RefreshCcw size={20} />
              </Button>

              <Button
                variant="secondary" iconOnly
                onClick={handleScale}
                title="Escalar"
                aria-label="Escalar"
              >
                <Layers2 size={20} />
              </Button>
            </>
          ) : (
            <Button
              variant="secondary" iconOnly
              onClick={handleStart}
              title="Iniciar"
              aria-label="Iniciar"
            >
              <Play size={20} />
            </Button>
          )
        )}

        <Button
          variant="secondary" iconOnly
          onClick={handleLaboratoryClick}
          title="Abrir en el laboratorio"
          aria-label="Abrir en el laboratorio"
        >
          <FlaskConical size={20} />
        </Button>

        <Button
          variant="secondary" iconOnly
          onClick={handleUploadClick}
          disabled={repositoryPending || loading}
          title={uploadLabel}
          aria-label={uploadLabel}
        >
          <UploadCloud size={20} />
        </Button>

        <Button
          variant="dangerSubtle" iconOnly className="ml-auto"
          onClick={handleDelete}
          title="Borrar"
          aria-label="Borrar"
        >
          <Trash size={20} />
        </Button>
      </div>
      
      {loading && (
        <>
          <div className={style.customLoader}>
            <Loader loading={loading} width={20} />
          </div>
          <div className={style.loadingOverlay} /> 
        </>
      )}
 
      {deleteModal && (
        <DeleteModal
          itemName={app.name}
          itemType="aplicación"
          deleteFunction={handleConfirmDelete}
          setActive={setDeleteModal}
        />
      )}

      {uploadModal && (
        <RepositoryForm
          initialData={{
            name: app.name,
            description: app.is_uploaded ? "" : `Repositorio para la aplicación ${app.name}`
          }}
          isEdit={app.is_uploaded}
          onSubmit={handleUploadSubmit}
          onCancel={() => setUploadModal(false)}
          isLoading={loading}
        />
      )}

      <AlertSnackbar
        alertState={alertState}
        handleCloseAlert={handleCloseAlert}
        global
      />
    </div>
  )
}