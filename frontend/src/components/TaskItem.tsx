import type { Task, TaskPriority } from '@/types/project'

interface TaskItemProps {
  task: Task
  onToggle: (task: Task) => void
  disabled?: boolean
}

const PRIORITY_STYLES: Record<TaskPriority, string> = {
  low: 'text-slate-500',
  medium: 'text-blue-600',
  high: 'text-amber-600',
  urgent: 'text-red-600',
}

export default function TaskItem({ task, onToggle, disabled }: TaskItemProps) {
  return (
    <li className="flex items-center gap-3 px-4 py-3">
      <input
        type="checkbox"
        checked={task.is_complete}
        disabled={disabled}
        onChange={() => onToggle(task)}
        aria-label={`Mark "${task.title}" as ${task.is_complete ? 'incomplete' : 'complete'}`}
        className="size-4 shrink-0 cursor-pointer rounded border-slate-300 text-indigo-600 focus:ring-indigo-500 disabled:cursor-not-allowed"
      />
      <div className="min-w-0 flex-1">
        <p
          className={`truncate text-sm ${
            task.is_complete ? 'text-slate-400 line-through' : 'text-slate-800'
          }`}
        >
          {task.title}
        </p>
        {task.assignee && (
          <p className="truncate text-xs text-slate-400">{task.assignee}</p>
        )}
      </div>
      <span className={`text-xs font-medium capitalize ${PRIORITY_STYLES[task.priority]}`}>
        {task.priority}
      </span>
    </li>
  )
}
