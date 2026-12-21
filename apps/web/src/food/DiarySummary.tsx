import { Curve, useChartMode } from "@/food/ChartMode"
import { useState } from "react"
import { Link } from "react-router"
import {
  format,
  excess,
  keys,
  metrics,
  over,
  type Entry,
  type Metric,
  type Nutrition,
} from "@/food/model"
import { hourlyConsumption } from "@/food/consumption"

const labels = {
  kcal: "Калории",
  protein: "Белки",
  fat: "Жиры",
  carbs: "Углеводы",
}

export function DiaryBars({
  total,
  limits,
}: {
  total?: Nutrition
  limits?: Nutrition
}) {
  return (
    <div className="diary-bars">
      {keys.map((key) => {
        const value = total?.[key] ?? 0
        const limit = limits?.[key] ?? 0
        const suffix = key === "kcal" ? "ккал" : "г"
        const exceeded = total && limits && over(total, limits, key)
        return (
          <div key={key} data-metric={key}>
            <div className="bar-caption">
              <span>
                <i />
                {labels[key]}
              </span>
              {total && limits ? (
                <span>
                  <strong>{format(value)}</strong>
                  {limit > 0 ? " / " + format(limit) : ""} {suffix}
                </span>
              ) : (
                <span className="diary-placeholder" />
              )}
            </div>
            {limit > 0 ? (
              <progress
                aria-label={labels[key]}
                value={Math.min(value, limit)}
                max={limit}
                aria-valuetext={
                  format(value) + " из " + format(limit) + " " + suffix
                }
              />
            ) : (
              <div className="empty-track" />
            )}
            {exceeded && (
              <small>
                Выше нормы на {format(excess(value, limit))} {suffix}
              </small>
            )}
          </div>
        )
      })}
      {limits && keys.some((k) => !limits[k]) && (
        <Link className="text-sm font-semibold text-primary" to="/settings">
          Настроить дневные нормы
        </Link>
      )}
    </div>
  )
}

function hourLabel(hour: number) {
  return String(hour).padStart(2, "0") + ":00"
}
export function ConsumptionChart({ entries }: { entries?: Entry[] }) {
  const { curve, toggle } = useChartMode("hourly-chart")
  const [metric, setMetric] = useState<Metric>("kcal")
  const { hours, untimed } = hourlyConsumption(entries ?? [], metric)
  const peak = Math.max(...hours)
  const scale = peak > 0 ? Math.ceil(peak * 5) / 5 : 1
  const suffix = metric === "kcal" ? "ккал" : "г"
  const [selected, setSelected] = useState<number | null>(null)
  return (
    <section className="panel consumption" data-metric={metric}>
      <div className="module-title">
        <h2>По часам</h2>
        <div className="flex items-center gap-2">
          {toggle}
          <select
            aria-label="Показатель графика"
            value={metric}
            onChange={(e) => {
              setSelected(null)
              setMetric(e.target.value as Metric)
            }}
          >
            {keys.map((k) => (
              <option key={k} value={k}>
                {metrics[k]}
              </option>
            ))}
          </select>
        </div>
      </div>
      {!entries ? (
        <div className="diary-placeholder plot-loader" />
      ) : (
        <>
          <div className="plot-caption" aria-live="polite">
            {selected === null
              ? "Потребление за день, " + suffix
              : hourLabel(selected) +
                " – " +
                hourLabel(selected + 1) +
                " · " +
                format(hours[selected]) +
                " " +
                suffix}
          </div>
          <div className="plot">
            <div className="axis">
              {[scale, scale / 2, 0].map((v) => (
                <span key={v}>{peak ? format(v) : ""}</span>
              ))}
            </div>
            <div className="plot-area" data-curve={curve}>
              {curve && peak > 0 && <Curve values={hours} scale={scale} />}
              {hours.map((value, hour) =>
                value > 0 || (curve && peak > 0) ? (
                  <button
                    type="button"
                    key={hour}
                    aria-label={
                      hourLabel(hour) + " · " + format(value) + " " + suffix
                    }
                    aria-pressed={selected === hour}
                    onClick={() => setSelected(selected === hour ? null : hour)}
                  >
                    <span style={{ height: (value / scale) * 100 + "%" }} />
                  </button>
                ) : (
                  <span key={hour} />
                ),
              )}
              {!peak && <span className="plot-empty">Нет данных по часам</span>}
              <div className="ticks">
                {["00", "06", "12", "18", "24"].map((t) => (
                  <span key={t}>{t}</span>
                ))}
              </div>
            </div>
          </div>
          {entries.some((e) => !e.time) && (
            <p>
              Без времени · {format(untimed)} {suffix}
            </p>
          )}
        </>
      )}
    </section>
  )
}
