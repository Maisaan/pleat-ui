import type { Metadata } from "next"

import { CodeBlock } from "@/components/code-block"
import { InlineCode, PageHeader, PropertyList, SectionHeading } from "@/components/docs"
import { PaginationPlayground } from "@/components/pagination-playground"
import { readExample } from "@/lib/examples"
import { REGISTRY_URL } from "@/lib/site"

export const metadata: Metadata = { title: "Pagination" }

const PROPS = [
  { name: "table", description: "The TanStack table. It needs rowPaginationFeature and a paginated row model." },
  { name: "pageSizes", description: "Options in the rows-per-page menu. Default [10, 20, 50]." },
  { name: "...props", description: "Passed to the nav element, like className or aria-label." },
]

export default async function PaginationPage() {
  const paginatedTableExample = await readExample("paginated-issue-table.tsx")

  return (
    <>
      <PageHeader
        title="Pagination"
        description="An optional pagination bar that drops controls as it narrows, so it never scrolls sideways either."
      />

      <section aria-label="Preview" className="rounded-lg border p-4">
        <PaginationPlayground />
      </section>

      <section aria-labelledby="installation" className="flex flex-col gap-4">
        <SectionHeading id="installation">Installation</SectionHeading>
        <CodeBlock lang="bash" code={`npx shadcn@latest add ${REGISTRY_URL}/table-pagination.json`} />
      </section>

      <section aria-labelledby="usage" className="flex flex-col gap-4">
        <SectionHeading id="usage">Usage</SectionHeading>
        <p className="text-muted-foreground text-sm">
          Add <InlineCode>rowPaginationFeature</InlineCode> and a paginated row model to your table features, then
          render <InlineCode>PleatTablePagination</InlineCode> under the table.
        </p>
        <CodeBlock title="components/paginated-issue-table.tsx" code={paginatedTableExample} />

        <h3 className="mt-2 font-semibold">How it narrows</h3>
        <p className="text-muted-foreground text-sm">
          The bar uses container queries, so it responds to its own width, not the screen&apos;s.
        </p>
        <ul className="text-muted-foreground ms-5 flex list-disc flex-col gap-2 text-sm">
          <li>Below 512px, the &ldquo;Rows per page&rdquo; text hides. The menu stays.</li>
          <li>Below 448px, the rows-per-page menu hides.</li>
          <li>Below 320px, the first and last page buttons hide.</li>
          <li>The page count and the previous and next buttons always stay.</li>
        </ul>
        <p className="text-muted-foreground text-sm">
          It works with any TanStack table, not only <InlineCode>PleatTable</InlineCode>.
        </p>
      </section>

      <section aria-labelledby="api-reference" className="flex flex-col gap-4">
        <SectionHeading id="api-reference">API Reference</SectionHeading>
        <PropertyList items={PROPS} />
      </section>
    </>
  )
}
