import { useState } from 'react'
import { localDateISO } from '@/lib/date'
import type { StoredData } from '@/types'

type WeekGridProps = {
  data: StoredData
}

export function WeekGrid({ data }: WeekGridProps) {
  const [today] = useState(() => localDateISO(new Date()))
  const [year, month, day] = today.split('-').map(Number)
  const dates = Array.from({ length: 7 }, (_, index) =>
    new Date(Date.UTC(year!, month! - 1, day! - 6 + index)).toISOString().slice(0, 10),
  )
  const habits = data.habits.map(({ id, name }) => ({ id, name }))
  const habitIds = new Set(habits.map((habit) => habit.id))
  for (const checkIn of data.checkIns) {
    if (!habitIds.has(checkIn.habitId)) {
      habits.push({ id: checkIn.habitId, name: 'Deleted habit' })
      habitIds.add(checkIn.habitId)
    }
  }
  const checkIns = new Set(data.checkIns.map(({ habitId, date }) => `${habitId}:${date}`))
  const minutes = new Map<string, number>()
  for (const session of data.sessions) {
    if (session.kind !== 'focus' || !session.completed) continue
    const end = new Date(session.endedAt)
    const duration = end.getTime() - new Date(session.startedAt).getTime()
    if (!Number.isFinite(duration) || duration < 0) continue
    const date = localDateISO(end)
    minutes.set(date, (minutes.get(date) ?? 0) + (session.durationMinutes ?? duration / 60_000))
  }
  const hasHistory = data.checkIns.length > 0 || minutes.size > 0

  if (!hasHistory) {
    return (
      <section aria-label="History" className="history-empty">
        <p className="text-sm text-muted-foreground">
          No history yet. Check in to a habit or complete a focus session to see it here.
        </p>
      </section>
    )
  }

  return (
    <section
      aria-label="History"
      className="min-w-0 overflow-hidden rounded-lg border border-border"
    >
      {/* oxlint-disable jsx-a11y/no-noninteractive-tabindex -- Keyboard users must be able to scroll the named table region. */}
      <section
        tabIndex={0}
        aria-label="Scrollable daily history"
        className="overflow-x-auto focus-visible:outline-2 focus-visible:outline-foreground focus-visible:-outline-offset-2"
      >
        {/* oxlint-enable jsx-a11y/no-noninteractive-tabindex */}
        <table className="w-full min-w-[640px] border-collapse text-sm">
          <caption className="sr-only">Habit check-ins and completed focus minutes by day</caption>
          <thead className="bg-surface text-xs text-muted-foreground">
            <tr>
              <th scope="col" className="px-4 py-3 text-left font-normal">
                Habit
              </th>
              {dates.map((date) => (
                <th key={date} scope="col" className="px-2 py-3 text-center font-normal">
                  <time className={date === today ? 'history-today' : undefined} dateTime={date}>
                    {date.slice(5)}
                  </time>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {habits.map((habit) => (
              <tr key={habit.id} className="border-t border-border">
                <th scope="row" className="px-4 py-3 text-left font-normal whitespace-nowrap">
                  {habit.name}
                </th>
                {dates.map((date) => {
                  const done = checkIns.has(`${habit.id}:${date}`)
                  return (
                    <td key={date} className="px-2 py-3 text-center">
                      <span
                        className={done ? 'history-checked' : undefined}
                        aria-label={done ? 'Checked in' : 'Not checked in'}
                      >
                        {done ? '✓' : '—'}
                      </span>
                    </td>
                  )
                })}
              </tr>
            ))}
            <tr className="border-t border-border">
              <th scope="row" className="px-4 py-3 text-left font-normal">
                Focus minutes
              </th>
              {dates.map((date) => (
                <td key={date} className="px-2 py-3 text-center font-mono tabular-nums">
                  {Number((minutes.get(date) ?? 0).toFixed(1))}
                </td>
              ))}
            </tr>
          </tbody>
        </table>
      </section>
    </section>
  )
}
