import type { ReactNode } from 'react'
import { describe, expect, it, vi, beforeEach } from 'vitest'
import { renderHook, waitFor } from '@testing-library/react'
import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { makeSummary, makeTask } from '@/test/fixtures'
import { queryKeys, useToggleTaskComplete } from '@/api/queries'
import type { ProjectSummary, Task } from '@/types/project'
import * as tasksApi from '@/api/tasks'

vi.mock('@/api/tasks', () => ({
  updateTask: vi.fn(),
  fetchTasksByProject: vi.fn(),
}))

const updateTask = vi.mocked(tasksApi.updateTask)

const PROJECT_ID = 1

function setup() {
  // gcTime: Infinity keeps the seeded cache entries alive even though no
  // useQuery observer is mounted for them in this hook-only test.
  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false, gcTime: Infinity, staleTime: Infinity },
      mutations: { retry: false },
    },
  })
  const task = makeTask({ id: 10, is_complete: false })
  const summary = makeSummary({ total_tasks: 4, completed_tasks: 1 })

  queryClient.setQueryData<Task[]>(queryKeys.projectTasks(PROJECT_ID), [task])
  queryClient.setQueryData<ProjectSummary>(queryKeys.projectSummary(PROJECT_ID), summary)

  const wrapper = ({ children }: { children: ReactNode }) => (
    <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
  )

  const { result } = renderHook(() => useToggleTaskComplete(PROJECT_ID), { wrapper })

  const getTask = () =>
    queryClient.getQueryData<Task[]>(queryKeys.projectTasks(PROJECT_ID))![0]
  const getSummary = () =>
    queryClient.getQueryData<ProjectSummary>(queryKeys.projectSummary(PROJECT_ID))!

  return { result, task, getTask, getSummary }
}

beforeEach(() => {
  updateTask.mockReset()
})

describe('useToggleTaskComplete (optimistic)', () => {
  it('optimistically flips the task and bumps the summary before the server responds', async () => {
    // Never resolves during this test -> we only observe the optimistic state.
    updateTask.mockReturnValue(new Promise(() => {}))
    const { result, task, getTask, getSummary } = setup()

    result.current.mutate(task)

    await waitFor(() => expect(getTask().is_complete).toBe(true))
    expect(getSummary().completed_tasks).toBe(2)
    expect(updateTask).toHaveBeenCalledWith(10, { is_complete: true })
  })

  it('rolls both caches back when the request fails', async () => {
    updateTask.mockRejectedValue(new Error('500'))
    const { result, task, getTask, getSummary } = setup()

    result.current.mutate(task)

    await waitFor(() => expect(result.current.isError).toBe(true))
    expect(getTask().is_complete).toBe(false)
    expect(getSummary().completed_tasks).toBe(1)
  })

  it('keeps the optimistic value after a successful response', async () => {
    updateTask.mockResolvedValue(makeTask({ id: 10, is_complete: true }))
    const { result, task, getTask, getSummary } = setup()

    result.current.mutate(task)

    await waitFor(() => expect(result.current.isSuccess).toBe(true))
    expect(getTask().is_complete).toBe(true)
    expect(getSummary().completed_tasks).toBe(2)
  })
})
