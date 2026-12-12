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

it('tracks initiated backup exports across first export, later export, and reload', async () => {
  const user = userEvent.setup()
  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockReturnValue('blob:backup')
  const revokeObjectURL = vi.spyOn(URL, 'revokeObjectURL').mockImplementation(() => {})
  const anchorClick = vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})

  try {
    const firstRender = render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('No backup export initiated on this device yet.')).toBeInTheDocument()
    expect(load().lastExportedAt).toBeUndefined()

    await user.click(screen.getByRole('button', { name: 'Export data' }))
    expect(createObjectURL).toHaveBeenCalledTimes(1)
    expect(anchorClick).toHaveBeenCalledTimes(1)
    expect(revokeObjectURL).toHaveBeenCalledWith('blob:backup')

    const firstExportedAt = load().lastExportedAt
    expect(firstExportedAt).toBeDefined()
    expect(screen.getByText(/Last backup export initiated:/)).toBeInTheDocument()
    const firstTimeEl = screen.getByText(/Last backup export initiated:/).querySelector('time')
    expect(firstTimeEl).toHaveAttribute('datetime', firstExportedAt)

    await new Promise((resolve) => setTimeout(resolve, 10))
    await user.click(screen.getByRole('button', { name: 'Export data' }))
    const secondExportedAt = load().lastExportedAt
    expect(secondExportedAt).toBeDefined()
    expect(secondExportedAt).not.toBe(firstExportedAt)

    firstRender.unmount()

    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    const reloadedTimeEl = screen.getByText(/Last backup export initiated:/).querySelector('time')
    expect(reloadedTimeEl).toHaveAttribute('datetime', secondExportedAt)
  } finally {
    createObjectURL.mockRestore()
    revokeObjectURL.mockRestore()
    anchorClick.mockRestore()
  }
})

it('shows never-exported state for missing metadata and keeps timestamp unchanged on export failure', async () => {
  const user = userEvent.setup()
  const existing = defaultData()
  delete existing.lastExportedAt
  save(existing)

  const createObjectURL = vi.spyOn(URL, 'createObjectURL').mockImplementation(() => {
    throw new Error('Blob failed')
  })

  try {
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Settings' }))
    expect(screen.getByText('No backup export initiated on this device yet.')).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Export data' }))
    expect(screen.getByRole('status')).toHaveTextContent('Could not export this backup. Try again.')
    expect(load().lastExportedAt).toBeUndefined()
    expect(screen.getByText('No backup export initiated on this device yet.')).toBeInTheDocument()
  } finally {
    createObjectURL.mockRestore()
  }
})
