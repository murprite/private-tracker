import { useLayoutEffect, useRef, type ReactNode } from "react"
import { useQuery } from "@tanstack/react-query"
import { X } from "lucide-react"
import { Button } from "@/components/ui/button"
import { food } from "@/services/food"
import {
  format,
  localDay,
  excess,
  keys,
  metrics,
  modes,
  over,
  type Mode,
  type Nutrition,
} from "@/food/model"
import "./food.css"

export function useSettings() {
  return useQuery({ queryKey: ["settings"], queryFn: food.settings })
}
export function useDay(date: string) {
  return useQuery({
    queryKey: ["day", date],
    queryFn: () => food.day(date),
    refetchInterval: date === localDay() ? 10000 : false,
  })
}

export function Modal({
  title,
  children,
  close,
}: {
  title: string
  children: ReactNode
  close: () => void
}) {
  const ref = useRef<HTMLDialogElement>(null)
  useLayoutEffect(() => {
    const dialog = ref.current
    dialog?.showModal()
    return () => dialog?.close()
  }, [])
  return (
    <dialog
      ref={ref}
      aria-label={title}
      onCancel={(e) => {
        e.preventDefault()
        close()
      }}
    >
      <div className="flex items-center justify-between gap-2">
        <h2>{title}</h2>
        <Button
          type="button"
          aria-label="Закрыть"
          variant="ghost"
          onClick={close}
        >
          <X />
        </Button>
      </div>
      {children}
    </dialog>
  )
}

export function ModeSelect({
  mode,
  change,
}: {
  mode: Mode
  change: (mode: Mode) => void
}) {
  return (
    <label>
      Расчёт КБЖУ
      <select
        value={mode}
        onChange={(event) => change(event.target.value as Mode)}
      >
        {Object.entries(modes).map(([id, label]) => (
          <option key={id} value={id}>
            {label}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Numbers({
  value,
  optional = false,
}: {
  value: Nutrition
  optional?: boolean
}) {
  return (
    <div className="numbers">
      {keys.map((key) => (
        <label key={key}>
          {metrics[key]}
          <input
            type="number"
            inputMode="decimal"
            min="0"
            max="1000000"
            step="any"
            name={key}
            placeholder={optional ? "Без лимита" : "0"}
            required={!optional}
            defaultValue={optional ? value[key] || "" : value[key]}
          />
        </label>
      ))}
    </div>
  )
}
export function readNumbers(form: FormData): Nutrition {
  return {
    kcal: Number(form.get("kcal")),
    protein: Number(form.get("protein")),
    fat: Number(form.get("fat")),
    carbs: Number(form.get("carbs")),
  }
}

export function Totals({
  total,
  limits,
}: {
  total: Nutrition
  limits: Nutrition
}) {
  return (
    <div className="numbers totals">
      {keys.map((key) => (
        <div
          key={key}
          data-metric={key}
          className={over(total, limits, key) ? "exceeded" : ""}
        >
          <span>{metrics[key]}</span>
          <div>
            <strong>{format(total[key])}</strong>
            {limits[key] > 0 && <> / {format(limits[key])}</>}
          </div>
          {limits[key] > 0 && (
            <progress
              aria-label={metrics[key]}
              max={limits[key]}
              value={total[key]}
            />
          )}
          {over(total, limits, key) && (
            <small>Выше на {format(excess(total[key], limits[key]))}</small>
          )}
        </div>
      ))}
    </div>
  )
}
export function LoadState({ error }: { error: boolean }) {
  return (
    <p role="status">
      {error
        ? "Не удалось загрузить данные. Проверьте соединение."
        : "Загрузка…"}
    </p>
  )
}
