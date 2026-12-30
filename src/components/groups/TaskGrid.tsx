'use client'

import { TaskDto } from '@/lib/dto/TaskDto';
import { ListTodo, Trash2 } from 'lucide-react';
import Button from "@/components/ui/Button";
import styles from './groups.module.css';

interface TaskGridProps {
  tasks: TaskDto[];
  onDelete?: (id: number) => void;
}

export default function TaskGrid({ tasks, onDelete }: TaskGridProps) {
  if (tasks.length === 0) {
    return (
      <div className={styles.emptyState}>
        <span className={styles.emptyStateIcon}><ListTodo size={24} /></span>
        <h2>Aún no hay tareas</h2>
        <p>Crea una tarea para planificar el trabajo de tus grupos.</p>
      </div>
    );
  }

  return (
    <div className={styles.groupGrid}>
      {tasks.map((task) => (
        <article key={task.id} className={styles.taskCard}>
          <div className={styles.taskCardHeader}>
            <span className={styles.taskCardIcon}><ListTodo size={19} /></span>
            <h3 className={styles.cardTitle}>{task.name}</h3>
          </div>
          <p className={styles.cardDescription}>{task.description || 'Sin descripción'}</p>
          {onDelete && (
            <Button
              variant="dangerSubtle" size="sm" iconOnly className="absolute right-4 top-4"
              onClick={(e) => {
                e.stopPropagation();
                onDelete(task.id);
              }}
              title="Eliminar tarea"
              aria-label={`Eliminar tarea ${task.name}`}
            >
              <Trash2 size={16} />
            </Button>
          )}
        </article>
      ))}
    </div>
  );
}
