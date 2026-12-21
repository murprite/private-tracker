import { Sun, Moon, Monitor } from "lucide-react"
import { useState } from "react"
import { Button } from "@/components/ui/button"

const themes = [
  ["light", "Светлая", Sun],
  ["dark", "Тёмная", Moon],
  ["system", "Системная", Monitor],
] as const
type Theme = (typeof themes)[number][0]

function initialTheme(): Theme {
  try {
    return (
      themes.find(([id]) => id === localStorage.getItem("theme"))?.[0] ??
      "system"
    )
  } catch {
    return "system"
  }
}

document.documentElement.dataset.theme = initialTheme()

export function ThemePicker() {
  const [theme, setTheme] = useState<Theme>(
    () =>
      themes.find(
        ([id]) => id === document.documentElement.dataset.theme,
      )?.[0] ?? "system",
  )
  function select(next: Theme) {
    setTheme(next)
    document.documentElement.setAttribute("data-theme", next)
    try {
      localStorage.setItem("theme", next)
    } catch {
      /* Storage may be disabled. */
    }
  }
  return (
    <div
      role="group"
      aria-label="Тема оформления"
      className="flex flex-col rounded-xl bg-muted p-1 sm:flex-row"
    >
      {themes.map(([id, label, Icon]) => (
        <Button
          key={id}
          variant="ghost"
          className="h-11 w-auto px-4"
          title={label + " тема"}
          aria-label={label + " тема"}
          aria-pressed={theme === id}
          onClick={() => select(id)}
        >
          <Icon /> {label}
        </Button>
      ))}
    </div>
  )
}
