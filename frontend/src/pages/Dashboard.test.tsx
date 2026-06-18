import { describe, expect, it, vi, beforeEach } from 'vitest'
import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { renderWithProviders } from '@/test/utils'
import { makeProject, makePage } from '@/test/fixtures'
import Dashboard from '@/pages/Dashboard'
import * as queries from '@/api/queries'

vi.mock('@/api/queries', () => ({
  useProjects: vi.fn(),
}))

const useProjects = vi.mocked(queries.useProjects)
type ProjectsResult = ReturnType<typeof queries.useProjects>

function mockProjects(partial: Partial<ProjectsResult>) {
  useProjects.mockReturnValue({
    data: undefined,
    isLoading: false,
    isError: false,
    error: null,
    refetch: vi.fn(),
    fetchNextPage: vi.fn(),
    hasNextPage: false,
    isFetchingNextPage: false,
    isPlaceholderData: false,
    ...partial,
  } as unknown as ProjectsResult)
}

/** The filters object passed to the most recent useProjects() call. */
function lastFilters() {
  return useProjects.mock.calls.at(-1)?.[0]
}

beforeEach(() => {
  useProjects.mockReset()
})

describe('Dashboard', () => {
  it('shows skeletons while loading', () => {
    mockProjects({ isLoading: true })
    const { container } = renderWithProviders(<Dashboard />)
    expect(container.querySelectorAll('.animate-pulse').length).toBeGreaterThan(0)
  })

  it('shows an error state with a working retry button', async () => {
    const user = userEvent.setup()
    const refetch = vi.fn()
    mockProjects({ isError: true, error: new Error('Network error'), refetch })

    renderWithProviders(<Dashboard />)
    expect(screen.getByRole('alert')).toHaveTextContent('Network error')
    await user.click(screen.getByRole('button', { name: /try again/i }))
    expect(refetch).toHaveBeenCalledTimes(1)
  })

  it('shows an empty state when there are no projects', () => {
    mockProjects({ data: { pages: [makePage([])], pageParams: [1] } as never })
    renderWithProviders(<Dashboard />)
    expect(screen.getByText('No projects yet.')).toBeInTheDocument()
  })

  it('renders project cards from the loaded pages', () => {
    mockProjects({
      data: {
        pages: [makePage([makeProject({ id: 1, name: 'Carbon Pipeline' })])],
        pageParams: [1],
      } as never,
    })
    renderWithProviders(<Dashboard />)
    expect(screen.getByText('Carbon Pipeline')).toBeInTheDocument()
  })

  it('passes the selected status filter to the query', async () => {
    const user = userEvent.setup()
    mockProjects({ data: { pages: [makePage([])], pageParams: [1] } as never })
    renderWithProviders(<Dashboard />)

    expect(lastFilters()).toMatchObject({ status: 'all' })
    await user.click(screen.getByRole('button', { name: 'Completed' }))
    expect(lastFilters()).toMatchObject({ status: 'completed' })
  })

  it('debounces the search term before passing it to the query', async () => {
    const user = userEvent.setup()
    mockProjects({ data: { pages: [makePage([])], pageParams: [1] } as never })
    renderWithProviders(<Dashboard />)

    await user.type(screen.getByLabelText(/search projects/i), 'species')
    await waitFor(() => expect(lastFilters()).toMatchObject({ search: 'species' }))
  })

  it('loads more pages when a next page exists', async () => {
    const user = userEvent.setup()
    const fetchNextPage = vi.fn()
    mockProjects({
      data: {
        pages: [makePage([makeProject({ id: 1 })], { count: 50, next: 'page2' })],
        pageParams: [1],
      } as never,
      hasNextPage: true,
      fetchNextPage,
    })
    renderWithProviders(<Dashboard />)

    await user.click(screen.getByRole('button', { name: /load more/i }))
    expect(fetchNextPage).toHaveBeenCalledTimes(1)
  })
})
