import { createContext, StrictMode, useContext, useLayoutEffect, useRef, useState } from "react"
import { flushSync } from "react-dom"
import { createRoot } from "react-dom/client"

import {
  PleatTableView,
  type PleatViewColumn,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

const Owner = createContext("order")
const Suffix = createContext("")
const folded = window.innerWidth < 300

function Choice({ id }: { id: string }) {
  const showMore = Boolean(useContext(Suffix))
  const owner = useContext(Owner)
  return (
    <>
      <input type="radio" aria-label={id} name="pick" form={owner} value={id} defaultChecked={id !== "b"} />
      {showMore && (
        <input
          type="radio"
          aria-label={`Extra ${id}`}
          name="extra"
          form="order"
          value={id}
          defaultChecked={id === "a"}
        />
      )}
      <input type="hidden" name="remove" />
      <input type="hidden" name="querySelectorAll" />
    </>
  )
}

function Label({ text }: { text: string }) {
  return (
    <>
      {text}
      {useContext(Suffix)}
    </>
  )
}

function AutoSize() {
  const ref = useRef<HTMLSpanElement>(null)
  const [width, setWidth] = useState(0)
  useLayoutEffect(() => {
    if (ref.current) setWidth(ref.current.offsetWidth)
  }, [])
  return (
    <span style={{ display: "inline-block", width }}>
      <span ref={ref} style={{ display: "block", width: 200 }} />
    </span>
  )
}

const columns = [
  { id: "choice", role: folded ? "optional" : "title", header: "Choice", cell: ({ id }) => <Choice id={id} /> },
  { id: "size", role: "required", header: "Size", cell: () => <AutoSize /> },
  { id: "label", role: folded ? "title" : "required", header: "Label", cell: ({ label }) => <Label text={label} /> },
] satisfies PleatViewColumn<{ id: string; label: string }>[]

function Orders() {
  const [owner, setOwner] = useState("order")
  const [updated, setUpdated] = useState(false)
  const data = [
    { id: "a", label: updated ? "A much wider label" : "A" },
    { id: "b", label: "B" },
  ]
  return (
    <Owner value={owner}>
      <form id="second" />
      <button type="button" onClick={() => setOwner("second")}>
        Move
      </button>
      <form id="order">{folded && <input type="radio" name="extra" value="external" defaultChecked />}</form>
      <button type="button" id="refresh" onClick={() => setUpdated(true)}>
        Refresh
      </button>
      <PleatTableView
        className="orders"
        data-density="compact"
        data={data}
        columns={columns}
        measureData={updated ? [...data, { id: "c", label: "C" }] : data}
      />
    </Owner>
  )
}

function Fixture({ children }: { children: React.ReactNode }) {
  const [suffix, setSuffix] = useState("")
  return (
    <Suffix value={suffix}>
      <button type="button" onClick={() => setSuffix(" with additional details")}>
        Show more
      </button>
      <button
        type="button"
        onClick={() => {
          flushSync(() => setSuffix(" more"))
          flushSync(() => document.getElementById("refresh")?.click())
        }}
      >
        Show and refresh
      </button>
      {children}
    </Suffix>
  )
}

createRoot(document.body).render(
  <StrictMode>
    <Fixture>
      <Orders />
    </Fixture>
  </StrictMode>
)
