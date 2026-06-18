import { describe, expect, it, vi } from 'vitest'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import TaskItem from '@/components/TaskItem'
import { makeTask } from '@/test/fixtures'

describe('TaskItem', () => {
  it('calls onToggle with the task when the checkbox is clicked', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    const task = makeTask({ is_complete: false })

    render(<TaskItem task={task} onToggle={onToggle} />)
    await user.click(screen.getByRole('checkbox'))

    expect(onToggle).toHaveBeenCalledTimes(1)
    expect(onToggle).toHaveBeenCalledWith(task)
  })

  it('reflects completion state in the checkbox and accessible label', () => {
    const task = makeTask({ title: 'Ship it', is_complete: true })
    render(<TaskItem task={task} onToggle={vi.fn()} />)

    const checkbox = screen.getByRole('checkbox')
    expect(checkbox).toBeChecked()
    expect(checkbox).toHaveAccessibleName(/mark "ship it" as incomplete/i)
  })

  it('does not fire when disabled', async () => {
    const user = userEvent.setup()
    const onToggle = vi.fn()
    render(<TaskItem task={makeTask()} onToggle={onToggle} disabled />)

    await user.click(screen.getByRole('checkbox'))
    expect(onToggle).not.toHaveBeenCalled()
  })
})
