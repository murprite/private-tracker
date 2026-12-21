export const metrics = {
  kcal: "Ккал",
  protein: "Белки, г",
  fat: "Жиры, г",
  carbs: "Углеводы, г",
}
export type Metric = keyof typeof metrics
export const keys = Object.keys(metrics) as Metric[]
export type Nutrition = Record<Metric, number>
export const modes = {
  manual: "Свой вес",
  hundred: "На 100 г",
  unit: "На 1 шт.",
}
export type Mode = keyof typeof modes
export interface Settings {
  mode: Mode
  limits: Nutrition
}
export interface Product {
  id: number | null
  name: string
  preview?: string
  code: string
  mode: Mode
  basis: number
  nutrition: Nutrition
}
export interface Entry {
  id: number | null
  product: Product
  time?: string | null
  quantity: number
}
export interface Day {
  entries: Entry[]
  total: Nutrition
}
export interface Warning {
  total: Nutrition
  limits: Nutrition
}

export function localDay(date = new Date()) {
  return [
    date.getFullYear(),
    String(date.getMonth() + 1).padStart(2, "0"),
    String(date.getDate()).padStart(2, "0"),
  ].join("-")
}
export function shiftDay(day: string, difference: number) {
  const date = new Date(day + "T12:00")
  date.setDate(date.getDate() + difference)
  return localDay(date)
}
export function unit(product: Product) {
  return product.mode === "unit" ? "шт." : "г"
}
export function formatQuantity(value: number) {
  return value.toLocaleString("ru-RU", { maximumFractionDigits: 3 })
}
const nutrientFormat = new Intl.NumberFormat("ru-RU", {
  minimumFractionDigits: 1,
  maximumFractionDigits: 1,
})

// Keep exact tenths stable after floating-point multiplication, as in the Rust domain.
export function ceilTenth(value: number) {
  const scaled = value * 10
  const nearest = Math.round(scaled)
  return (
    (Math.abs(scaled - nearest) <= Math.abs(scaled) * Number.EPSILON * 4
      ? nearest
      : Math.ceil(scaled)) / 10
  )
}
export function format(value: number) {
  return nutrientFormat.format(ceilTenth(value))
}
export function excess(value: number, limit: number) {
  return (Math.round(value * 10) - Math.round(limit * 10)) / 10
}
export function amount(product: Product, quantity: number, key: Metric) {
  return ceilTenth(product.nutrition[key] * (quantity / product.basis))
}
export function over(total: Nutrition, limits: Nutrition, key: Metric) {
  return limits[key] > 0 && total[key] > limits[key] + 1e-8
}
export function newProduct(mode: Mode, code = ""): Product {
  return {
    id: null,
    name: "",
    code,
    mode,
    basis: mode === "unit" ? 1 : 100,
    nutrition: { kcal: 0, protein: 0, fat: 0, carbs: 0 },
  }
}
export function perHundred(values: Nutrition, grams: number): Nutrition {
  const ratio = 100 / grams
  return {
    kcal: values.kcal * ratio,
    protein: values.protein * ratio,
    fat: values.fat * ratio,
    carbs: values.carbs * ratio,
  }
}
