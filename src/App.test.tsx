import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { describe, expect, it, vi } from 'vitest'
import { defaultData, load, save } from '@/lib/storage'
import { localDateISO } from '@/lib/date'
import App from './App'

describe('App', () => {
  it('returns to Today when the brand link is activated', async () => {
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    await user.click(screen.getByRole('link', { name: /Focus Streak/ }))
    expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
  })
  it('shows the app name', () => {
    render(<App />)
    expect(screen.getByRole('heading', { name: 'Focus Streak' })).toBeInTheDocument()
  })

  it('shows Today and History tabs', () => {
    render(<App />)
    expect(screen.getByRole('button', { name: 'Today' })).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'History' })).toBeInTheDocument()
  })

  it('shows complete long session titles and metadata in newest-first order', async () => {
    const data = defaultData()
    const title = `A long task ${'unbrokenword'.repeat(10)}`
    data.sessions = [
      {
        id: 'older',
        kind: 'focus',
        completed: false,
        startedAt: '2026-12-13T10:00:00.000Z',
        endedAt: '2026-12-13T10:25:00.000Z',
        taskTitle: 'Earlier task',
      },
      {
        id: 'newer',
        kind: 'focus',
        completed: true,
        startedAt: '2026-12-14T10:00:00.000Z',
        endedAt: '2026-12-14T10:25:00.000Z',
        taskTitle: title,
      },
    ]
    save(data)
    render(<App />)
    await userEvent.setup().click(screen.getByRole('button', { name: 'History' }))

    const log = screen.getByRole('heading', { name: 'Session log' }).closest('section')!
    const entries = within(log).getAllByRole('listitem')
    expect(entries[0]).toHaveTextContent(title)
    expect(entries[0]).toHaveTextContent('25 min')
    expect(entries[0]).toHaveTextContent('Completed')
    expect(entries[0]).toHaveTextContent(new Date('2026-12-14T10:25:00.000Z').toLocaleDateString())
    expect(entries[1]).toHaveTextContent('Earlier task')
    expect(entries[1]).toHaveTextContent('Skipped')
  })

  it('keeps a habit and its check-in after reloading the app', async () => {
    const user = userEvent.setup()
    const first = render(<App />)
    await user.type(screen.getByLabelText('Habit name'), 'Read 20 pages')
    await user.click(screen.getByRole('button', { name: 'Add habit' }))
    await user.click(screen.getByRole('button', { name: 'Tick Read 20 pages' }))
    first.unmount()

    render(<App />)
    expect(
      within(screen.getByRole('region', { name: 'Habits' })).getByText('Read 20 pages'),
    ).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Untick Read 20 pages' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('records a focus session while the History tab is open', () => {
    vi.useFakeTimers()
    try {
      const data = defaultData()
      data.settings.focusMinutes = 1
      save(data)
      const app = render(<App />)
      fireEvent.click(screen.getByRole('button', { name: 'Start' }))
      fireEvent.click(screen.getByRole('button', { name: 'History' }))
      expect(screen.getByRole('button', { name: 'History' })).toHaveAttribute(
        'aria-current',
        'page',
      )
      act(() => vi.advanceTimersByTime(60_000))
      expect(load().sessions).toHaveLength(1)
      expect(load().sessions[0]).toMatchObject({ kind: 'focus', completed: true })
      expect(screen.getByRole('row', { name: /Focus minutes/ })).toHaveTextContent('1')
      fireEvent.click(screen.getByRole('button', { name: 'Today' }))
      expect(screen.getByText('Short break')).toBeInTheDocument()
      app.unmount()
    } finally {
      vi.useRealTimers()
    }
  })
})

it('persists task changes and settings', async () => {
  const user = userEvent.setup()
  const app = render(<App />)
  await user.type(screen.getByLabelText('Task title'), 'Practice loops')
  await user.click(screen.getByRole('button', { name: 'Add task' }))
  expect(screen.getByRole('button', { name: /^Practice loopsActive$/ })).toHaveAttribute(
    'aria-pressed',
    'true',
  )
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  await user.click(screen.getByRole('button', { name: '50 / 10' }))
  await user.click(screen.getByRole('button', { name: 'Save settings' }))
  app.unmount()
  render(<App />)
  expect(screen.getByText('50:00')).toBeInTheDocument()
  expect(screen.getByRole('button', { name: /^Practice loopsActive$/ })).toBeInTheDocument()
  await user.click(screen.getByRole('button', { name: 'Complete Practice loops' }))
  expect(load().tasks?.[0]?.completed).toBe(true)
})

it('summarizes only completed focus time and active habit check-ins for today', () => {
  const data = defaultData()
  const now = new Date().toISOString()
  const today = localDateISO(new Date())
  data.habits = [
    { id: 'read', name: 'Read', color: 'mint', createdAt: now },
    { id: 'archived', name: 'Old habit', color: 'mint', createdAt: now, archivedAt: now },
  ]
  data.checkIns = [
    { habitId: 'read', date: today },
    { habitId: 'archived', date: today },
  ]
  data.sessions = [
    {
      id: 'focus',
      kind: 'focus',
      completed: true,
      durationMinutes: 25,
      startedAt: now,
      endedAt: now,
    },
    {
      id: 'break',
      kind: 'shortBreak',
      completed: true,
      durationMinutes: 5,
      startedAt: now,
      endedAt: now,
    },
    {
      id: 'skip',
      kind: 'focus',
      completed: false,
      durationMinutes: 10,
      startedAt: now,
      endedAt: now,
    },
  ]
  save(data)
  render(<App />)
  const summary = within(screen.getByRole('region', { name: 'Today’s progress' }))
  expect(summary.getByRole('progressbar', { name: 'Daily focus goal' })).toHaveAttribute(
    'value',
    '25',
  )
  expect(summary.getByText('sessions')).toHaveTextContent('1 sessions')
  expect(summary.getByText('habits')).toHaveTextContent('1 habits')
})

it('returns from empty History to the timer with keyboard focus on Start', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'History' }))
  await user.click(screen.getByRole('button', { name: 'Start today’s focus' }))
  expect(screen.getByRole('button', { name: 'Today' })).toHaveAttribute('aria-current', 'page')
  await waitFor(() => expect(screen.getByRole('button', { name: 'Start' })).toHaveFocus())
})

it('announces invalid settings and preserves the saved session duration', async () => {
  const user = userEvent.setup()
  render(<App />)
  await user.click(screen.getByRole('button', { name: 'Settings' }))
  const focusMinutes = screen.getByRole('spinbutton', { name: /Focus minutes/ })
  await user.clear(focusMinutes)
  await user.type(focusMinutes, '181')
  await user.click(screen.getByRole('button', { name: 'Save settings' }))
  expect(screen.getByRole('status')).toHaveTextContent('Enter whole numbers')
  expect(load().settings.focusMinutes).toBe(25)
})

it('styles completed tasks distinctly from unfinished tasks without breaking controls', async () => {
  const user = userEvent.setup()
  render(<App />)

  const input = screen.getByLabelText('Task title')
  await user.type(input, 'Complete Python assignment')
  await user.click(screen.getByRole('button', { name: 'Add task' }))
  await user.type(input, 'Revise Mathematics')
  await user.click(screen.getByRole('button', { name: 'Add task' }))

  const unfinishedButton = screen.getByRole('button', { name: 'Revise Mathematics' })
  expect(unfinishedButton).toHaveClass('task-name')
  expect(unfinishedButton).not.toHaveClass('done')
  expect(unfinishedButton).toBeEnabled()

  await user.click(screen.getByRole('button', { name: 'Complete Complete Python assignment' }))

  const reopenButton = screen.getByRole('button', { name: 'Reopen Complete Python assignment' })
  expect(reopenButton).toHaveClass('checked')

  const completedTitle = screen.getByRole('button', { name: 'Complete Python assignment' })
  expect(completedTitle).toHaveClass('task-name', 'done')
  expect(completedTitle).toBeDisabled()
  expect(unfinishedButton).toHaveClass('task-name')
  expect(unfinishedButton).not.toHaveClass('done')
  expect(unfinishedButton).toBeEnabled()

  await user.click(reopenButton)
  expect(
    screen.getByRole('button', { name: 'Complete Complete Python assignment' }),
  ).not.toHaveClass('checked')
  expect(screen.getByRole('button', { name: 'Complete Python assignment' })).not.toHaveClass('done')
})
