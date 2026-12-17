import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/sorting")({
  head: () => ({ meta: [{ title: "Sorting · Pleat UI" }] }),
  component: SortingPage,
})

const TOC = [
  { id: "sort-headers", title: "Sort headers" },
  { id: "stacked-rows", title: "Stacked rows" },
]

function SortingPage() {
  return (
    <DocsPage
      section="Guides"
      title="Sorting"
      description="Add sortable headers that turn into a sort menu when rows stack."
      toc={TOC}
      source="src/routes/_site.docs.sorting.tsx"
    >
      <section>
        <SectionHeading id="sort-headers">Sort headers</SectionHeading>
        <p>
          Add sorting to your table and use <InlineCode>PleatTableSortHeader</InlineCode> as the header
          for each sortable column. It reads the column from TanStack and uses <InlineCode>meta.label</InlineCode> for the button text.
        </p>
        <CodeBlock name="sorting" />
      </section>
      <section>
        <SectionHeading id="stacked-rows">Stacked rows</SectionHeading>
        <p>
          In stacked rows, a menu replaces the sort buttons. Set <InlineCode>enableSorting: false</InlineCode> to leave a column out of the menu.
        </p>
      </section>
    </DocsPage>
  )
}
