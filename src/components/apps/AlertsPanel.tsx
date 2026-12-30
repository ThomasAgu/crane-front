'use client'

import { useEffect, useState } from 'react'
import { AlertDto } from '@/lib/dto/AlertDto'
import { ActionDto } from '@/lib/dto/ActionDto'
import AlertForm, { AlertFormData, AlertFormController } from './AlertForm'
import DeleteModal from '@/components/ui/DeleteModal'
import { useAlert, AlertSnackbar } from '@/components/ui/AlertSnackbar'
import styles from './AlertsPanel.module.css'
import { BellRing, Plus } from 'lucide-react'
import { EmptyState, ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { ActionService } from '@/lib/api/actionService'
import { AlertService } from '@/lib/api/alertService'
import Button from "@/components/ui/Button";
import AlertCard from './AlertCard'

interface AlertsPanelProps {
  appId: string
}

type FormMode = 'create' | 'edit' | null

export default function AlertsPanel({ appId }: AlertsPanelProps) {
  const [alerts, setAlerts] = useState<AlertDto[]>([])
  const [actions, setActions] = useState<ActionDto[]>([]);
  const { alertState, showAlert, handleCloseAlert } = useAlert();
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [loadError, setLoadError] = useState<string | null>(null)
  const [formMode, setFormMode] = useState<FormMode>(null)
  const [editingAlert, setEditingAlert] = useState<AlertDto | null>(null)
  const [deleteModal, setDeleteModal] = useState<{ active: boolean; alert: AlertDto | null }>({
    active: false,
    alert: null,
  })
  const [isSubmitting, setIsSubmitting] = useState(false)

  useEffect(() => {
    fetchAlerts()
    fetchActions()
  }, [appId])

  const fetchActions = async () => {
    try {
      const actions = await ActionService.get_all();
      setActions(actions)
    } catch(err) {
      console.log(err)
    }
  }

  const fetchAlerts = async () => {
    try {
      setLoading(true)
      setLoadError(null)
      const data = await AlertService.getAlertsForApp(appId);
      setAlerts(data)
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Error desconocido.')
      console.error('Error fetching alerts:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleCreateClick = () => {
    setEditingAlert(null)
    setFormMode('create')
  }

  const handleEditClick = (alert: AlertDto) => {
    setEditingAlert(alert)
    setFormMode('edit')
  }

  const handleFormCancel = () => {
    setError(null)
    setFormMode(null)
    setEditingAlert(null)
  }

  const handleFormSubmit = async (formData: AlertFormData) => {
    try {
      setIsSubmitting(true)
      setError(null)

      if (formMode === 'create') {
        await AlertService.create(appId, formData)
      } else if (formMode === 'edit' && editingAlert) {
        const payload = new AlertFormController(formData)
        await AlertService.update(appId, editingAlert.id, payload)
      }
      await fetchAlerts()
      const created = formMode === 'create'
      setFormMode(null)
      setEditingAlert(null)
      showAlert(
        created ? "La alerta se creó correctamente." : "La alerta se actualizó correctamente.",
        created ? "success" : "info",
        created ? "Creada" : "Actualizada"
      )
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar la alerta')
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteClick = (alert: AlertDto) => {
    setDeleteModal({ active: true, alert })
  }

  const handleConfirmDelete = async () => {
    if (!deleteModal.alert) return

    try {
      await AlertService.deleteAlert(appId, deleteModal.alert.id)
      setAlerts(alerts.filter((a) => a.id !== deleteModal.alert?.id))
      setDeleteModal({ active: false, alert: null })
      showAlert(
        "La alerta se eliminó correctamente.",
        "success",
        "Borrada"
      );
    } catch (err) {
      showAlert(err instanceof Error ? err.message : 'Intentalo de nuevo.', 'error', 'No se pudo eliminar la alerta')
      console.error('Error deleting alert:', err)
      setDeleteModal({ active: false, alert: null })
    }
  }

  return (
    <div className={styles.container}>
      <div className={styles.header}>
        <h2 className={styles.title}>Alertas</h2>
        <Button onClick={handleCreateClick} disabled={isSubmitting}>
          <Plus size={18} />
          Nueva alerta
        </Button>
      </div>

      {formMode && (
        <AlertForm
          initialData={editingAlert || undefined}
          onSubmit={handleFormSubmit}
          onCancel={handleFormCancel}
          isLoading={isSubmitting}
          isEditing={formMode === 'edit'}
          actions={actions}
          error={error}
        />
      )}

      {deleteModal.active && deleteModal.alert && (
        <DeleteModal
          itemName={deleteModal.alert.alert}
          itemType="alertas"
          deleteFunction={handleConfirmDelete}
          setActive={(active: boolean) => {
            if (!active) {
              setDeleteModal({ active: false, alert: null })
            }
          }}
        />
      )}

      <div className={styles.alertsContainer}>
        {loading && <LoadingState label="Cargando las alertas…" shape="list" />}

        {!loading && loadError && (
          <ErrorState title="No se pudieron cargar las alertas." detail={loadError} onRetry={fetchAlerts} />
        )}

        {!loading && !loadError && alerts.length === 0 && (
          <EmptyState icon={<BellRing size={24} />} title="No hay alertas" description="Creá tu primera alerta para monitorizar esta aplicación.">
            <Button size="sm" onClick={handleCreateClick}>
              <Plus size={16} />
              Crear alerta
            </Button>
          </EmptyState>
        )}

        {!loading && !loadError && alerts.length > 0 && (
          <div className={styles.alertsList}>
            {alerts.map((alert) => (
              <AlertCard key={alert.id} alert={alert} actions={actions} onEdit={handleEditClick} onDelete={handleDeleteClick} disabled={isSubmitting} />
            ))}
          </div>
        )}
      </div>

      <AlertSnackbar
            alertState={alertState}
            handleCloseAlert={handleCloseAlert}
        />
    </div>
  )
}
