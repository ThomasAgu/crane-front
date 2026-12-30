"use client";
import { useEffect, useState } from "react";
import NavBar from "@/components/layout/NavBar";
import { ErrorState, LoadingState } from "@/components/ui/ScreenState";
import { useAlert, AlertSnackbar } from "@/components/ui/AlertSnackbar";
import { Plus } from "lucide-react";
import { useGroups } from "@/hooks/useGroups";
import { useTasks } from "@/hooks/useTasks";
import { usePermissions } from "@/hooks/usePermissions";
import GroupGrid from "@/components/groups/GroupGrid";
import GroupForm from "@/components/groups/GroupForm";
import TaskForm from "@/components/groups/TaskForm";
import TaskGrid from "@/components/groups/TaskGrid";
import type { TaskCreateDto } from "@/lib/dto/TaskDto";
import type { GroupCreateDto } from "@/lib/dto/GroupDto";
import DeleteModal from "@/components/ui/DeleteModal";
import Button from "@/components/ui/Button";
import styles from "@/components/groups/groups.module.css";

export default function GroupsPage() {
  const [activeTab, setActiveTab] = useState<"groups" | "tasks">("groups");
  const [showCreateForm, setShowCreateForm] = useState(false);
  const [showCreateTaskForm, setShowCreateTask] = useState(false);
  const [deleteModal, setDeleteModal] = useState<{
    active: boolean;
    groupId?: number;
    taskId?: number;
    type?: "group" | "task";
  }>({ active: false });
  const [formLoading, setFormLoading] = useState(false);
  const [taskLoading, setTaskLoading] = useState(false);
  
  const {
    groups,
    loadError,
    loading,
    fetchGroups,
    createGroup,
    deleteGroup,
  } = useGroups();
  const { createTask, deleteTask, fetchTasks, tasks, tasksError, tasksLoading } = useTasks();

  const { hasPermission } = usePermissions();
  const canCreateGroups = hasPermission("GROUPS", "POST");
  const canCreateTasks = hasPermission("TASKS", "POST");

  const { alertState, showAlert, handleCloseAlert } = useAlert();

  useEffect(() => {
    void fetchGroups();
    void fetchTasks();
  }, [fetchGroups, fetchTasks]);

  const handleCreateGroup = async (formData: GroupCreateDto) => {
    setFormLoading(true);
    try {
      await createGroup(formData);
      setShowCreateForm(false);
      showAlert(
        "El grupo se creó correctamente.",
        "success",
        "Grupo creado"
      );
    } catch {
      showAlert(
        "Error al crear el grupo",
        "error",
        "Error"
      );
    } finally {
      setFormLoading(false);
    }
  };

  const handleCreateTask = async(formData: TaskCreateDto) => {
    setTaskLoading(true);
    try {
      await createTask(formData);
      setShowCreateTask(false);
      showAlert(
        "La tarea se creó correctamente",
        "success",
        "Tarea creada"
      )
    } catch {
      showAlert(
        "Error al crear la tarea",
        "error",
        "Error"
      )
    } finally {
      setTaskLoading(false);
    }
  };

  const handleDeleteGroup = (id: number) => {
    setDeleteModal({
      active: true,
      groupId: id,
      type: "group",
    });
  };

  const handleDeleteTask = (id: number) => {
    setDeleteModal({
      active: true,
      taskId: id,
      type: "task",
    });
  };

  const confirmDelete = async () => {
    try {
      if (deleteModal.type === "group" && deleteModal.groupId) {
        await deleteGroup(String(deleteModal.groupId));
        showAlert(
          "El grupo se eliminó.",
          "success",
          "Grupo eliminado"
        );
      } else if (deleteModal.type === "task" && deleteModal.taskId) {
        await deleteTask(String(deleteModal.taskId));
        showAlert(
          "La tarea se eliminó.",
          "success",
          "Tarea eliminada"
        );
      }
    } catch (err) {
      showAlert(
        "Error al eliminar",
        "error",
        "Error"
      );
      console.error("Error deleting:", err);
    } finally {
      setDeleteModal({ active: false });
    }
  };

  const getDeleteItemName = () => {
    if (deleteModal.type === "group") {
      const group = groups.find(g => g.id === deleteModal.groupId);
      return group?.name || "Grupo";
    }
    const task = tasks.find(t => t.id === deleteModal.taskId);
    return task?.name || "Tarea";
  };

  return (
    <NavBar>
      <div className={styles.mainContent}>
        <div className={styles.headerActions}>
          <header className={styles.pageHeader}>
            <p className={styles.pageEyebrow}>CRANE · COLABORACIÓN</p>
            <h1 className={styles.pageTitle}>
              {activeTab === "groups" ? "Grupos" : "Tareas"}
            </h1>
            <p className={styles.pageDescription}>
              {activeTab === "groups"
                ? "Organizá personas y administrá el acceso a tus aplicaciones."
                : "Coordiná el trabajo y seguí las tareas de tus grupos."}
            </p>
          </header>
          {(activeTab === "groups" ? canCreateGroups : canCreateTasks) && (
            <Button
              onClick={activeTab === "groups" ? () => setShowCreateForm(true) : () => setShowCreateTask(true)}
            >
              <Plus size={20} />
              {activeTab === "groups" ? "Crear grupo" : "Crear tarea"}
            </Button>
          )}
        </div>

      <div className={styles.tabsContainer}>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === "groups" ? styles.active : ""}`}
          aria-pressed={activeTab === "groups"}
          onClick={() => setActiveTab("groups")}
        >
          Grupos {!loading && !loadError && <span className={styles.tabCount}>{groups.length}</span>}
        </button>
        <button
          type="button"
          className={`${styles.tab} ${activeTab === "tasks" ? styles.active : ""}`}
          aria-pressed={activeTab === "tasks"}
          onClick={() => setActiveTab("tasks")}
        >
          Tareas {!tasksLoading && !tasksError && <span className={styles.tabCount}>{tasks.length}</span>}
        </button>
      </div>

      <div key={activeTab} className={`${styles.tabContent} enter`}>
        {activeTab === "groups" && (
          loading ? <LoadingState label="Cargando los grupos…" shape="cards" />
            : loadError ? <ErrorState title="No se pudieron cargar los grupos." detail={loadError} onRetry={fetchGroups} />
              : <GroupGrid groups={groups} canCreate={canCreateGroups} onDelete={handleDeleteGroup} />
        )}
        {activeTab === "tasks" && (
          tasksLoading ? <LoadingState label="Cargando las tareas…" shape="cards" />
            : tasksError ? <ErrorState title="No se pudieron cargar las tareas." detail={tasksError} onRetry={fetchTasks} />
              : <TaskGrid tasks={tasks} canCreate={canCreateTasks} onDelete={handleDeleteTask} />
        )}
      </div>

      {showCreateForm && (
        <GroupForm
          onSubmit={handleCreateGroup}
          onCancel={() => setShowCreateForm(false)}
          isLoading={formLoading}
        />
      )}

      {showCreateTaskForm && (
        <TaskForm
          onSubmit={handleCreateTask}
          onCancel={() => setShowCreateTask(false)}
          isLoading={taskLoading}
        />
      )}

      {deleteModal.active && (
        <DeleteModal
          itemName={getDeleteItemName()}
          itemType={deleteModal.type === "group" ? "Grupos" : "Tareas"}
          deleteFunction={confirmDelete}
          setActive={() => setDeleteModal({ active: false })}
        />
      )}

      <AlertSnackbar alertState={alertState} handleCloseAlert={handleCloseAlert} />
      </div>
    </NavBar>
  );
}
