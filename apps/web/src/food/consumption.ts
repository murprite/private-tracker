import { amount, type Entry, type Metric } from "@/food/model"

export function hourlyConsumption(entries: Entry[], metric: Metric) {
  const hours = Array<number>(24).fill(0)
  let untimed = 0
  for (const entry of entries) {
    const value = Math.round(amount(entry.product, entry.quantity, metric) * 10)
    if (entry.time) hours[Number(entry.time.slice(0, 2))] += value
    else untimed += value
  }
  return { hours: hours.map((tenths) => tenths / 10), untimed: untimed / 10 }
}
