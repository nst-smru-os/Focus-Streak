import { describe, expect, it } from 'vitest'
import type { StoredData } from '@/types'
import { defaultData, load, migrate, save } from './storage'

describe('storage', () => {
  it('round-trips a full StoredData including settings', () => {
    const data: StoredData = {
      version: 1,
      habits: [
        {
          id: 'habit-1',
          name: 'Read',
          color: 'coral',
          createdAt: '2026-12-01T08:00:00.000Z',
        },
      ],
      checkIns: [{ habitId: 'habit-1', date: '2026-12-03' }],
      sessions: [
        {
          id: 'session-1',
          kind: 'focus',
          startedAt: '2026-12-03T10:00:00.000Z',
          endedAt: '2026-12-03T10:25:00.000Z',
          completed: true,
          habitId: 'habit-1',
        },
      ],
      settings: {
        focusMinutes: 30,
        shortBreakMinutes: 7,
        longBreakMinutes: 20,
        longBreakEvery: 4,
        theme: 'dark',
        sound: false,
      },
    }

    save(data)
    expect(load()).toMatchObject(data)
    expect(load().settings.dailyGoal).toBe(120)
    expect(load().tasks).toEqual([])
  })
})

it('migrates older data without settings without dropping records', () => {
  localStorage.setItem(
    'focus-streak:v1',
    JSON.stringify({
      version: 1,
      habits: [{ id: 'h', name: 'Read', color: 'coral', createdAt: '2026-01-01' }],
      checkIns: [],
      sessions: [],
    }),
  )
  expect(load().habits[0]?.name).toBe('Read')
  expect(load().settings.focusMinutes).toBe(25)
})
it('preserves task notes and supports older tasks without notes', () => {
  const data = load()

  data.tasks = [
    {
      id: 'task-1',
      title: 'Study Python',
      completed: false,
      notes: 'Revise dictionaries',
    },
    {
      id: 'task-2',
      title: 'Study Maths',
      completed: true,
    },
  ]

  data.activeTaskId = 'task-1'

  save(data)

  const restored = load()

  expect(restored.tasks).toEqual(data.tasks)
  expect(restored.activeTaskId).toBe('task-1')
})

it.each(['', 'x'.repeat(250)])('accepts valid notes of length %s', (notes) => {
  const data = defaultData()
  data.tasks = [{ id: 'task', title: 'Study', completed: false, notes }]
  save(data)
  expect(load().tasks).toEqual(data.tasks)
})

it.each([null, 42, true, {}, [], 'x'.repeat(251)])(
  'rejects invalid notes without overwriting saved data: %j',
  (notes) => {
    const incoming = {
      ...defaultData(),
      tasks: [{ id: 'task', title: 'Study', completed: false, notes }],
    }
    const raw = JSON.stringify(incoming)
    localStorage.setItem('focus-streak:v1', raw)
    expect(() => migrate(incoming)).toThrow('Invalid records')
    expect(() => load()).toThrow('It has not been overwritten.')
    expect(localStorage.getItem('focus-streak:v1')).toBe(raw)
  },
)
