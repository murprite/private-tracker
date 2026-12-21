import { Component, StrictMode, type ReactNode } from "react"
import { createRoot } from "react-dom/client"
import { BrowserRouter } from "react-router"
import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { App } from "@/App"
import { Button } from "@/components/ui/button"
import "@fontsource-variable/manrope"
import "@/styles.css"

class ErrorBoundary extends Component<{ children: ReactNode }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  render() {
    if (this.state.failed)
      return (
        <main className="grid min-h-screen place-content-center gap-5">
          <h1>Не удалось открыть приложение</h1>
          <Button onClick={() => location.reload()}>Перезагрузить</Button>
        </main>
      )
    return this.props.children
  }
}
const client = new QueryClient()
const root = document.getElementById("root")
if (!root) throw new Error("Missing root")
createRoot(root).render(
  <StrictMode>
    <ErrorBoundary>
      <QueryClientProvider client={client}>
        <BrowserRouter>
          <App />
        </BrowserRouter>
      </QueryClientProvider>
    </ErrorBoundary>
  </StrictMode>,
)
