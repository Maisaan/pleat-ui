import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, PropertyList, SectionHeading } from "@/components/docs"
import { Installation } from "@/components/installation"

export const Route = createFileRoute("/_site/docs/core")({
  head: () => ({ meta: [{ title: "Headless core · Pleat UI" }] }),
  component: CorePage,
})

const TOC = [
  { id: "installation", title: "Installation" },
  { id: "compute", title: "Compute a layout" },
  { id: "layout", title: "PleatLayout" },
  { id: "partition", title: "Place columns" },
  { id: "observe", title: "Observe the DOM" },
  { id: "other-grids", title: "Other data grids" },
]

const LAYOUT_FIELDS = [
  { name: "kind", type: '"table" | "collapsed" | "stacked"', description: "In table mode, all columns fit. In collapsed mode, some move into details. In stacked mode, required fields sit below the title." },
  { name: "hiddenColumnIds", type: "string[]", description: "IDs of columns that moved into row details. Columns you hid yourself are excluded." },
  { name: "columns", type: "readonly MeasuredColumn[]", description: "Measured columns in input order, including the natural title width. Use these to try a different available width without reading the DOM." },
  { name: "columnWidths", type: "Record<string, number>", description: "Width in pixels for each column except the title, keyed by column ID." },
  { name: "expanderWidth", type: "number", description: "Width in pixels of the cell that holds the button for opening row details." },
]

function CorePage() {
  return (
    <DocsPage
      section="Responsive layout"
      title="Headless core"
      description="Compute which columns fit without a framework or a browser. Your renderer owns the markup, expansion, focus and keyboard interactions."
      toc={TOC}
      source="src/routes/_site.docs.core.tsx"
    >
      <section>
        <SectionHeading id="installation">Installation</SectionHeading>
        <p>Save the layout module locally. Add the DOM module beside it for browser measurement.</p>
        <ul className="flex flex-wrap gap-4">
          {["pleat-layout.js", "pleat-layout.d.ts", "pleat-dom.js", "pleat-dom.d.ts"].map((file) => (
            <li key={file}><a href={`${import.meta.env.BASE_URL}pleat/${file}`} download className="underline">{file}</a></li>
          ))}
        </ul>
        <p>For TypeScript source, install with shadcn or copy the files manually.</p>
        <Installation item="table-core" command="installCore" />
      </section>
      <section>
        <SectionHeading id="compute">Compute a layout</SectionHeading>
        <CodeBlock name="headless" />
        <p>
          Pass widths in pixels. Each nonempty column list needs unique IDs and exactly one title.
          The title reserves its natural width up to <InlineCode>minWidth</InlineCode> (default 180).
          The input-level <InlineCode>titleMinWidth</InlineCode> overrides that setting.
          Optional columns with lower priority numbers stay longer, with ties resolved in input order.
        </p>
        <p>
          The expander takes space when columns fold into details. For a resize, pass the previous
          layout as the second argument. Pleat then waits for 20 extra pixels before restoring columns
          so a scrollbar appearing or disappearing cannot flip the layout back and forth.
        </p>
      </section>
      <section>
        <SectionHeading id="layout">PleatLayout</SectionHeading>
        <PropertyList items={LAYOUT_FIELDS} nameLabel="Field" />
      </section>
      <section>
        <SectionHeading id="partition">Place columns</SectionHeading>
        <p>
          <InlineCode>partitionPleatColumns</InlineCode> returns your original column objects.
          Render <InlineCode>visible</InlineCode> in order, with pinned columns at their respective edges.{" "}
          <InlineCode>startColumns</InlineCode> contains the leading pins. A pinned column defaults to the start.
          Add an expander cell when <InlineCode>hasExpanderColumn</InlineCode> is true.
        </p>
        <p>
          Render <InlineCode>details</InlineCode> on expansion. In stacked rows, put required{" "}
          <InlineCode>facts</InlineCode> under the title and end-pinned <InlineCode>actions</InlineCode> next to the expander.
        </p>
      </section>
      <section>
        <SectionHeading id="observe">Observe the DOM</SectionHeading>
        <p>
          Pass the available-width container and a separate, invisible, naturally sized measurement table.
          Give each measured header a <InlineCode>data-pleat-column</InlineCode> matching its ID.
          Mark the expander header with <InlineCode>data-pleat-expander</InlineCode>.
          Explicit widths skip measurement. Keep the copy out of focus order and form submissions.
        </p>
        <CodeBlock name="observe" />
        <p>
          The first callback runs synchronously if the elements are measurable. Hidden tables wait until
          visible. Resize notifications are batched into the next animation frame so rendering can safely
          change the container height. Call <InlineCode>update(nextColumns)</InlineCode> after changing the columns or their content.
          Only changes in layout or measurements trigger a callback. Call <InlineCode>disconnect()</InlineCode> on teardown.
        </p>
      </section>
      <section>
        <SectionHeading id="other-grids">Other data grids</SectionHeading>
        <p>
          Keep a list of all columns the user wants to see. Pass that list to Pleat on each resize,
          including columns folded on the previous pass. Use the IDs in <InlineCode>visible</InlineCode> from{" "}
          <InlineCode>partitionPleatColumns</InlineCode> to update the grid.
        </p>
        <ul className="flex list-disc flex-col gap-2 ps-5 leading-relaxed">
          <li>In AG Grid, set <InlineCode>hide</InlineCode> by column ID with <InlineCode>api.applyColumnState()</InlineCode>.</li>
          <li>In DataTables, call <InlineCode>column().visible()</InlineCode> for the affected columns and redraw once.</li>
          <li>In Handsontable, map IDs to visual indexes and use the HiddenColumns plugin’s <InlineCode>hideColumns()</InlineCode> and <InlineCode>showColumns()</InlineCode>.</li>
        </ul>
        <p>
          These grids need their own integration code. Render <InlineCode>facts</InlineCode>,{" "}
          <InlineCode>actions</InlineCode> and <InlineCode>details</InlineCode> in your row UI so folded
          fields and controls stay accessible.
        </p>
      </section>
    </DocsPage>
  )
}
