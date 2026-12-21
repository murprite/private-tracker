import { it, expect } from "vitest"
import {
  format,
  formatQuantity,
  ceilTenth,
  excess,
  amount,
  newProduct,
  perHundred,
  shiftDay,
  over,
} from "@/food/model"
const nutrition = { kcal: 80, protein: 7, fat: 2, carbs: 3 }
it("preserves portion totals after normalization", () => {
  const product = { ...newProduct("manual"), basis: 40, nutrition }
  expect(amount(product, 60, "kcal")).toBe(120)
  expect(
    amount(
      { ...newProduct("hundred"), nutrition: perHundred(nutrition, 40) },
      60,
      "kcal",
    ),
  ).toBe(120)
})
it("supports fractional units and optional limits", () => {
  expect(amount({ ...newProduct("unit"), nutrition }, 1.5, "protein")).toBe(
    10.5,
  )
  expect(over(nutrition, { ...nutrition, kcal: 0 }, "kcal")).toBe(false)
  expect(over(nutrition, nutrition, "fat")).toBe(false)
  expect(over(nutrition, { ...nutrition, carbs: 2 }, "carbs")).toBe(true)
})
it("uses the local calendar across month boundaries", () => {
  expect(shiftDay("2024-03-01", -1)).toBe("2024-02-29")
  expect(shiftDay("2026-12-31", 1)).toBe("2027-01-01")
})

it("rounds positive nutrients upward once and leaves exact tenths intact", () => {
  expect(ceilTenth(0)).toBe(0)
  expect(ceilTenth(0.00001)).toBe(0.1)
  expect(ceilTenth(1.201)).toBe(1.3)
  expect(ceilTenth(0.1 + 0.2)).toBe(0.3)
  expect(format(10)).toBe("10,0")
  expect(format(1.001)).toBe("1,1")
  expect(formatQuantity(1.234)).toBe("1,234")
  expect(excess(2000.2, 2000.1)).toBe(0.1)
  const product = {
    ...newProduct("hundred"),
    nutrition: perHundred({ ...nutrition, kcal: 1 }, 3),
  }
  expect(amount(product, 3, "kcal")).toBe(1)
})
