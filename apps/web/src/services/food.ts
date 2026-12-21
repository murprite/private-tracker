import type {
  Day,
  Entry,
  Product,
  Settings,
  Warning,
  Nutrition,
} from "@/food/model"

export interface FoodApi {
  products(): Promise<Product[]>
  saveProduct(value: Product): Promise<Product>
  settings(): Promise<Settings>
  saveSettings(value: Settings): Promise<Settings>
  month(month: string): Promise<Record<string, Nutrition>>
  day(date: string): Promise<Day>
  saveEntry(
    date: string,
    entry: Entry,
    confirmed: Warning | null,
  ): Promise<Warning | null>
  remove(date: string, id: number): Promise<void>
}

async function request<T>(
  path: string,
  method = "GET",
  body?: unknown,
): Promise<T> {
  const response = await fetch("/api/v1/" + path, {
    method,
    headers: body ? { "Content-Type": "application/json" } : {},
    body: JSON.stringify(body),
    cache: "no-store",
  })
  if (response.status === 409)
    throw new Error("Этот код уже есть в каталоге. Найдите товар по коду.")
  if (response.status === 400) throw new Error("Проверьте значения полей.")
  if (!response.ok)
    throw new Error("Не удалось выполнить запрос. Повторите попытку.")
  return response.json()
}
export const food: FoodApi = {
  products: () => request("products"),
  saveProduct: (value) => request("products", "PUT", value),
  settings: () => request("settings"),
  saveSettings: (value) => request("settings", "PUT", value),
  month: (month) => request("statistics/" + month),
  day: (date) => request("diary/" + date),
  saveEntry: (date, entry, confirmed) =>
    request("diary/" + date, "POST", { entry, confirmed }),
  remove: (date, id) => request("diary/" + date + "/" + id, "DELETE"),
}
