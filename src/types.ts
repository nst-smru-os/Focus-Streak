export type HabitColor = 'coral' | 'mint' | 'violet' | 'amber' | 'sky' | 'pink'
export type Habit = {
  id: string
  name: string
  color: HabitColor
  createdAt: string
  archivedAt?: string
}
export type CheckIn = { habitId: string; date: string }
export type SessionKind = 'focus' | 'shortBreak' | 'longBreak'
export type FocusSession = {
  id: string
  kind: SessionKind
  startedAt: string
  endedAt: string
  completed: boolean
  habitId?: string
  taskTitle?: string
  durationMinutes?: number
}
export type Task = { id: string; title: string; completed: boolean }
export type Settings = {
  focusMinutes: number
  shortBreakMinutes: number
  longBreakMinutes: number
  longBreakEvery: number
  theme: 'light' | 'dark' | 'system'
  sound: boolean
  dailyGoal?: number
  autoStartBreaks?: boolean
  autoStartFocus?: boolean
}
export type StoredData = {
  version: 1
  habits: Habit[]
  checkIns: CheckIn[]
  sessions: FocusSession[]
  settings: Settings
  tasks?: Task[]
  activeTaskId?: string
  lastExportedAt?: string
}
