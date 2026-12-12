import type { Settings, StoredData } from '@/types'
const STORAGE_KEY = 'focus-streak:v1'
export function createId(): string {
  return crypto.randomUUID()
}
export function defaultData(): StoredData {
  return {
    version: 1,
    habits: [],
    checkIns: [],
    sessions: [],
    settings: defaultSettings(),
    tasks: [],
  }
}
export function load(): StoredData {
  const raw = localStorage.getItem(STORAGE_KEY)
  if (raw === null) return defaultData()
  try {
    return migrate(JSON.parse(raw))
  } catch {
    throw new Error('Your saved data could not be read. It has not been overwritten.')
  }
}
export function save(data: StoredData): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(data))
}
export function migrate(raw: unknown): StoredData {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('Invalid data')
  const incoming = raw as Partial<StoredData>
  if (
    incoming.version !== 1 ||
    !Array.isArray(incoming.habits) ||
    !Array.isArray(incoming.checkIns) ||
    !Array.isArray(incoming.sessions)
  )
    throw new Error('Invalid data')
  const validRecord = (value: unknown): value is Record<string, unknown> =>
    !!value && typeof value === 'object' && !Array.isArray(value)
  const validText = (value: unknown) => typeof value === 'string' && value.length > 0
  if (
    !incoming.habits.every(
      (h) =>
        validRecord(h) &&
        validText(h.id) &&
        validText(h.name) &&
        ['coral', 'mint', 'violet', 'amber', 'sky', 'pink'].includes(String(h.color)) &&
        validText(h.createdAt),
    ) ||
    !incoming.checkIns.every(
      (c) =>
        validRecord(c) &&
        validText(c.habitId) &&
        typeof c.date === 'string' &&
        /^\d{4}-\d{2}-\d{2}$/.test(c.date),
    ) ||
    !incoming.sessions.every(
      (s) =>
        validRecord(s) &&
        validText(s.id) &&
        ['focus', 'shortBreak', 'longBreak'].includes(String(s.kind)) &&
        typeof s.completed === 'boolean' &&
        typeof s.startedAt === 'string' &&
        Number.isFinite(Date.parse(s.startedAt)) &&
        typeof s.endedAt === 'string' &&
        Number.isFinite(Date.parse(s.endedAt)) &&
        (s.durationMinutes === undefined ||
          (typeof s.durationMinutes === 'number' &&
            Number.isFinite(s.durationMinutes) &&
            s.durationMinutes >= 0)),
    ) ||
    (incoming.tasks !== undefined &&
      (!Array.isArray(incoming.tasks) ||
        !incoming.tasks.every(
          (t) =>
            validRecord(t) &&
            validText(t.id) &&
            validText(t.title) &&
            typeof t.completed === 'boolean',
        )))
  )
    throw new Error('Invalid records')
  const settings = { ...defaultSettings(), ...incoming.settings }
  for (const key of [
    'focusMinutes',
    'shortBreakMinutes',
    'longBreakMinutes',
    'longBreakEvery',
    'dailyGoal',
  ] as const) {
    if (typeof settings[key] !== 'number' || !Number.isFinite(settings[key]) || settings[key]! <= 0)
      throw new Error('Invalid settings')
  }
  if (incoming.tasks !== undefined && !Array.isArray(incoming.tasks))
    throw new Error('Invalid tasks')
  const lastExportedAt =
    typeof incoming.lastExportedAt === 'string' &&
    incoming.lastExportedAt.length > 0 &&
    Number.isFinite(Date.parse(incoming.lastExportedAt))
      ? incoming.lastExportedAt
      : undefined
  return {
    ...incoming,
    version: 1,
    habits: incoming.habits,
    checkIns: incoming.checkIns,
    sessions: incoming.sessions,
    settings,
    tasks: incoming.tasks ?? [],
    lastExportedAt,
  }
}
function defaultSettings(): Settings {
  return {
    focusMinutes: 25,
    shortBreakMinutes: 5,
    longBreakMinutes: 15,
    longBreakEvery: 4,
    theme: 'system',
    sound: true,
    dailyGoal: 120,
    autoStartBreaks: false,
    autoStartFocus: false,
  }
}
