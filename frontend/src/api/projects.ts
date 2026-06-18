import { apiClient } from '@/api/client'
import type {
  Paginated,
  Project,
  ProjectStatus,
  ProjectSummary,
} from '@/types/project'

export interface ProjectFilters {
  /** 'all' means no status filter. */
  status: ProjectStatus | 'all'
  search: string
}

/**
 * One page of projects, filtered server-side. Status and search are applied by
 * the backend so the result is correct across the whole dataset, not just the
 * rows already loaded on the client.
 */
export async function fetchProjectsPage(
  filters: ProjectFilters,
  page: number,
): Promise<Paginated<Project>> {
  const params: Record<string, string | number> = { page }
  if (filters.status !== 'all') params.status = filters.status
  const search = filters.search.trim()
  if (search) params.search = search

  const { data } = await apiClient.get<Paginated<Project>>('/projects/', { params })
  return data
}

export async function fetchProject(id: number): Promise<Project> {
  const { data } = await apiClient.get<Project>(`/projects/${id}/`)
  return data
}

export async function fetchProjectSummary(id: number): Promise<ProjectSummary> {
  const { data } = await apiClient.get<ProjectSummary>(`/projects/${id}/summary/`)
  return data
}
