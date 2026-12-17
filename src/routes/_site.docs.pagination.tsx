import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, PropertyList, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/pagination")({
  head: () => ({ meta: [{ title: "PleatTablePagination · Pleat UI" }] }),
  component: PaginationPage,
})

const TOC = [
  { id: "install", title: "Install" },
  { id: "usage", title: "Usage" },
  { id: "props", title: "Props" },
  { id: "narrow-containers", title: "Narrow containers" },
  { id: "full-example", title: "Full example" },
]

const PAGINATION_PROPS = [
  { name: "table", type: "Table<TFeatures, TData>", description: "Required. Pass the same table you use to display the rows. It must include rowPaginationFeature." },
  { name: "pageSizes", type: "number[]", description: "Choices in the rows-per-page menu. Defaults to [10, 20, 50]. Include the starting page size you set on the table." },
  { name: "...props", type: "nav props", description: "Pleat passes attributes to the outer nav, which has its own children. Its accessible label defaults to “Pagination”." },
]

function PaginationPage() {
  return (
    <DocsPage
      section="Components"
      title="PleatTablePagination"
      description="An optional pagination bar that drops controls as its container narrows. It works with any TanStack table."
      toc={TOC}
      source="src/routes/_site.docs.pagination.tsx"
    >
      <section>
        <SectionHeading id="install">Install</SectionHeading>
        <CodeBlock name="installPagination" />
      </section>
      <section>
        <SectionHeading id="usage">Usage</SectionHeading>
        <p>
          For data you already have in the browser, add <InlineCode>rowPaginationFeature</InlineCode> and{" "}
          <InlineCode>paginatedRowModel: createPaginatedRowModel()</InlineCode> to your features.
          The first page has index <InlineCode>0</InlineCode>. Set the starting number of rows in{" "}
          <InlineCode>initialState.pagination.pageSize</InlineCode>.
        </p>
        <p>
          Import <InlineCode>PleatTablePagination</InlineCode> from{" "}
          <InlineCode>@/components/pleat-table-pagination</InlineCode> and place it below your table.
        </p>
        <CodeBlock name="pagination" />
      </section>
      <section>
        <SectionHeading id="props">Props</SectionHeading>
        <PropertyList items={PAGINATION_PROPS} />
      </section>
      <section>
        <SectionHeading id="narrow-containers">Narrow containers</SectionHeading>
        <p>
          Below 512 px, the bar hides the “Rows per page” label. Below 448 px, it hides the menu too.
          Below 320 px, only the page count and the previous and next buttons remain.
        </p>
      </section>
      <section>
        <SectionHeading id="full-example">Full example</SectionHeading>
        <CodeBlock title="components/paginated-issue-table.tsx" name="paginatedTable" />
      </section>
    </DocsPage>
  )
}
