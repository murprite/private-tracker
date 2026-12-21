import { ChartColumn, ChartSpline } from "lucide-react"
import { useState } from "react"

export function useChartMode(key: string) {
  const [curve, setCurve] = useState(() => {
    try {
      return localStorage.getItem(key) === "curve"
    } catch {
      return false
    }
  })
  function choose(next: boolean) {
    setCurve(next)
    try {
      localStorage.setItem(key, next ? "curve" : "bars")
    } catch {
      /* Storage may be disabled. */
    }
  }
  const toggle = (
    <div role="group" aria-label="Вид графика" className="chart-mode">
      <button
        aria-pressed={!curve}
        aria-label="Столбцы"
        title="Столбцы"
        onClick={() => choose(false)}
      >
        <ChartColumn size={18} />
      </button>
      <button
        aria-pressed={curve}
        aria-label="Кривая"
        title="Кривая"
        onClick={() => choose(true)}
      >
        <ChartSpline size={18} />
      </button>
    </div>
  )
  return { curve, toggle }
}

export function Curve({
  values,
  scale,
}: {
  values: (number | undefined)[]
  scale: number
}) {
  const step = 100 / values.length
  const points = values.flatMap((v, i) =>
    v === undefined
      ? []
      : [{ x: step * (i + 0.5), y: 100 - (v / scale) * 100, i }],
  )
  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      aria-hidden="true"
      className="curve"
    >
      {points.slice(1).map((point, index) => {
        const prev = points[index]
        const mid = (prev.x + point.x) / 2
        return (
          <path
            key={point.i}
            vectorEffect="non-scaling-stroke"
            strokeDasharray={point.i > prev.i + 1 ? "4 5" : undefined}
            d={`M${prev.x} ${prev.y} C${mid} ${prev.y} ${mid} ${point.y} ${point.x} ${point.y}`}
          />
        )
      })}
    </svg>
  )
}
