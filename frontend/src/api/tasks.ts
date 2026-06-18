import { apiClient } from '@/api/client'
import type { Paginated, Task } from '@/types/project'

export async function fetchTasksByProject(projectId: number): Promise<Task[]> {
  const { data } = await apiClient.get<Paginated<Task>>('/tasks/', {
    params: { project: projectId },
  })
  return data.results
}

/** Partial update — used to toggle `is_complete`. */
export async function updateTask(
  id: number,
  patch: Partial<Pick<Task, 'is_complete' | 'title' | 'priority' | 'assignee'>>,
): Promise<Task> {
  const { data } = await apiClient.patch<Task>(`/tasks/${id}/`, patch)
  return data
}
