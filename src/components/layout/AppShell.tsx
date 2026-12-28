import {
  useEffect,
  useRef,
  useState,
  type Dispatch,
  type FormEvent,
  type SetStateAction,
} from 'react'
import { Check, Plus, Settings2, Trash2 } from 'lucide-react'
import { ThemeToggle } from '@/components/layout/ThemeToggle'
import { HabitPanel } from '@/features/habits/HabitPanel'
import { TimerPanel } from '@/features/timer/TimerPanel'
import { WeekGrid } from '@/features/history/WeekGrid'
import { createId, defaultData, load, migrate, save } from '@/lib/storage'
import { localDateISO } from '@/lib/date'
import type { Settings, StoredData } from '@/types'
type Props = { data: StoredData; onDataChange: Dispatch<SetStateAction<StoredData>> }
function minutes(s: StoredData['sessions'][number]) {
  return (
    s.durationMinutes ??
    Math.max(0, (new Date(s.endedAt).getTime() - new Date(s.startedAt).getTime()) / 60_000)
  )
}
function Tasks({ data, onDataChange }: Props) {
  const [title, setTitle] = useState('')
  const [editingTaskId, setEditingTaskId] = useState<string | null>(null)
  const [notesDraft, setNotesDraft] = useState('')
  const notesInputRef = useRef<HTMLTextAreaElement>(null)
  const returnFocusId = useRef<string | null>(null)
  useEffect(() => {
    if (editingTaskId) {
      notesInputRef.current?.focus()
    } else if (returnFocusId.current) {
      document.getElementById(`notes-trigger-${returnFocusId.current}`)?.focus()
      returnFocusId.current = null
    }
  }, [editingTaskId])
  function add(e: FormEvent) {
    e.preventDefault()
    const value = title.trim()
    if (!value) return
    const id = createId()
    onDataChange((d) => ({
      ...d,
      tasks: [...(d.tasks ?? []), { id, title: value, completed: false }],
      activeTaskId: d.activeTaskId || id,
    }))
    setTitle('')
  }
  function editNotes(id: string, notes?: string) {
    setEditingTaskId(id)
    setNotesDraft(notes ?? '')
  }
  function cancelNotes() {
    returnFocusId.current = editingTaskId
    setEditingTaskId(null)
    setNotesDraft('')
  }

  function saveNotes(id: string) {
    const notes = notesDraft.trim()

    if (notes.length > 250) return

    onDataChange((d) => ({
      ...d,
      tasks: (d.tasks ?? []).map((t) => (t.id === id ? { ...t, notes } : t)),
    }))

    cancelNotes()
  }
  return (
    <section className="panel tasks-panel" aria-label="Task queue">
      <div className="section-heading">
        <div>
          <h2>Tasks</h2>
        </div>
      </div>
      {!(data.tasks ?? []).length && (
        <p className="empty">Add a task, then choose it for your focus session.</p>
      )}
      <ul className="task-list">
        {(data.tasks ?? []).map((t) => (
          <li key={t.id}>
            <button
              className={`habit-check ${t.completed ? 'checked' : ''}`}
              aria-label={`${t.completed ? 'Reopen' : 'Complete'} ${t.title}`}
              onClick={() =>
                onDataChange((d) => ({
                  ...d,
                  tasks: (d.tasks ?? []).map((x) =>
                    x.id === t.id ? { ...x, completed: !x.completed } : x,
                  ),
                  activeTaskId: d.activeTaskId === t.id && !t.completed ? '' : d.activeTaskId,
                }))
              }
            >
              {t.completed && <Check size={15} />}
            </button>
            <div className="task-notes-content">
              <button
                className={`task-name ${t.completed ? 'done' : ''}`}
                disabled={t.completed}
                aria-pressed={data.activeTaskId === t.id}
                onClick={() => onDataChange((d) => ({ ...d, activeTaskId: t.id }))}
              >
                {t.title}
                {data.activeTaskId === t.id && !t.completed && <small>Active</small>}
              </button>

              {editingTaskId === t.id ? (
                <div className="task-notes-editor">
                  <label htmlFor={`notes-${t.id}`}>Notes for {t.title}</label>

                  <textarea
                    ref={notesInputRef}
                    id={`notes-${t.id}`}
                    aria-describedby={`notes-limit-${t.id}`}
                    value={notesDraft}
                    maxLength={250}
                    rows={3}
                    onChange={(e) => setNotesDraft(e.target.value)}
                  />

                  <small id={`notes-limit-${t.id}`}>{notesDraft.length}/250 characters</small>

                  <div className="task-notes-actions">
                    <button
                      type="button"
                      className="primary-button"
                      onClick={() => saveNotes(t.id)}
                    >
                      Save
                    </button>

                    <button type="button" onClick={cancelNotes}>
                      Cancel
                    </button>
                  </div>
                </div>
              ) : (
                <>
                  {t.notes && <p className="task-notes-text">{t.notes}</p>}

                  <button
                    type="button"
                    id={`notes-trigger-${t.id}`}
                    className="task-notes-trigger"
                    aria-label={`${t.notes ? 'Edit' : 'Add'} notes for ${t.title}`}
                    onClick={() => editNotes(t.id, t.notes)}
                  >
                    {t.notes ? 'Edit notes' : 'Add notes'}
                  </button>
                </>
              )}
            </div>
            <button
              className="icon-action"
              aria-label={`Delete task ${t.title}`}
              onClick={() =>
                onDataChange((d) => ({
                  ...d,
                  tasks: (d.tasks ?? []).filter((x) => x.id !== t.id),
                  activeTaskId: d.activeTaskId === t.id ? '' : d.activeTaskId,
                }))
              }
            >
              <Trash2 size={15} />
            </button>
          </li>
        ))}
      </ul>
      <form className="add-row" onSubmit={add}>
        <label className="sr-only" htmlFor="task-title">
          Task title
        </label>
        <input
          id="task-title"
          placeholder="What are you working on?"
          value={title}
          maxLength={100}
          onChange={(e) => setTitle(e.target.value)}
        />
        <button type="submit" aria-label="Add task">
          <Plus size={18} />
        </button>
      </form>
    </section>
  )
}
function SettingsPanel({ data, onDataChange }: Props) {
  const [draft, setDraft] = useState(data.settings)
  const [message, setMessage] = useState('')
  function update<K extends keyof Settings>(key: K, value: Settings[K]) {
    setDraft((d) => ({ ...d, [key]: value }))
  }
  function submit(e: FormEvent) {
    e.preventDefault()
    const nums = [
      draft.focusMinutes,
      draft.shortBreakMinutes,
      draft.longBreakMinutes,
      draft.longBreakEvery,
      draft.dailyGoal ?? 0,
    ]
    if (
      nums.some((n) => !Number.isInteger(n) || n < 1) ||
      draft.focusMinutes > 180 ||
      draft.shortBreakMinutes > 60 ||
      draft.longBreakMinutes > 120 ||
      draft.longBreakEvery > 12 ||
      (draft.dailyGoal ?? 0) > 1440
    ) {
      setMessage('Enter whole numbers within the ranges shown.')
      return
    }
    onDataChange((d) => ({ ...d, settings: draft }))
    setMessage('Settings saved.')
  }
  return (
    <section className="panel settings-panel">
      <div className="section-heading">
        <div>
          <h2>Settings</h2>
          <p>Configure your timer and data.</p>
        </div>
        <Settings2 size={20} />
      </div>
      <div className="preset-row">
        <span>Quick presets</span>
        <button onClick={() => setDraft((d) => ({ ...d, focusMinutes: 25, shortBreakMinutes: 5 }))}>
          25 / 5
        </button>
        <button
          onClick={() => setDraft((d) => ({ ...d, focusMinutes: 50, shortBreakMinutes: 10 }))}
        >
          50 / 10
        </button>
      </div>
      <form onSubmit={submit}>
        <div className="settings-grid">
          {(
            [
              ['focusMinutes', 'Focus minutes', '1–180'],
              ['shortBreakMinutes', 'Short break minutes', '1–60'],
              ['longBreakMinutes', 'Long break minutes', '1–120'],
              ['longBreakEvery', 'Sessions before long break', '1–12'],
              ['dailyGoal', 'Daily goal in minutes', '1–1440'],
            ] as const
          ).map(([key, label, range]) => (
            <label key={key}>
              {label} <small>{range}</small>
              <input
                type="number"
                min="1"
                value={draft[key] ?? ''}
                onChange={(e) => update(key, Number(e.target.value))}
              />
            </label>
          ))}
        </div>
        <div className="settings-toggles">
          {(
            [
              ['sound', 'Play a sound on completion'],
              ['autoStartBreaks', 'Start breaks automatically'],
              ['autoStartFocus', 'Start focus automatically'],
            ] as const
          ).map(([key, label]) => (
            <label key={key}>
              <input
                type="checkbox"
                checked={Boolean(draft[key])}
                onChange={(e) => update(key, e.target.checked)}
              />
              {label}
            </label>
          ))}
        </div>
        <div className="settings-save-bar">
          <button className="primary-button" type="submit">
            Save settings
          </button>
          {message && <output>{message}</output>}
        </div>
      </form>
      <div className="data-tools">
        <h3>Your data</h3>
        <p>Stored on this device. Export a backup to keep it safe.</p>
        <button
          onClick={() => {
            const url = URL.createObjectURL(
              new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }),
            )
            const a = document.createElement('a')
            a.href = url
            a.download = 'focus-streak-backup.json'
            a.click()
            URL.revokeObjectURL(url)
          }}
        >
          Export data
        </button>
        <label className="file-button">
          Import data
          <input
            type="file"
            accept="application/json,.json"
            onChange={async (e) => {
              const file = e.target.files?.[0]
              if (!file) return
              try {
                const parsed = migrate(JSON.parse(await file.text()))
                if (window.confirm('Replace current data with this backup?')) {
                  onDataChange(parsed)
                  setDraft(parsed.settings)
                  setMessage('Backup imported.')
                }
              } catch {
                setMessage('Could not import this backup. Check the file and try again.')
              }
              e.target.value = ''
            }}
          />
        </label>
        <button
          className="danger-button"
          onClick={() => {
            if (window.confirm('Delete all Focus Streak data on this device?')) {
              const fresh = defaultData()
              onDataChange(fresh)
              setDraft(fresh.settings)
              setMessage('Data reset.')
            }
          }}
        >
          Reset all data
        </button>
      </div>
    </section>
  )
}
export function AppShell() {
  const [view, setView] = useState<'today' | 'history' | 'settings'>('today')
  const [loadError, setLoadError] = useState('')
  const [now] = useState(() => new Date())
  const [data, setData] = useState(() => {
    try {
      return load()
    } catch {
      return null
    }
  })
  useEffect(() => {
    if (!data) return
    try {
      save(data)
    } catch {
      window.setTimeout(() => setLoadError('Changes could not be saved on this device.'), 0)
    }
  }, [data])
  if (!data)
    return (
      <main className="fatal">
        <h1>Could not open your data</h1>
        <p>Your saved data could not be read. It has not been overwritten.</p>
      </main>
    )
  const updateData: Dispatch<SetStateAction<StoredData>> = (value) =>
    setData((current) =>
      current ? (typeof value === 'function' ? value(current) : value) : current,
    )
  const today = localDateISO(now)
  const sessions = data.sessions.filter(
    (s) => s.kind === 'focus' && s.completed && localDateISO(new Date(s.endedAt)) === today,
  )
  const total = sessions.reduce((n, s) => n + minutes(s), 0)
  const goal = data.settings.dailyGoal ?? 120
  return (
    <main className="app-shell">
      <header className="app-header">
        <a
          className="brand"
          href={import.meta.env.BASE_URL}
          aria-labelledby="brand-name"
          onClick={(event) => {
            event.preventDefault()
            setView('today')
          }}
        >
          <img
            className="brand-mark"
            src={`${import.meta.env.BASE_URL}logo.svg`}
            alt=""
            width={48}
            height={48}
          />
          <div>
            <h1 id="brand-name">Focus Streak</h1>
          </div>
        </a>
        <nav aria-label="Main navigation">
          {(['today', 'history', 'settings'] as const).map((v) => (
            <button
              key={v}
              aria-current={view === v ? 'page' : undefined}
              onClick={() => setView(v)}
            >
              {v[0]!.toUpperCase() + v.slice(1)}
            </button>
          ))}
        </nav>
        <ThemeToggle />
      </header>
      {loadError && (
        <p role="alert" className="error">
          {loadError}
        </p>
      )}
      <div className="page-intro">
        <div>
          {view === 'today' && (
            <p>
              {now.toLocaleDateString(undefined, {
                weekday: 'long',
                day: 'numeric',
                month: 'long',
              })}
            </p>
          )}
          <h2>{view === 'today' ? 'Today' : view === 'history' ? 'History' : 'Settings'}</h2>
        </div>
      </div>
      <div hidden={view !== 'today'}>
        <div className="workspace">
          <div className="workspace-main">
            <TimerPanel data={data} onDataChange={updateData} />
          </div>
          <aside className="workspace-side" aria-label="Daily planner">
            <section className="daily-summary" aria-label="Today’s progress">
              <div className="summary-label">
                <span className="summary-seed" aria-hidden="true" />
                <h2>Today</h2>
              </div>
              <div className="summary-goal">
                <div>
                  <strong>
                    {Math.round(total)} <span>/ {goal} min</span>
                  </strong>
                  <span>of focused time</span>
                </div>
                <progress aria-label="Daily focus goal" max={goal} value={Math.min(total, goal)} />
              </div>
              <p>
                <strong>{sessions.length}</strong> sessions
              </p>
              <p>
                <strong>
                  {
                    data.checkIns.filter(
                      (c) =>
                        c.date === today &&
                        data.habits.some((h) => h.id === c.habitId && !h.archivedAt),
                    ).length
                  }
                </strong>{' '}
                habits
              </p>
            </section>

            <Tasks data={data} onDataChange={updateData} />
            <HabitPanel data={data} onDataChange={updateData} />
          </aside>
        </div>
      </div>
      {view === 'history' && (
        <div className="history-view">
          <div className="section-heading">
            <div>
              <h2>Last seven days</h2>
              <p>Your check-ins and completed focus time.</p>
            </div>
          </div>
          <WeekGrid data={data} />
          {data.sessions.length === 0 && data.checkIns.length === 0 && (
            <button
              className="primary-button history-start"
              onClick={() => {
                setView('today')
                window.requestAnimationFrame(() =>
                  document.querySelector<HTMLButtonElement>('.timer-actions button')?.focus(),
                )
              }}
            >
              Start today’s focus
            </button>
          )}
          <section className="panel log-panel">
            <div className="section-heading">
              <div>
                <h2>Session log</h2>
                <p>Completed and skipped sessions.</p>
              </div>
            </div>
            {data.sessions.length === 0 ? (
              <p className="empty">Complete a session and it will appear here.</p>
            ) : (
              <ul>
                {[...data.sessions].reverse().map((s) => (
                  <li key={s.id}>
                    <div>
                      <strong>
                        {s.kind === 'focus'
                          ? 'Focus'
                          : s.kind === 'shortBreak'
                            ? 'Short break'
                            : 'Long break'}
                      </strong>
                      <span>
                        {s.taskTitle ||
                          (s.habitId ? data.habits.find((h) => h.id === s.habitId)?.name : '') ||
                          'No task linked'}
                      </span>
                    </div>
                    <div>
                      <strong>{Math.round(minutes(s))} min</strong>
                      <span>
                        {s.completed ? 'Completed' : 'Skipped'} ·{' '}
                        {new Date(s.endedAt).toLocaleDateString()},{' '}
                        {new Date(s.endedAt).toLocaleTimeString(undefined, {
                          hour: 'numeric',
                          minute: '2-digit',
                        })}
                      </span>
                    </div>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
      {view === 'settings' && <SettingsPanel data={data} onDataChange={updateData} />}
    </main>
  )
}
