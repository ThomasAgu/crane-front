'use client'
import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useGroups } from '@/hooks/useGroups';
import { useTasks } from '@/hooks/useTasks';
import { useUsers } from '@/hooks/useUsers';
import { useCanManageGroup } from '@/hooks/useCanManageGroup';
import { ArrowLeft, Users, CalendarDays } from 'lucide-react';
import GroupMemberManager from './GroupMemberManager';
import GroupTaskManager from './GroupTaskManager';
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import styles from './GroupDetail.module.css';
import { AlertSnackbar } from '@/components/ui/AlertSnackbar';
import Button from "@/components/ui/Button";
import { useAlert } from '@/components/ui/AlertSnackbar';
import { formatDate } from "@/lib/dates";

interface GroupDetailProps {
  groupId: string;
}

export default function GroupDetail({ groupId }: GroupDetailProps) {
  const router = useRouter();
  const canManageGroup = useCanManageGroup();
  const { alertState, showAlert, handleCloseAlert } = useAlert();

  const {
    addUserToGroup,
    fetchGroup,
    groupMembers,
    groupTasks,
    loading,
    selectedGroup: group,
    error,
    removeUserFromGroup,
  } = useGroups();
  const { fetchTasks, tasks: taskOptions } = useTasks();
  const { allUsers, fetchAllUsers } = useUsers();

  useEffect(() => {
    void fetchGroup(groupId);
    void fetchTasks();
    void fetchAllUsers();
  }, [fetchAllUsers, fetchGroup, fetchTasks, groupId]);

  const handleAddMember = async (userId: number, gId: number) => {
    try {
      await addUserToGroup(userId, gId);
       showAlert(
        "Se agregó al usuario al grupo",
        "info",
        "Usuario agregado"
      )
    } catch (err) {
      console.error('Error adding member:', err);
      throw err;
    }
  };

  const handleRemoveMember = async (userId: number, gId: number) => {
    try {
      await removeUserFromGroup(userId, gId);
      showAlert(
        "Se quitó al usuario del grupo",
        "error",
        "Usuario quitado"
      )
    } catch (err) {
      console.error('Error removing member:', err);
      throw err;
    }
  };

  const handleTaskAssigned = async () => {
    // Refresh group data to get updated tasks
    try {
      await fetchGroup(groupId);
      showAlert(
        "Se agregó la tarea al grupo",
        "info",
        "Tarea asignada"
      )
    } catch (err) {
      console.error('Error refreshing tasks:', err);
    }
  };

  const handleTaskUnassigned = async () => {
    try {
      await fetchGroup(groupId);
      showAlert(
        "Se quitó la tarea del grupo",
        "error",
        "Tarea quitada"
      )
    } catch (err) {
      console.error('Error refreshing tasks:', err);
    }
  };


  if (loading && String(group?.id) !== groupId) return <LoadingState label="Cargando el grupo…" shape="detail" />;

  if (!group) {
    return (
      <ErrorState title={error || 'Grupo no encontrado'} onRetry={() => fetchGroup(groupId)}>
        <Button variant="secondary" size="sm" onClick={() => router.back()}>Volver</Button>
      </ErrorState>
    );
  }

  const canManage = canManageGroup(group);

  return (
    <div className={`${styles.groupDetailContainer} enter`}>
      <div className={styles.detailHeader}>
        <Button
          variant="secondary" size="sm" className="mb-5"
          onClick={() => router.back()}
          aria-label="Volver a grupos"
        >
          <ArrowLeft size={18} />
          Grupos
        </Button>
        <div className={styles.groupIdentity}>
          <div className={styles.groupAvatar} aria-hidden="true">
            <Users size={24} />
          </div>
          <div>
            <p className={styles.detailEyebrow}>ESPACIO DE TRABAJO</p>
            <h1>{group.name}</h1>
            <p className={styles.detailSubtitle}>
              {canManage
                ? 'Administrá las personas y tareas que colaboran en este grupo.'
                : 'Consultá las personas y tareas de este grupo.'}
            </p>
          </div>
        </div>
      </div>

      <div className={styles.detailContent}>
        <section className={styles.infoSection}>
          <div className={styles.sectionHeading}>
            <div>
              <p className={styles.sectionEyebrow}>RESUMEN</p>
              <h2>Información del grupo</h2>
            </div>
            <span className={styles.summaryIcon}><Users size={18} /></span>
          </div>
          <p className={styles.groupDescription}>
            {group.description || 'Este grupo todavía no tiene una descripción.'}
          </p>
          <div className={styles.groupStats}>
            <div className={styles.groupStat}>
              <span className={styles.statIcon}><Users size={16} /></span>
              <div>
                <strong>{groupMembers.length}</strong>
                <span>{groupMembers.length === 1 ? 'miembro' : 'miembros'}</span>
              </div>
            </div>
            <div className={styles.groupStat}>
              <span className={styles.statIcon}><CalendarDays size={16} /></span>
              <div>
                <strong>{formatDate(group.created_at, 'Sin registrar')}</strong>
                <span>Fecha de creación</span>
              </div>
            </div>
          </div>
          <div className={styles.updatedAt}>
            Última actualización: <strong>{formatDate(group.updated_at, 'Sin registrar')}</strong>
          </div>
        </section>

        <GroupMemberManager
          canManage={canManage}
          groupId={group.id}
          groupMembers={groupMembers}
          allUsers={allUsers}
          onAddMember={handleAddMember}
          onRemoveMember={handleRemoveMember}
        />

        <GroupTaskManager
          canManage={canManage}
          groupId={group.id}
          options={taskOptions}
          groupTasks={groupTasks}
          onTaskAssigned={handleTaskAssigned}
          onTaskUnassigned={handleTaskUnassigned}
        />
      </div>
      <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />    
    </div>
  );
}
