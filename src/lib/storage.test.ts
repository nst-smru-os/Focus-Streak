import { describe, expect, it } from 'vitest'
import type { StoredData } from '@/types'
import { load, save } from './storage'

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
  expect(load().lastExportedAt).toBeUndefined()
})

it('preserves valid lastExportedAt and ignores invalid metadata in older backups', () => {
  const validTimestamp = '2026-12-10T14:30:00.000Z'
  localStorage.setItem(
    'focus-streak:v1',
    JSON.stringify({
      version: 1,
      habits: [],
      checkIns: [],
      sessions: [],
      lastExportedAt: validTimestamp,
    }),
  )
  expect(load().lastExportedAt).toBe(validTimestamp)

  localStorage.setItem(
    'focus-streak:v1',
    JSON.stringify({
      version: 1,
      habits: [],
      checkIns: [],
      sessions: [],
      lastExportedAt: 'not-a-date',
    }),
  )
  expect(load().lastExportedAt).toBeUndefined()
})
