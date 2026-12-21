import { useQuery } from "@tanstack/react-query"
import { api } from "@/services/api"
import { RefreshCw } from "lucide-react"

export function Connection() {
  const { isError, refetch, isFetching } = useQuery({
    queryKey: ["ready"],
    queryFn: ({ signal }) =>
      api
        .checkReady(AbortSignal.any([signal, AbortSignal.timeout(6000)]))
        .then(() => true),
    retry: false,
    refetchInterval: 30000,
    networkMode: "always",
  })
  if (!isError) return null
  return (
    <div role="status" className="connection">
      {isFetching ? "Проверка связи…" : "Нет связи с сервером"}
      <button
        aria-label="Повторить проверку"
        disabled={isFetching}
        className="p-3"
        onClick={() => void refetch()}
      >
        <RefreshCw size={17} />
      </button>
    </div>
  )
}
