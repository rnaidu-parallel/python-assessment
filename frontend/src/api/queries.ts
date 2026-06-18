import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from '@tanstack/react-query'
import {
  fetchProject,
  fetchProjectSummary,
  fetchProjectsPage,
  type ProjectFilters,
} from '@/api/projects'
import { fetchTasksByProject, updateTask } from '@/api/tasks'
import type { ProjectSummary, Task } from '@/types/project'

export const queryKeys = {
  /** Prefix shared by every project-list variant — invalidate this to refresh all. */
  projectsListRoot: ['projects', 'list'] as const,
  projectsList: (filters: ProjectFilters) => ['projects', 'list', filters] as const,
  project: (id: number) => ['projects', 'detail', id] as const,
  projectSummary: (id: number) => ['projects', 'detail', id, 'summary'] as const,
  projectTasks: (id: number) => ['projects', 'detail', id, 'tasks'] as const,
}

export function useProjects(filters: ProjectFilters) {
  return useInfiniteQuery({
    queryKey: queryKeys.projectsList(filters),
    queryFn: ({ pageParam }) => fetchProjectsPage(filters, pageParam),
    initialPageParam: 1,
    getNextPageParam: (lastPage, _all, lastPageParam) =>
      lastPage.next ? lastPageParam + 1 : undefined,
    // Keep the previous results visible while a new filter/search loads, so the
    // grid doesn't flash to empty on every keystroke or filter change.
    placeholderData: keepPreviousData,
  })
}

export function useProject(id: number) {
  return useQuery({
    queryKey: queryKeys.project(id),
    queryFn: () => fetchProject(id),
    enabled: Number.isFinite(id),
  })
}

export function useProjectSummary(id: number) {
  return useQuery({
    queryKey: queryKeys.projectSummary(id),
    queryFn: () => fetchProjectSummary(id),
    enabled: Number.isFinite(id),
  })
}

export function useProjectTasks(id: number) {
  return useQuery({
    queryKey: queryKeys.projectTasks(id),
    queryFn: () => fetchTasksByProject(id),
    enabled: Number.isFinite(id),
  })
}

interface ToggleContext {
  previousTasks?: Task[]
  previousSummary?: ProjectSummary
}

/**
 * Toggle a task's `is_complete` with an optimistic update.
 *
 * On mutate we immediately flip the task in the cached task list AND adjust the
 * project summary's `completed_tasks`, so the UI (checkbox + progress bar)
 * reacts instantly. If the request fails we roll both caches back; either way
 * we refetch on settle and refresh the dashboard list (whose per-card progress
 * is derived from `completed_task_count`).
 */
export function useToggleTaskComplete(projectId: number) {
  const queryClient = useQueryClient()
  const tasksKey = queryKeys.projectTasks(projectId)
  const summaryKey = queryKeys.projectSummary(projectId)

  return useMutation<Task, Error, Task, ToggleContext>({
    mutationFn: (task) => updateTask(task.id, { is_complete: !task.is_complete }),

    onMutate: async (task) => {
      // Cancel in-flight refetches so they don't clobber our optimistic write.
      await Promise.all([
        queryClient.cancelQueries({ queryKey: tasksKey }),
        queryClient.cancelQueries({ queryKey: summaryKey }),
      ])

      const previousTasks = queryClient.getQueryData<Task[]>(tasksKey)
      const previousSummary = queryClient.getQueryData<ProjectSummary>(summaryKey)
      const nextComplete = !task.is_complete

      queryClient.setQueryData<Task[]>(tasksKey, (old) =>
        old?.map((t) =>
          t.id === task.id ? { ...t, is_complete: nextComplete } : t,
        ),
      )

      queryClient.setQueryData<ProjectSummary>(summaryKey, (old) =>
        old
          ? {
              ...old,
              completed_tasks: old.completed_tasks + (nextComplete ? 1 : -1),
            }
          : old,
      )

      return { previousTasks, previousSummary }
    },

    onError: (_err, _task, context) => {
      if (context?.previousTasks) {
        queryClient.setQueryData(tasksKey, context.previousTasks)
      }
      if (context?.previousSummary) {
        queryClient.setQueryData(summaryKey, context.previousSummary)
      }
    },

    onSettled: () => {
      queryClient.invalidateQueries({ queryKey: tasksKey })
      queryClient.invalidateQueries({ queryKey: summaryKey })
      // Keep the dashboard's per-card progress in sync with the toggle.
      queryClient.invalidateQueries({ queryKey: queryKeys.projectsListRoot })
    },
  })
}
