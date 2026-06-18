import { useState } from 'react'
import { useProjects } from '@/api/queries'
import type { ProjectFilters } from '@/api/projects'
import { useDebouncedValue } from '@/hooks/useDebouncedValue'
import ProjectCard from '@/components/ProjectCard'
import { ProjectCardSkeleton } from '@/components/Skeleton'
import { EmptyState, ErrorState } from '@/components/StateViews'
import { STATUS_LABELS } from '@/lib/status'
import type { ProjectStatus } from '@/types/project'

type StatusFilter = ProjectFilters['status']

const FILTERS: { value: StatusFilter; label: string }[] = [
  { value: 'all', label: 'All' },
  ...(Object.keys(STATUS_LABELS) as ProjectStatus[]).map((s) => ({
    value: s,
    label: STATUS_LABELS[s],
  })),
]

export default function Dashboard() {
  const [status, setStatus] = useState<StatusFilter>('all')
  const [searchInput, setSearchInput] = useState('')
  const search = useDebouncedValue(searchInput, 300)

  const {
    data,
    isLoading,
    isError,
    error,
    refetch,
    fetchNextPage,
    hasNextPage,
    isFetchingNextPage,
    isPlaceholderData,
  } = useProjects({ status, search })

  const projects = data?.pages.flatMap((p) => p.results) ?? []
  const total = data?.pages[0]?.count ?? 0
  const isFiltered = status !== 'all' || search.trim() !== ''

  return (
    <div>
      <header className="mb-6">
        <h1 className="text-2xl font-bold tracking-tight">Projects</h1>
        <p className="mt-1 text-sm text-slate-500">
          {total > 0
            ? `Showing ${projects.length} of ${total} project${total === 1 ? '' : 's'}.`
            : 'Overview of all TaskFlow projects.'}
        </p>
      </header>

      <div className="mb-6 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="inline-flex flex-wrap gap-1 rounded-lg border border-slate-200 bg-white p-1">
          {FILTERS.map((f) => (
            <button
              key={f.value}
              type="button"
              aria-pressed={status === f.value}
              onClick={() => setStatus(f.value)}
              className={[
                'rounded-md px-3 py-1.5 text-sm font-medium transition',
                status === f.value
                  ? 'bg-indigo-600 text-white'
                  : 'text-slate-600 hover:text-slate-900',
              ].join(' ')}
            >
              {f.label}
            </button>
          ))}
        </div>

        <input
          type="search"
          value={searchInput}
          onChange={(e) => setSearchInput(e.target.value)}
          placeholder="Search projects…"
          aria-label="Search projects by name"
          className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm shadow-sm placeholder:text-slate-400 focus:border-indigo-400 focus:outline-none focus:ring-2 focus:ring-indigo-100 lg:w-64"
        />
      </div>

      {isLoading && (
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {Array.from({ length: 6 }).map((_, i) => (
            <ProjectCardSkeleton key={i} />
          ))}
        </div>
      )}

      {isError && (
        <ErrorState message={(error as Error).message} onRetry={() => refetch()} />
      )}

      {!isLoading && !isError && projects.length === 0 && (
        <EmptyState
          message={isFiltered ? 'No projects match your filters.' : 'No projects yet.'}
        />
      )}

      {!isLoading && !isError && projects.length > 0 && (
        <>
          <div
            className={[
              'grid grid-cols-1 gap-4 transition-opacity sm:grid-cols-2 lg:grid-cols-3',
              isPlaceholderData ? 'opacity-60' : 'opacity-100',
            ].join(' ')}
            aria-busy={isPlaceholderData}
          >
            {projects.map((project) => (
              <ProjectCard key={project.id} project={project} />
            ))}
          </div>

          {hasNextPage && (
            <div className="mt-6 flex justify-center">
              <button
                type="button"
                onClick={() => fetchNextPage()}
                disabled={isFetchingNextPage}
                className="rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 shadow-sm transition hover:border-indigo-300 hover:text-indigo-600 disabled:opacity-60"
              >
                {isFetchingNextPage ? 'Loading…' : 'Load more'}
              </button>
            </div>
          )}
        </>
      )}
    </div>
  )
}
