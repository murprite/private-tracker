import { it, expect } from "vitest"
import { readOrder, swap } from "@/lib/order"
const ids = ["summary", "records", "chart"]
it("keeps other slots stable and persists by module id", () => {
  const moved = swap(ids, "summary", "chart")
  expect(readOrder(JSON.stringify(moved), ids)).toEqual([
    "chart",
    "records",
    "summary",
  ])
  expect(swap(moved, "summary", "chart")).toEqual(ids)
})
it("ignores missing and duplicate ids and adds new modules", () => {
  expect(readOrder('["chart","old","chart"]', ids)).toEqual([
    "chart",
    "summary",
    "records",
  ])
  expect(readOrder("bad", ids)).toEqual(ids)
})
