import { createFileRoute, Outlet } from "@tanstack/react-router"

import { DocsNav } from "@/components/docs"

export const Route = createFileRoute("/_site/docs")({
  component: DocsLayout,
})

function DocsLayout() {
  return (
    <main className="mx-auto grid max-w-7xl items-start gap-8 px-4 py-8 sm:px-6 lg:grid-cols-[13rem_minmax(0,1fr)] lg:gap-12 lg:py-10">
      <DocsNav />
      <Outlet />
    </main>
  )
}
