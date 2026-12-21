import { it, expect } from "vitest"
import { moveMonth, datesOfMonth, summarize } from "@/food/month"
it("handles year boundaries and leap years", () => {
  expect(moveMonth("2026-01", -1)).toBe("2025-12")
  expect(datesOfMonth("2024-02")).toHaveLength(29)
  expect(datesOfMonth("2026-02")).toHaveLength(28)
})
it("counts recorded dates including zero but excludes gaps", () => {
  const days = datesOfMonth("2026-02")
  const row = { kcal: 0, protein: 0.1, fat: 0.2, carbs: 0.3 }
  const data = { [days[1]]: row, [days[2]]: row, [days[4]]: row }
  const result = summarize(data, days.slice(0, 4))
  expect(result.count).toBe(2)
  expect(result.total).toEqual({ kcal: 0, protein: 0.2, fat: 0.4, carbs: 0.6 })
})
