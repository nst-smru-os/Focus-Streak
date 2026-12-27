# Storage

Focus Streak stores all data in the browser under the localStorage key `focus-streak:v1`.

The value is a `StoredData` object:

| Field | Shape |
| --- | --- |
| `version` | `1` |
| `habits` | `Habit[]` |
| `checkIns` | `CheckIn[]` |
| `sessions` | `FocusSession[]` |
| `settings` | `Settings` |
| `tasks` | `Task[]`, defaults to an empty list for older data |
| `activeTaskId` | Optional selected task ID |

`Habit` has `id`, `name`, `color` (`coral`, `mint`, `violet`, `amber`, `sky`, or `pink`), `createdAt` (ISO timestamp), and optional `archivedAt`.

`CheckIn` has `habitId` and `date`.

`FocusSession` has `id`, `kind` (`focus`, `shortBreak`, or `longBreak`), `startedAt`, `endedAt`, `completed`, and optional `habitId`, `taskTitle`, and `durationMinutes`. New sessions record duration separately so paused time does not inflate completed focus minutes. Older sessions fall back to their timestamps.

`Task` has `id`, `title`, `completed`, and optional `notes` (plain text, at most 250 characters). Older tasks without notes remain valid.

`Settings` has `focusMinutes` (default 25), `shortBreakMinutes` (default 5), `longBreakMinutes` (default 15), `longBreakEvery` (default 4), `theme` (`light`, `dark`, or `system`), and `sound` (default `true`).

Check-in dates are `YYYY-MM-DD`.

Settings also include `dailyGoal` (minutes, default 120), `autoStartBreaks`
and `autoStartFocus` (both default false). Missing settings receive defaults
when older version 1 data is loaded. Invalid stored data is reported without
silently overwriting it. Import validates the core record shapes; it is not a
complete schema validator. Active countdown state is not stored.
