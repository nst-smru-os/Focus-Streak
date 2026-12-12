import { useState } from 'react'
import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'
import { defaultData } from '@/lib/storage'
import { HabitPanel } from './HabitPanel'
import type { StoredData } from '@/types'

function Harness({ initialData = defaultData() }: { initialData?: StoredData }) {
  const [data, setData] = useState(initialData)
  return <HabitPanel data={data} onDataChange={setData} />
}

afterEach(() => vi.useRealTimers())

describe('HabitPanel', () => {
  it('applies the chosen swatch to a new habit and closes the picker', async () => {
    const user = userEvent.setup()
    const { container } = render(<Harness />)
    await user.click(screen.getByLabelText('Habit color: coral'))
    await user.click(screen.getByRole('button', { name: 'Use mint' }))
    expect(container.querySelector('details')).not.toHaveAttribute('open')
    await user.type(screen.getByLabelText('Habit name'), 'Stretch')
    await user.click(screen.getByRole('button', { name: 'Add habit' }))
    expect(container.querySelector('.habit-row')).toHaveAttribute(
      'style',
      '--habit-color: var(--mint);',
    )
  })
  it('adds a habit and toggles its check-in', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    expect(screen.getByText('No habits yet. Add one you want to do every day.')).toBeInTheDocument()
    await user.type(screen.getByLabelText('Habit name'), 'Read')
    await user.click(screen.getByRole('button', { name: 'Add habit' }))
    expect(screen.getByText('Read')).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Tick Read' }))
    expect(screen.getByRole('button', { name: 'Untick Read' })).toHaveAttribute(
      'aria-pressed',
      'true',
    )
    await user.click(screen.getByRole('button', { name: 'Untick Read' }))
    expect(screen.getByRole('button', { name: 'Tick Read' })).toHaveAttribute(
      'aria-pressed',
      'false',
    )
  })

  it('deletes a habit after confirmation', async () => {
    const confirm = vi.spyOn(window, 'confirm').mockReturnValue(true)
    const user = userEvent.setup()
    render(<Harness />)
    await user.type(screen.getByLabelText('Habit name'), 'Read')
    await user.click(screen.getByRole('button', { name: 'Add habit' }))
    await user.click(screen.getByRole('button', { name: 'Delete Read' }))
    expect(confirm).toHaveBeenCalled()
    expect(screen.queryByText('Read')).not.toBeInTheDocument()
    confirm.mockRestore()
  })

  it('asks for a name when the field is empty', async () => {
    const user = userEvent.setup()
    render(<Harness />)
    await user.click(screen.getByRole('button', { name: 'Add habit' }))
    expect(screen.getByRole('alert')).toHaveTextContent('Use a name between 1 and 40 characters.')
  })
  it('displays the longest streak for each habit even when current streak is shorter or zero', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0))
    const initialData: StoredData = {
      ...defaultData(),
      habits: [
        {
          id: 'habit-1',
          name: 'Read',
          color: 'coral',
          createdAt: '2026-12-01T00:00:00.000Z',
        },
        {
          id: 'habit-2',
          name: 'Exercise',
          color: 'mint',
          createdAt: '2026-11-01T00:00:00.000Z',
        },
        {
          id: 'habit-3',
          name: 'Journal',
          color: 'sky',
          createdAt: '2026-12-07T00:00:00.000Z',
        },
        {
          id: 'habit-4',
          name: 'Water',
          color: 'amber',
          createdAt: '2026-12-07T00:00:00.000Z',
        },
      ],
      checkIns: [
        { habitId: 'habit-1', date: '2026-12-01' },
        { habitId: 'habit-1', date: '2026-12-02' },
        { habitId: 'habit-1', date: '2026-12-03' },
        { habitId: 'habit-1', date: '2026-12-07' },
        { habitId: 'habit-2', date: '2026-11-10' },
        { habitId: 'habit-2', date: '2026-11-11' },
        { habitId: 'habit-2', date: '2026-11-12' },
        { habitId: 'habit-2', date: '2026-11-13' },
        { habitId: 'habit-4', date: '2026-12-07' },
      ],
    }

    render(<Harness initialData={initialData} />)

    expect(screen.getByText('1-day streak · Best: 3 days')).toBeInTheDocument()
    expect(screen.getByText('0-day streak · Best: 4 days')).toBeInTheDocument()
    expect(screen.getByText('0-day streak · Best: 0 days')).toBeInTheDocument()
    expect(screen.getByText('1-day streak · Best: 1 day')).toBeInTheDocument()
  })

  it('ignores duplicate check-in dates when rendering habit streaks', () => {
    vi.useFakeTimers()
    vi.setSystemTime(new Date(2026, 11, 7, 12, 0, 0))
    const initialData: StoredData = {
      ...defaultData(),
      habits: [
        {
          id: 'habit-1',
          name: 'Meditate',
          color: 'violet',
          createdAt: '2026-12-01T00:00:00.000Z',
        },
      ],
      checkIns: [
        { habitId: 'habit-1', date: '2026-12-05' },
        { habitId: 'habit-1', date: '2026-12-05' },
        { habitId: 'habit-1', date: '2026-12-06' },
        { habitId: 'habit-1', date: '2026-12-07' },
        { habitId: 'habit-1', date: '2026-12-07' },
      ],
    }

    render(<Harness initialData={initialData} />)

    expect(screen.getByText('3-day streak · Best: 3 days')).toBeInTheDocument()
  })
})
