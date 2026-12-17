import { createFileRoute, Link, Navigate } from "@tanstack/react-router"

export const Route = createFileRoute("/pagination")({
  component: PaginationRedirect,
})

// Keep old bookmarks working on static hosts without server redirects.
function PaginationRedirect() {
  return (
    <>
      <Navigate to="/docs/" hash="pagination" replace />
      <Link to="/docs/" hash="pagination">Go to the pagination docs</Link>
    </>
  )
}
