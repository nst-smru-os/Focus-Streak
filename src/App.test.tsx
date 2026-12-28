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

it.each([
  ['Asia/Kolkata', '10:05'],
  ['Europe/London', '4:35'],
])('shows the local end time in the session log for %s', async (timeZone, time) => {
  vi.stubEnv('TZ', timeZone)
  try {
    const data = defaultData()
    data.sessions = [
      {
        id: 'session-1',
        kind: 'focus',
        startedAt: '2026-12-04T04:10:00Z',
        endedAt: '2026-12-04T04:35:00Z',
        completed: true,
      },
    ]
    save(data)
    const user = userEvent.setup()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'History' }))
    expect(screen.getByText(/^Completed ·/)).toHaveTextContent(time)
  } finally {
    vi.unstubAllEnvs()
  }
})

describe('task notes', () => {
  function seedTasks() {
    const data = defaultData()
    data.tasks = [
      { id: 'active', title: 'Read', completed: false },
      { id: 'other', title: 'Study', completed: false },
      { id: 'done', title: 'Review', completed: true, notes: 'Keep this' },
    ]
    data.activeTaskId = 'active'
    save(data)
    return data
  }

  it('saves plain text on an old task and persists it without changing other task fields', async () => {
    const user = userEvent.setup()
    const original = seedTasks()
    const app = render(<App />)
    await user.click(screen.getByRole('button', { name: 'Add notes for Study' }))
    const input = screen.getByRole('textbox', { name: 'Notes for Study' })
    expect(input).toHaveFocus()
    expect(input).toHaveAccessibleDescription('0/250 characters')
    const notes = '<b>Study</b>\n- Practice loops'
    await user.type(input, notes)
    await user.tab()
    expect(screen.getByRole('button', { name: 'Save' })).toHaveFocus()
    await user.keyboard('{Enter}')
    expect(screen.getByRole('button', { name: 'Edit notes for Study' })).toHaveFocus()
    expect(load()).toEqual({
      ...original,
      tasks: original.tasks?.map((task) => (task.id === 'other' ? { ...task, notes } : task)),
    })
    app.unmount()
    render(<App />)
    const text = screen.getByText(notes, { normalizer: (value) => value })
    expect(text.tagName).toBe('P')
    expect(text.querySelector('b')).toBeNull()
    expect(screen.getByRole('button', { name: 'ReadActive' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
  })

  it('cancels new and existing notes using the keyboard and restores focus', async () => {
    const user = userEvent.setup()
    const original = seedTasks()
    render(<App />)
    for (const title of ['Study', 'Review']) {
      const name = `${title === 'Study' ? 'Add' : 'Edit'} notes for ${title}`
      screen.getByRole('button', { name }).focus()
      await user.keyboard('{Enter}')
      const input = screen.getByRole('textbox', { name: `Notes for ${title}` })
      expect(input).toHaveFocus()
      await user.clear(input)
      await user.type(input, 'Discard this')
      await user.tab()
      await user.tab()
      expect(screen.getByRole('button', { name: 'Cancel' })).toHaveFocus()
      await user.keyboard('{Enter}')
      expect(screen.getByRole('button', { name })).toHaveFocus()
      expect(load()).toEqual(original)
      await user.keyboard('{Enter}')
      expect(screen.getByRole('textbox', { name: `Notes for ${title}` })).toHaveValue(
        title === 'Study' ? '' : 'Keep this',
      )
      await user.click(screen.getByRole('button', { name: 'Cancel' }))
    }
  })

  it('enforces the input limit and saves exactly 250 characters', async () => {
    const user = userEvent.setup()
    seedTasks()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Add notes for Study' }))
    const input = screen.getByRole('textbox', { name: 'Notes for Study' })
    await user.paste('x'.repeat(250))
    await user.type(input, 'y')
    expect(input).toHaveValue('x'.repeat(250))
    expect(input).toHaveAccessibleDescription('250/250 characters')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    expect(load().tasks?.[1]?.notes).toBe('x'.repeat(250))
  })

  it.each(['', '   '])(
    'clears completed task notes with %j without changing selection or completion',
    async (notes) => {
      const user = userEvent.setup()
      const original = seedTasks()
      render(<App />)
      await user.click(screen.getByRole('button', { name: 'Edit notes for Review' }))
      const input = screen.getByRole('textbox', { name: 'Notes for Review' })
      await user.clear(input)
      if (notes) await user.type(input, notes)
      await user.click(screen.getByRole('button', { name: 'Save' }))
      expect(screen.getByRole('button', { name: 'Add notes for Review' })).toHaveFocus()
      expect(load()).toEqual({
        ...original,
        tasks: original.tasks?.map((task) => (task.id === 'done' ? { ...task, notes: '' } : task)),
      })
      expect(screen.getByRole('button', { name: 'Review' })).toBeDisabled()
    },
  )

  it('preserves notes through completion, reopening and active task selection', async () => {
    const user = userEvent.setup()
    seedTasks()
    render(<App />)
    await user.click(screen.getByRole('button', { name: 'Add notes for Read' }))
    await user.type(screen.getByRole('textbox', { name: 'Notes for Read' }), 'Chapter 2')
    await user.click(screen.getByRole('button', { name: 'Save' }))
    await user.click(screen.getByRole('button', { name: 'Complete Read' }))
    expect(load().tasks?.[0]).toMatchObject({ completed: true, notes: 'Chapter 2', title: 'Read' })
    expect(load().activeTaskId).toBe('')
    await user.click(screen.getByRole('button', { name: 'Reopen Read' }))
    await user.click(screen.getByRole('button', { name: 'Read' }))
    expect(load().activeTaskId).toBe('active')
    expect(load().tasks?.[0]).toMatchObject({ completed: false, notes: 'Chapter 2', title: 'Read' })
  })

  it('reports invalid saved notes without replacing the original data', () => {
    const original = seedTasks()
    const raw = JSON.stringify({
      ...original,
      tasks: [{ id: 'bad', title: 'Study', completed: false, notes: {} }],
    })
    localStorage.setItem('focus-streak:v1', raw)
    render(<App />)
    expect(localStorage.getItem('focus-streak:v1')).toBe(raw)
    expect(screen.queryByRole('region', { name: 'Task queue' })).not.toBeInTheDocument()
    expect(screen.getByText(/saved data/i)).toBeInTheDocument()
  })
})
