import { createFileRoute } from "@tanstack/react-router"

import { CodeBlock } from "@/components/code-block"
import { DocsPage, InlineCode, SectionHeading } from "@/components/docs"

export const Route = createFileRoute("/_site/docs/selection")({
  head: () => ({ meta: [{ title: "Row selection · Pleat UI" }] }),
  component: SelectionPage,
})

const TOC = [
  { id: "checkbox-column", title: "Checkbox column" },
  { id: "row-ids", title: "Stable row IDs" },
  { id: "selection-actions", title: "Selection actions" },
  { id: "keyboard", title: "Keyboard" },
]

function SelectionPage() {
  return (
    <DocsPage
      section="Guides"
      title="Row selection"
      description="Let people select rows and act on them, at any width."
      toc={TOC}
      source="src/routes/_site.docs.selection.tsx"
    >
      <section>
        <SectionHeading id="checkbox-column">Checkbox column</SectionHeading>
        <p>
          Add <InlineCode>rowSelectionFeature</InlineCode> to the features from the quick start.
          Put this checkbox column first in the columns array.
        </p>
        <CodeBlock name="selection" />
        <CodeBlock name="checkbox" />
        <p>
          Keep the checkbox in a regular <InlineCode>cell</InlineCode> callback. Selection can change
          while the record stays the same. For an expensive checkbox component, read{" "}
          <InlineCode>row.getIsSelected()</InlineCode> here and pass the result as a prop to a memoized component.
        </p>
      </section>
      <section>
        <SectionHeading id="row-ids">Stable row IDs</SectionHeading>
        <p>
          Pin the checkbox column so it stays visible. If your data can change, give each issue a unique
          ID and use <InlineCode>getRowId</InlineCode> to keep the right rows selected.
        </p>
        <CodeBlock name="rowIds" />
      </section>
      <section>
        <SectionHeading id="selection-actions">Selection actions</SectionHeading>
        <p>
          When you pass <InlineCode>selectionActions</InlineCode>, selecting a row shows your buttons,
          the selected count and a clear button. Use <InlineCode>table.getSelectedRowModel().rows</InlineCode> to
          read the selection.
        </p>
        <CodeBlock name="actions" />
      </section>
      <section>
        <SectionHeading id="keyboard">Keyboard</SectionHeading>
        <p>
          With focus on a row checkbox, press ↑ or ↓ to move between rows, Home or End to jump to
          the first or last row on the page, or Escape to clear the selection.
        </p>
      </section>
    </DocsPage>
  )
}
