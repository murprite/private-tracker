import { it, expect } from "vitest"
import { newProduct } from "@/food/model"
import { hourlyConsumption } from "@/food/consumption"

it("groups portions by local hour without inventing timestamps", () => {
  const product = newProduct("hundred")
  product.nutrition.kcal = 200
  const entry = { product, id: null, quantity: 50 }
  const { hours, untimed } = hourlyConsumption(
    [
      { ...entry, time: "00:01" },
      { ...entry, time: "00:55" },
      { ...entry, time: "23:59" },
      entry,
    ],
    "kcal",
  )
  expect(hours).toHaveLength(24)
  expect(hours[0]).toBe(200)
  expect(hours[23]).toBe(100)
  expect(untimed).toBe(100)
})
