import { createRootRoute, HeadContent, Link, Scripts } from "@tanstack/react-router"
import type { ReactNode } from "react"

import styles from "../styles.css?url"
import themeScript from "../theme.js?raw"

export const Route = createRootRoute({
  head: () => ({
    meta: [
      { charSet: "utf-8" },
      { name: "viewport", content: "width=device-width, initial-scale=1" },
      { title: "Pleat UI" },
      {
        name: "description",
        content: "Responsive tables for HTML, React and TanStack Table, with a headless layout engine.",
      },
    ],
    links: [
      { rel: "icon", type: "image/svg+xml", href: `${import.meta.env.BASE_URL}icon.svg` },
      { rel: "stylesheet", href: styles },
    ],
  }),
  shellComponent: RootDocument,
  notFoundComponent: () => (
    <main className="mx-auto max-w-3xl p-8">
      <h1 className="mb-4 text-2xl font-semibold">Page not found</h1>
      <Link to="/" className="underline">
        Return to the demo
      </Link>
    </main>
  ),
})

function RootDocument({ children }: { children: ReactNode }) {
  return (
    <html lang="en" suppressHydrationWarning>
      <head>
        {/* biome-ignore lint/security/noDangerouslySetInnerHtml: our own theme script, run before paint to avoid a flash */}
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
        <HeadContent />
      </head>
      <body className="antialiased">
        {children}
        <Scripts />
      </body>
    </html>
  )
}
