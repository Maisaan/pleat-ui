import type { Metadata } from "next"

import { CodeBlock } from "@/components/code-block"
import { InlineCode, PageHeader, PropertyList, SectionHeading } from "@/components/docs"
import { OpenInV0Button } from "@/components/open-in-v0-button"
import { PleatTablePlayground } from "@/components/pleat-table-playground"
import { readExample } from "@/lib/examples"
import { REGISTRY_URL } from "@/lib/site"

export const metadata: Metadata = { title: "Table" }

const COLUMN_META = [
  { name: "priority", description: "Fold order for optional columns. Lower numbers stay visible longer." },
  { name: "label", description: "Name shown in row details and stacked rows. Defaults to a string header." },
  { name: "width", description: "Fixed width in pixels. Skips measuring the column." },
  { name: "minWidth", description: "Title column only. Width kept for the title before columns fold. Default 180." },
]

export default async function TablePage() {
  const issueTableExample = await readExample("issue-table.tsx")

  return (
    <>
      <PageHeader
        title="Table"
        description="A TanStack Table that never scrolls sideways. Columns fold into expandable rows, then stack under the title."
      />

      <section aria-label="Preview" className="flex flex-col gap-4 rounded-lg border p-4">
        <div className="flex justify-end">
          <OpenInV0Button name="table-demo" className="w-fit" />
        </div>
        <PleatTablePlayground />
      </section>

      <section aria-labelledby="installation" className="flex flex-col gap-4">
        <SectionHeading id="installation">Installation</SectionHeading>
        <CodeBlock lang="bash" code={`npx shadcn@latest add ${REGISTRY_URL}/table.json`} />
      </section>

      <section aria-labelledby="usage" className="flex flex-col gap-4">
        <SectionHeading id="usage">Usage</SectionHeading>
        <p className="text-muted-foreground text-sm">
          Spread <InlineCode>pleatTableFeatures</InlineCode> into your table features, then pass the table to{" "}
          <InlineCode>PleatTable</InlineCode>.
        </p>
        <CodeBlock title="components/issue-table.tsx" code={issueTableExample} />

        <h3 className="mt-2 font-semibold">How columns fold</h3>
        <ul className="text-muted-foreground ms-5 flex list-disc flex-col gap-2 text-sm">
          <li>The first unpinned accessor column is the title. It always stays.</li>
          <li>
            When columns stop fitting, optional columns move into an expandable row. The highest{" "}
            <InlineCode>priority</InlineCode> number goes first. Columns without a priority go before all of them.
          </li>
          <li>
            Set <InlineCode>enableHiding: false</InlineCode> to make a column must-have. It stays until the table
            stacks, then moves under the title.
          </li>
          <li>Pinned columns, like a checkbox or an actions menu, never fold.</li>
        </ul>

        <h3 className="mt-2 font-semibold">Column meta</h3>
        <PropertyList items={COLUMN_META} />
      </section>
    </>
  )
}
