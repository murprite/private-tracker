import { useState } from "react"
import { format, keys, metrics, type Metric } from "@/food/model"
import { dateLabel, monthLabel, summarize, type MonthData } from "@/food/month"
import { Curve, useChartMode } from "@/food/ChartMode"

interface Props {
  dates: string[]
  selected: string[]
  select: (date: string) => void
  data?: MonthData
  failed: boolean
}
export function MonthStats({ dates, selected, select, data, failed }: Props) {
  const [metric, setMetric] = useState<Metric>("kcal")
  const { curve, toggle } = useChartMode("monthly-chart")
  const month = summarize(data ?? {}, dates)
  const subset = summarize(data ?? {}, selected)
  const values = dates.map((day) => data?.[day]?.[metric])
  const peak = Math.max(0, ...values.map((v) => v ?? 0))
  const scale = peak ? Math.ceil(peak * 5) / 5 : 1
  const suffix = metric === "kcal" ? "ккал" : "г"
  const selection =
    selected.length === 1
      ? dateLabel(selected[0])
      : "Выбрано дат: " + selected.length
  return (
    <section className="panel month-stats" data-metric={metric}>
      <div className="module-title">
        <h2>Итоги за {monthLabel(dates[0].slice(0, 7))}</h2>
        {toggle}
      </div>
      {failed ? (
        <p role="alert">Не удалось загрузить статистику</p>
      ) : !data ? (
        <div className="diary-placeholder plot-loader" />
      ) : (
        <>
          <div
            className="month-metrics"
            role="group"
            aria-label="Показатель за месяц"
          >
            {keys.map((k) => (
              <button
                key={k}
                data-metric={k}
                aria-pressed={metric === k}
                onClick={() => setMetric(k)}
              >
                <span>
                  <i />
                  {metrics[k]}
                </span>
                <strong>{month.count ? format(month.total[k]) : "—"}</strong>
              </button>
            ))}
          </div>
          <div className="month-facts">
            <span>Дней с записями · {month.count}</span>
            {month.count > 0 && (
              <span>
                В среднем за день с записями ·{" "}
                {format(month.total[metric] / month.count)} {suffix}
              </span>
            )}
          </div>
          <div className="plot">
            <div className="axis">
              {[scale, scale / 2, 0].map((value) => (
                <span key={value}>{month.count ? format(value) : ""}</span>
              ))}
            </div>
            <div
              className="plot-area monthly-plot"
              data-curve={curve}
              style={{
                gridTemplateColumns:
                  "repeat(" + dates.length + ", minmax(0, 1fr))",
              }}
            >
              {curve && <Curve values={values} scale={scale} />}
              {dates.map((day, i) => {
                const value = values[i]
                const label =
                  dateLabel(day) +
                  " · " +
                  (value === undefined
                    ? "Нет записей"
                    : format(value) + " " + suffix)
                return (
                  <button
                    key={day}
                    aria-pressed={selected.includes(day)}
                    aria-label={label}
                    title={label}
                    onClick={() => select(day)}
                  >
                    {value !== undefined && (
                      <span style={{ height: (value / scale) * 100 + "%" }} />
                    )}
                    {(i === 0 ||
                      i === dates.length - 1 ||
                      [4, 9, 14, 19, 24].includes(i)) && <small>{i + 1}</small>}
                  </button>
                )
              })}
              {!month.count && (
                <span className="plot-empty">За этот месяц записей нет</span>
              )}
            </div>
          </div>
          <div className="selection-summary" aria-live="polite">
            <strong>{selection}</strong>
            {subset.count
              ? format(subset.total[metric]) + " " + suffix
              : "Нет записей"}
            {selected.length > 1 && (
              <span>{selected.slice().sort().map(dateLabel).join(", ")}</span>
            )}
          </div>
        </>
      )}
    </section>
  )
}
