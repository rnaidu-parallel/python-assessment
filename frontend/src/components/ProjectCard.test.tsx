import { describe, expect, it } from 'vitest'
import { screen } from '@testing-library/react'
import { renderWithProviders } from '@/test/utils'
import { makeProject } from '@/test/fixtures'
import ProjectCard from '@/components/ProjectCard'

describe('ProjectCard', () => {
  it('renders the name, status, and progress derived from the payload', () => {
    renderWithProviders(
      <ProjectCard
        project={makeProject({
          name: 'Carbon MRV Pipeline',
          status: 'active',
          task_count: 4,
          completed_task_count: 1,
        })}
      />,
    )

    expect(screen.getByText('Carbon MRV Pipeline')).toBeInTheDocument()
    expect(screen.getByText('Active')).toBeInTheDocument()
    expect(screen.getByText('1/4 tasks')).toBeInTheDocument()
    expect(screen.getByText('25%')).toBeInTheDocument()
    expect(screen.getByRole('progressbar')).toHaveAttribute('aria-valuenow', '25')
  })

  it('shows 0% for a project with no tasks (no divide-by-zero)', () => {
    renderWithProviders(
      <ProjectCard project={makeProject({ task_count: 0, completed_task_count: 0 })} />,
    )
    expect(screen.getByText('0/0 tasks')).toBeInTheDocument()
    expect(screen.getByText('0%')).toBeInTheDocument()
  })

  it('links to the project detail page', () => {
    renderWithProviders(<ProjectCard project={makeProject({ id: 42 })} />)
    expect(screen.getByRole('link')).toHaveAttribute('href', '/projects/42')
  })
})
