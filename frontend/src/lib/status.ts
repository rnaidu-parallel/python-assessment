import type { ProjectStatus } from '@/types/project'

/** Tailwind classes for each project status badge. */
export const STATUS_STYLES: Record<ProjectStatus, string> = {
  planning: 'bg-blue-100 text-blue-700 ring-blue-600/20',
  active: 'bg-emerald-100 text-emerald-700 ring-emerald-600/20',
  on_hold: 'bg-amber-100 text-amber-700 ring-amber-600/20',
  completed: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  archived: 'bg-slate-100 text-slate-400 ring-slate-400/20',
}

/** Human-readable label for each project status. */
export const STATUS_LABELS: Record<ProjectStatus, string> = {
  planning: 'Planning',
  active: 'Active',
  on_hold: 'On Hold',
  completed: 'Completed',
  archived: 'Archived',
}
