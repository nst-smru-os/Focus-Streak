import {
  useEffect,
  useRef,
  useState,
  type CSSProperties,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react'
import { Check, ChevronDown, Pencil, Plus, Trash2 } from 'lucide-react'
import { createId } from '@/lib/storage'
import { localDateISO } from '@/lib/date'
import { currentStreak, longestStreak } from '@/lib/streak'
import type { HabitColor, StoredData } from '@/types'
type Props = { data: StoredData; onDataChange: Dispatch<SetStateAction<StoredData>> }
export function HabitPanel({ data, onDataChange }: Props) {
  const [name, setName] = useState('')
  const [color, setColor] = useState<HabitColor>('coral')
  const colorPicker = useRef<HTMLDetailsElement>(null)
  useEffect(() => {
    const picker = colorPicker.current
    function closeOnEscape(event: KeyboardEvent) {
      if (event.key === 'Escape' && picker?.open) {
        picker.open = false
        picker.querySelector('summary')?.focus()
      }
    }
    function closeOutside(event: Event) {
      if (picker && event.target instanceof Node && !picker.contains(event.target))
        picker.open = false
    }
    document.addEventListener('keydown', closeOnEscape)
    document.addEventListener('pointerdown', closeOutside)
    document.addEventListener('focusin', closeOutside)
    return () => {
      document.removeEventListener('keydown', closeOnEscape)
      document.removeEventListener('pointerdown', closeOutside)
      document.removeEventListener('focusin', closeOutside)
    }
  }, [])
  const [error, setError] = useState('')
  const [today] = useState(() => localDateISO(new Date()))
  const habits = data.habits.filter((h) => !h.archivedAt)
  function add(e: FormEvent) {
    e.preventDefault()
    const title = name.trim()
    if (!title || title.length > 40) {
      setError('Use a name between 1 and 40 characters.')
      return
    }
    onDataChange((d) => ({
      ...d,
      habits: [
        ...d.habits,
        { id: createId(), name: title, color, createdAt: new Date().toISOString() },
      ],
    }))
    setName('')
    setError('')
  }
  function toggle(id: string) {
    onDataChange((d) => ({
      ...d,
      checkIns: d.checkIns.some((c) => c.habitId === id && c.date === today)
        ? d.checkIns.filter((c) => !(c.habitId === id && c.date === today))
        : [...d.checkIns, { habitId: id, date: today }],
    }))
  }
  return (
    <section aria-label="Habits" className="panel habits-panel">
      <div className="section-heading">
        <div>
          <h2>Habits</h2>
        </div>
        <span className="pill">
          {
            habits.filter((h) => data.checkIns.some((c) => c.habitId === h.id && c.date === today))
              .length
          }{' '}
          / {habits.length} today
        </span>
      </div>
      {habits.length === 0 ? (
        <p className="empty">No habits yet. Add one you want to do every day.</p>
      ) : (
        <ul className="habit-list">
          {habits.map((h) => {
            const dates = data.checkIns.filter((c) => c.habitId === h.id).map((c) => c.date)
            const done = dates.includes(today)
            const streak = currentStreak(dates, today)
            const bestStreak = longestStreak(dates)
            return (
              <li
                key={h.id}
                className="habit-row"
                style={{ '--habit-color': `var(--${h.color})` } as CSSProperties}
              >
                <button
                  type="button"
                  className={`habit-check ${done ? 'checked' : ''}`}
                  aria-label={`${done ? 'Untick' : 'Tick'} ${h.name}`}
                  aria-pressed={done}
                  onClick={() => toggle(h.id)}
                >
                  <span className="habit-check-mark" aria-hidden="true">
                    {done && <Check size={15} />}
                  </span>
                </button>
                <div className="habit-info">
                  <strong>{h.name}</strong>
                  <small>
                    {streak}-day streak · Best: {bestStreak} {bestStreak === 1 ? 'day' : 'days'}
                  </small>
                </div>
                <button
                  className="icon-action"
                  aria-label={`Rename ${h.name}`}
                  title="Rename habit"
                  onClick={() => {
                    const value = window.prompt('Rename habit', h.name)?.trim()
                    if (value && value.length <= 40)
                      onDataChange((d) => ({
                        ...d,
                        habits: d.habits.map((item) =>
                          item.id === h.id ? { ...item, name: value } : item,
                        ),
                      }))
                  }}
                >
                  <Pencil size={15} />
                </button>
                <button
                  className="icon-action"
                  aria-label={`Delete ${h.name}`}
                  title="Delete habit"
                  onClick={() => {
                    if (window.confirm(`Delete ${h.name}?`))
                      onDataChange((d) => ({
                        ...d,
                        habits: d.habits.filter((item) => item.id !== h.id),
                        checkIns: d.checkIns.filter((c) => c.habitId !== h.id),
                      }))
                  }}
                >
                  <Trash2 size={15} />
                </button>
              </li>
            )
          })}
        </ul>
      )}
      <form className="add-row" onSubmit={add}>
        <label className="sr-only" htmlFor="habit-name">
          Habit name
        </label>
        <input
          id="habit-name"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Add a daily habit"
          maxLength={40}
        />
        <details className="habit-color-picker" ref={colorPicker}>
          <summary id="habit-color" aria-label={`Habit color: ${color}`} title="Choose habit color">
            <span
              className="color-swatch"
              style={{ background: `var(--${color})` }}
              aria-hidden="true"
            />
            <ChevronDown size={14} aria-hidden="true" />
          </summary>
          <fieldset className="habit-color-options" aria-label="Habit colors">
            {(['coral', 'mint', 'violet', 'amber', 'sky', 'pink'] as HabitColor[]).map((choice) => (
              <button
                key={choice}
                type="button"
                aria-label={`Use ${choice}`}
                aria-pressed={color === choice}
                onClick={(event) => {
                  setColor(choice)
                  const picker = event.currentTarget.closest('details')
                  if (picker) {
                    picker.open = false
                    picker.querySelector('summary')?.focus()
                  }
                }}
              >
                <span
                  className="color-swatch"
                  style={{ background: `var(--${choice})` }}
                  aria-hidden="true"
                />
                <span>{choice}</span>
                {color === choice && <Check size={12} aria-hidden="true" />}
              </button>
            ))}
          </fieldset>
        </details>
        <button aria-label="Add habit" type="submit">
          <Plus size={18} />
        </button>
      </form>
      {error && (
        <p role="alert" className="error">
          {error}
        </p>
      )}
    </section>
  )
}
