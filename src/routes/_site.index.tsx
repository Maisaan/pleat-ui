import { createFileRoute } from "@tanstack/react-router"

import { PleatTablePlayground } from "@/components/playground/playground"

export const Route = createFileRoute("/_site/")({
  head: () => ({ meta: [{ title: "Table demo · Pleat UI" }] }),
  component: DemoPage,
})

function DemoPage() {
  return (
    <main className="lg:h-[calc(100dvh-4rem)]">
      <PleatTablePlayground />
    </main>
  )
}
