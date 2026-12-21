export function readOrder(raw: string | null, ids: string[]): string[] {
  if (!raw) return ids
  try {
    const saved: unknown = JSON.parse(raw)
    if (!Array.isArray(saved)) return ids
    const known = saved.filter(
      (id: unknown): id is string => typeof id === "string" && ids.includes(id),
    )
    return [...new Set([...known, ...ids])]
  } catch {
    return ids
  }
}

export function swap(order: string[], a: string, b: string) {
  return order.map((id) => (id === a ? b : id === b ? a : id))
}
