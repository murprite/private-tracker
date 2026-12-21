import { ChevronLeft, ChevronRight } from "lucide-react"
import { Button } from "@/components/ui/button"
import { dateLabel, monthLabel, moveMonth, type MonthData } from "@/food/month"

const weekdays = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"]
interface Props {
  today: string
  dates: string[]
  data: MonthData
  selected: string[]
  select: (day: string) => void
  go: (day: string) => void
  multiple: boolean
  toggle: () => void
}
export function Calendar({
  today,
  dates,
  data,
  selected,
  select,
  go,
  multiple,
  toggle,
}: Props) {
  const month = dates[0].slice(0, 7)
  const startColumn = ((new Date(dates[0] + "T12:00").getDay() + 6) % 7) + 1
  function move(delta: number) {
    const next = moveMonth(month, delta)
    go(next === today.slice(0, 7) ? today : next + "-01")
  }
  return (
    <section className="calendar" aria-label="Календарь">
      <div className="flex items-center">
        <h2 aria-live="polite">{monthLabel(month)}</h2>
        <Button
          variant="ghost"
          disabled={month === "0001-01"}
          aria-label="Предыдущий месяц"
          onClick={() => move(-1)}
        >
          <ChevronLeft />
        </Button>
        <Button
          variant="ghost"
          disabled={month === "9999-12"}
          aria-label="Следующий месяц"
          onClick={() => move(1)}
        >
          <ChevronRight />
        </Button>
      </div>
      <div className="days">
        {weekdays.map((d) => (
          <span key={d}>{d}</span>
        ))}
        {dates.map((day, i) => (
          <button
            key={day}
            type="button"
            style={i === 0 ? { gridColumnStart: startColumn } : undefined}
            aria-label={dateLabel(day) + (data[day] ? ", есть записи" : "")}
            aria-current={day === today ? "date" : undefined}
            aria-pressed={selected.includes(day)}
            data-recorded={!!data[day]}
            onClick={() => select(day)}
          >
            {i + 1}
          </button>
        ))}
      </div>
      <div className="calendar-footer">
        <button aria-pressed={multiple} onClick={toggle}>
          Несколько дат
        </button>
        <button
          disabled={selected.length === 1 && selected[0] === today && !multiple}
          onClick={() => go(today)}
        >
          Сегодня
        </button>
      </div>
    </section>
  )
}
