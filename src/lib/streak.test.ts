import { describe, expect, it } from 'vitest'
import { currentStreak, longestStreak } from './streak'

describe('currentStreak', () => {
  it('returns 3 for a 3-day streak ending today', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-03']
    expect(currentStreak(dates, '2026-12-03')).toBe(3)
  })

  it('resets when a gap breaks the run', () => {
    const dates = ['2026-12-01', '2026-12-03']
    expect(currentStreak(dates, '2026-12-03')).toBe(1)
  })
})

describe('longestStreak', () => {
  it('returns 0 when there are no check-in dates', () => {
    expect(longestStreak([])).toBe(0)
  })

  it('returns the longest consecutive run', () => {
    const dates = ['2026-12-01', '2026-12-02', '2026-12-04', '2026-12-05', '2026-12-06']
    expect(longestStreak(dates)).toBe(3)
  })

  it('ignores duplicate check-in dates', () => {
    const dates = ['2026-12-01', '2026-12-01', '2026-12-02', '2026-12-02']
    expect(longestStreak(dates)).toBe(2)
  })

  it('counts consecutive dates across month and year boundaries', () => {
    const dates = ['2026-12-30', '2026-12-31', '2027-01-01', '2027-01-02']
    expect(longestStreak(dates)).toBe(4)
  })
})
