import { Monitor, Moon, Sun } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Button } from '@/components/ui/button'
import { applyTheme, readTheme, type ThemeChoice } from '@/lib/theme'

const options = [
  { choice: 'light', label: 'Light', icon: Sun },
  { choice: 'dark', label: 'Dark', icon: Moon },
  { choice: 'system', label: 'System', icon: Monitor },
] as const

export function ThemeToggle() {
  const [theme, setTheme] = useState<ThemeChoice>(() => readTheme())

  useEffect(() => {
    applyTheme(theme)
    if (theme !== 'system') return
    const media = window.matchMedia('(prefers-color-scheme: dark)')
    const update = () => applyTheme('system')
    media.addEventListener?.('change', update)
    return () => media.removeEventListener?.('change', update)
  }, [theme])

  return (
    <fieldset className="inline-flex items-center rounded-lg border border-border p-0.5">
      <legend className="sr-only">Theme</legend>
      {options.map(({ choice, label, icon: Icon }) => {
        const selected = theme === choice
        return (
          <Button
            key={choice}
            type="button"
            aria-pressed={selected}
            aria-label={label}
            variant={selected ? 'secondary' : 'ghost'}
            size="icon-sm"
            onClick={() => setTheme(choice)}
          >
            <Icon aria-hidden="true" />
          </Button>
        )
      })}
    </fieldset>
  )
}
