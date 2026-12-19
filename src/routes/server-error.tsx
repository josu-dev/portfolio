import { createFileRoute } from "@tanstack/react-router"
import { createServerFn } from "@tanstack/react-start"

const triggerServerError = createServerFn({ method: "GET" }).handler(() => {
  throw new Error(
    "HTTP 500 · Error simulado en el servidor para probar la vista de recuperación.",
  )
})

export const Route = createFileRoute("/server-error")({
  preload: false,
  staleTime: 0,
  gcTime: 0,
  loader: async () => {
    await triggerServerError()
    return null
  },
  component: () => null,
})
