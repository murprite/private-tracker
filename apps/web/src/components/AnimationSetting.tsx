import { useState } from "react"

function enabled() {
  try {
    return localStorage.getItem("animations") !== "off"
  } catch {
    return true
  }
}

function apply(value: boolean) {
  document.documentElement.dataset.animations = value ? "on" : "off"
}
apply(enabled())

export function AnimationSetting() {
  const [active, setActive] = useState(
    () => document.documentElement.dataset.animations !== "off",
  )
  return (
    <label className="motion-option">
      <span>Анимации интерфейса</span>
      <input
        type="checkbox"
        role="switch"
        checked={active}
        onChange={(event) => {
          const checked = event.target.checked
          setActive(checked)
          apply(checked)
          try {
            localStorage.setItem("animations", checked ? "on" : "off")
          } catch {
            /* Keep the preference for this session. */
          }
        }}
      />
    </label>
  )
}
