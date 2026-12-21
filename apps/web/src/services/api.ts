export interface SystemApi {
  checkReady(signal: AbortSignal): Promise<void>
}

export function httpApi(request: typeof fetch): SystemApi {
  return {
    async checkReady(signal) {
      const response = await request("/api/v1/ready", {
        signal,
        cache: "no-store",
      })
      if (!response.ok) throw new Error("Server unavailable")
      const body: unknown = await response.json()
      if (
        typeof body !== "object" ||
        body === null ||
        !("status" in body) ||
        body.status !== "ready"
      )
        throw new Error("Invalid readiness response")
    },
  }
}
export const api = httpApi(fetch)
