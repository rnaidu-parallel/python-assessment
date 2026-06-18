import { Link, useParams } from 'react-router-dom'
import {
  useProject,
  useProjectSummary,
  useProjectTasks,
  useToggleTaskComplete,
} from '@/api/queries'
import StatusBadge from '@/components/StatusBadge'
import ProgressBar from '@/components/ProgressBar'
import TaskItem from '@/components/TaskItem'
import { Skeleton } from '@/components/Skeleton'
import { EmptyState, ErrorState } from '@/components/StateViews'
import NotFound from '@/pages/NotFound'
import type { Task } from '@/types/project'

export default function ProjectDetail() {
  const { id } = useParams()
  const projectId = Number(id)
  const isValidId = Number.isInteger(projectId) && projectId > 0

  const project = useProject(projectId)
  const summary = useProjectSummary(projectId)
  const tasks = useProjectTasks(projectId)
  const toggle = useToggleTaskComplete(projectId)

  const completed = summary.data?.completed_tasks ?? 0
  const total = summary.data?.total_tasks ?? 0
  const progress = total > 0 ? Math.round((completed / total) * 100) : 0

  // Guard a malformed URL like /projects/abc (hooks above stay unconditional).
  if (!isValidId) return <NotFound />

  return (
    <div>
      <Link to="/" className="text-sm font-medium text-indigo-600 hover:underline">
        ← Back to dashboard
      </Link>

      {project.isLoading && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <Skeleton className="h-7 w-1/2" />
          <Skeleton className="mt-3 h-4 w-3/4" />
          <Skeleton className="mt-6 h-2 w-full rounded-full" />
        </div>
      )}

      {project.isError && (
        <div className="mt-4">
          <ErrorState
            message={(project.error as Error).message}
            onRetry={() => project.refetch()}
          />
        </div>
      )}

      {project.data && (
        <div className="mt-4 rounded-xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h1 className="text-2xl font-bold tracking-tight">{project.data.name}</h1>
              <p className="mt-1 text-sm text-slate-500">
                {project.data.description || 'No description.'}
              </p>
            </div>
            <StatusBadge status={project.data.status} />
          </div>

          <div className="mt-6">
            <div className="mb-2 flex items-center justify-between text-sm text-slate-500">
              <span>
                {summary.data ? `${completed} of ${total} tasks complete` : 'Completion'}
              </span>
              <span className="font-medium text-slate-700">{progress}%</span>
            </div>
            <ProgressBar value={progress} />
          </div>
        </div>
      )}

      {/* Task list */}
      <section className="mt-8">
        <h2 className="mb-3 text-lg font-semibold tracking-tight">Tasks</h2>

        {tasks.isLoading && (
          <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {Array.from({ length: 4 }).map((_, i) => (
              <div key={i} className="flex items-center gap-3 px-4 py-3">
                <Skeleton className="size-4 rounded" />
                <Skeleton className="h-4 w-1/3" />
              </div>
            ))}
          </div>
        )}

        {tasks.isError && (
          <ErrorState
            message={(tasks.error as Error).message}
            onRetry={() => tasks.refetch()}
          />
        )}

        {tasks.data && tasks.data.length === 0 && (
          <EmptyState message="This project has no tasks." />
        )}

        {tasks.data && tasks.data.length > 0 && (
          <ul className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white">
            {tasks.data.map((task: Task) => (
              <TaskItem
                key={task.id}
                task={task}
                onToggle={toggle.mutate}
                disabled={toggle.isPending && toggle.variables?.id === task.id}
              />
            ))}
          </ul>
        )}
      </section>
    </div>
  )
}
