import { useCallback, useState } from 'react';
import { TaskService } from '@/lib/api/taskService';
import type { TaskCreateDto, TaskDto } from '@/lib/dto/TaskDto';
import { animateLayout } from "@/lib/animateLayout";

export function useTasks() {
  const [tasks, setTasks] = useState<TaskDto[]>([]);
  const [tasksLoading, setTasksLoading] = useState(false);
  const [tasksError, setTasksError] = useState<string | null>(null);

  const fetchTasks = useCallback(async () => {
    setTasksLoading(true);
    setTasksError(null);
    try {
      const data = await TaskService.getTasks();
      setTasks(data);
      return data;
    } catch (requestError) {
      console.error('Error loading tasks:', requestError);
      setTasksError(requestError instanceof Error ? requestError.message : 'Error desconocido.');
      return [];
    } finally {
      setTasksLoading(false);
    }
  }, []);

  const createTask = useCallback(async (data: TaskCreateDto) => {
    const newTask = await TaskService.createTask(data);
    setTasks((currentTasks) => [...currentTasks, newTask]);
    return newTask;
  }, []);

  const deleteTask = useCallback(async (id: string) => {
    await TaskService.deleteTask(id);
    const taskId = Number(id);
    await animateLayout(() => setTasks((currentTasks) => currentTasks.filter((task) => task.id !== taskId)));
  }, []);

  return { createTask, deleteTask, fetchTasks, tasks, tasksError, tasksLoading };
}
