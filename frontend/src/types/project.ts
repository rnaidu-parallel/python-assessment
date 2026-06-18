export type ProjectStatus =
  | 'planning'
  | 'active'
  | 'on_hold'
  | 'completed'
  | 'archived'

export type TaskPriority = 'low' | 'medium' | 'high' | 'urgent'

/** Matches the DRF `ProjectSerializer` output. */
export interface Project {
  id: number
  name: string
  description: string
  status: ProjectStatus
  task_count: number
  completed_task_count: number
  created_at: string
  updated_at: string
}

/** Matches `GET /api/projects/{id}/summary/`. */
export interface ProjectSummary {
  id: number
  name: string
  total_tasks: number
  completed_tasks: number
}

/** Matches the DRF `TaskSerializer` output. */
export interface Task {
  id: number
  title: string
  project: number
  project_name: string
  assignee: string
  priority: TaskPriority
  due_date: string | null
  is_complete: boolean
  created_at: string
  updated_at: string
}

/** DRF `PageNumberPagination` envelope. */
export interface Paginated<T> {
  count: number
  next: string | null
  previous: string | null
  results: T[]
}
