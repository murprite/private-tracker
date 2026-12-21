import { keys, type Nutrition } from "@/food/model"

export type MonthData = Record<string, Nutrition>
export function datesOfMonth(month: string) {
  const last = new Date(month + "-01T12:00")
  last.setMonth(last.getMonth() + 1, 0)
  return Array.from(
    { length: last.getDate() },
    (_, i) => month + "-" + String(i + 1).padStart(2, "0"),
  )
}
export function moveMonth(month: string, delta: number) {
  const first = new Date(month + "-01T12:00")
  first.setMonth(first.getMonth() + delta)
  return (
    String(first.getFullYear()).padStart(4, "0") +
    "-" +
    String(first.getMonth() + 1).padStart(2, "0")
  )
}
export function summarize(data: MonthData, dates: string[]) {
  const total: Nutrition = { kcal: 0, protein: 0, fat: 0, carbs: 0 }
  let count = 0
  for (const date of dates) {
    const day = data[date]
    if (!day) continue
    count++
    for (const key of keys) total[key] += Math.round(day[key] * 10)
  }
  for (const key of keys) total[key] /= 10
  return { total, count }
}
export function dateLabel(date: string) {
  return new Date(date + "T12:00").toLocaleDateString("ru-RU", {
    day: "numeric",
    month: "long",
  })
}
export function monthLabel(month: string) {
  return new Date(month + "-01T12:00").toLocaleDateString("ru-RU", {
    month: "long",
    year: "numeric",
  })
}
