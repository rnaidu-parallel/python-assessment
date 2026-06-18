import { Link } from 'react-router-dom'
import type { Project } from '@/types/project'
import StatusBadge from '@/components/StatusBadge'
import ProgressBar from '@/components/ProgressBar'

export interface ProjectCardProps {
  project: Project
}

export default function ProjectCard({ project }: ProjectCardProps) {
  const { id, name, description, status, task_count, completed_task_count } = project
  const progress =
    task_count > 0 ? Math.round((completed_task_count / task_count) * 100) : 0

  return (
    <Link
      to={`/projects/${id}`}
      className="group flex flex-col rounded-xl border border-slate-200 bg-white p-5 shadow-sm transition hover:border-indigo-300 hover:shadow-md focus:outline-none focus-visible:ring-2 focus-visible:ring-indigo-500"
    >
      <div className="flex items-start justify-between gap-3">
        <h3 className="font-semibold text-slate-900 group-hover:text-indigo-600">{name}</h3>
        <StatusBadge status={status} />
      </div>

      <p className="mt-2 line-clamp-2 text-sm text-slate-500">
        {description || 'No description.'}
      </p>

      <div className="mt-4 flex items-center justify-between text-xs text-slate-500">
        <span>
          {completed_task_count}/{task_count} tasks
        </span>
        <span className="font-medium text-slate-700">{progress}%</span>
      </div>

      <div className="mt-2">
        <ProgressBar value={progress} />
      </div>
    </Link>
  )
}
