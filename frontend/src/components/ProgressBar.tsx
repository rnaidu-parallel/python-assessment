interface ProgressBarProps {
  /** Completion percentage, 0–100. */
  value: number
}

export default function ProgressBar({ value }: ProgressBarProps) {
  const clamped = Math.max(0, Math.min(100, value))
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-100"
      role="progressbar"
      aria-valuenow={clamped}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className="h-full rounded-full bg-indigo-500 transition-[width] duration-500"
        style={{ width: `${clamped}%` }}
      />
    </div>
  )
}
