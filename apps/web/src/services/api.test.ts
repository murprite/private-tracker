import { it, expect } from "vitest"
import { httpApi } from "@/services/api"
const signal = new AbortController().signal
it("checks readiness with cancellation", async () => {
  const api = httpApi(async (url, init) => {
    expect(url).toBe("/api/v1/ready")
    expect(init?.signal).toBe(signal)
    return Response.json({ status: "ready" })
  })
  await expect(api.checkReady(signal)).resolves.toBeUndefined()
})
it.each([
  Response.json({ status: "ok" }),
  new Response(null, { status: 503 }),
  new Response("<html>"),
])("rejects unavailable or invalid responses", async (response) => {
  await expect(
    httpApi(async () => response).checkReady(signal),
  ).rejects.toThrow()
})
