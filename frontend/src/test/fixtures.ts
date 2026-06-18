import type { Project, ProjectSummary, Task } from '@/types/project'

export function makeProject(overrides: Partial<Project> = {}): Project {
  return {
    id: 1,
    name: 'Carbon MRV Pipeline',
    description: 'Forest carbon verification.',
    status: 'active',
    task_count: 4,
    completed_task_count: 1,
    created_at: '2026-06-01T00:00:00Z',
    updated_at: '2026-06-10T00:00:00Z',
    ...overrides,
  }
}

/** A DRF page envelope wrapping the given results. */
export function makePage<T>(results: T[], extra: { count?: number; next?: string | null } = {}) {
  return {
    count: extra.count ?? results.length,
    next: extra.next ?? null,
    previous: null,
    results,
  }
}

export function makeSummary(overrides: Partial<ProjectSummary> = {}): ProjectSummary {
  return {
    id: 1,
    name: 'Carbon MRV Pipeline',
    total_tasks: 4,
    completed_tasks: 1,
    ...overrides,
  }
}

export function makeTask(overrides: Partial<Task> = {}): Task {
  return {
    id: 10,
    title: 'Define MRV schema',
    project: 1,
    project_name: 'Carbon MRV Pipeline',
    assignee: 'Rahul',
    priority: 'high',
    due_date: '2026-07-01',
    is_complete: false,
    created_at: '2026-06-01T00:00:00Z',
    updated_at: '2026-06-01T00:00:00Z',
    ...overrides,
  }
}
