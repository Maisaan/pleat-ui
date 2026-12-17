import assert from "node:assert/strict"
import { test } from "node:test"

import { computePleatLayout, partitionPleatColumns } from "../public/pleat/pleat-layout.js"
import { observePleatLayout } from "../public/pleat/pleat-dom.js"

const columns = [
  { id: "select", role: "pinned", width: 30 },
  { id: "title", role: "title", width: 250, minWidth: 120 },
  { id: "status", role: "required", width: 80 },
  { id: "team", role: "optional", width: 100, priority: 2 },
  { id: "owner", role: "optional", width: 70, priority: 1 },
  { id: "menu", role: "pinned", side: "end", width: 30 },
]

test("folding reserves room for the expander and restores columns with 20px of slack", () => {
  const input = { columns, expanderWidth: 40 }
  const wide = computePleatLayout({ ...input, availableWidth: 430 })
  assert.equal(wide.kind, "table")
  const folded = computePleatLayout({ ...input, availableWidth: 370 }, wide)
  assert.equal(folded.kind, "collapsed")
  assert.deepEqual(folded.hiddenColumnIds, ["team"])
  assert.equal(partitionPleatColumns({ columns, layout: folded }).hasExpanderColumn, true)
  assert.equal(computePleatLayout({ ...input, availableWidth: 449 }, folded).kind, "collapsed")
  assert.equal(computePleatLayout({ ...input, availableWidth: 450 }, folded).kind, "table")
})

test("stacking preserves display order and the renderer’s original column objects", () => {
  const layout = computePleatLayout({ columns, availableWidth: 299, expanderWidth: 40 })
  assert.equal(layout.kind, "stacked")
  const groups = partitionPleatColumns({ columns, layout })
  assert.deepEqual(groups.visible, columns.slice(0, 2))
  assert.deepEqual(groups.details, columns.slice(3, 5))
  assert.equal(groups.facts[0], columns[2])
  assert.equal(groups.actions[0], columns[5])
  assert.equal(groups.hasExpanderColumn, false)
})

test("a short title reserves only its measured width and priority ties keep the first column", () => {
  const layout = computePleatLayout({
    availableWidth: 125,
    expanderWidth: 25,
    columns: [
      { id: "title", role: "title", width: 40 },
      { id: "a", role: "optional", width: 60 },
      { id: "b", role: "optional", width: 60 },
    ],
  })
  assert.deepEqual(layout.hiddenColumnIds, ["b"])
})

test("separated borders add a gap per shown column plus one at the end", () => {
  const input = { columns, expanderWidth: 40, columnGap: 8 }
  // 430 of columns + 7 gaps for 6 columns.
  assert.equal(computePleatLayout({ ...input, availableWidth: 486 }).kind, "table")
  const folded = computePleatLayout({ ...input, availableWidth: 485 })
  assert.deepEqual(folded.hiddenColumnIds, ["team"])
  assert.deepEqual(
    folded.columnWidths,
    computePleatLayout({ columns, expanderWidth: 40, availableWidth: 1000 }).columnWidths
  )
})

test("edge insets count once, whichever columns sit at the edges", () => {
  const input = { columns, expanderWidth: 40, edgeInsets: { start: 24, end: 16 } }
  // 430 of columns + 40 of insets.
  assert.equal(computePleatLayout({ ...input, availableWidth: 470 }).kind, "table")
  const folded = computePleatLayout({ ...input, availableWidth: 469 })
  assert.deepEqual(folded.hiddenColumnIds, ["team"])
  assert.deepEqual(folded.edgeInsets, { start: 24, end: 16 })
  assert.deepEqual(
    folded.columnWidths,
    computePleatLayout({ columns, expanderWidth: 40, availableWidth: 1000 }).columnWidths,
    "insets never change a column's measured width"
  )
})

test("a details column never takes table width but keeps the expander in every layout", () => {
  const withNotes = [...columns, { id: "notes", role: "details", width: 900 }]
  const input = { columns: withNotes, expanderWidth: 40 }
  const wide = computePleatLayout({ ...input, availableWidth: 600 })
  assert.equal(wide.kind, "table")
  assert.equal(wide.columnWidths.notes, undefined)
  const tableGroups = partitionPleatColumns({ columns: withNotes, layout: wide })
  assert.deepEqual(
    tableGroups.details.map((column) => column.id),
    ["notes"]
  )
  assert.equal(tableGroups.hasExpanderColumn, true)
  assert.equal(
    tableGroups.visible.some((column) => column.id === "notes"),
    false
  )

  // 430 fits every column without an expander, but not with one.
  const tight = computePleatLayout({ ...input, availableWidth: 430 })
  assert.deepEqual(tight.hiddenColumnIds, ["team"])
  const stacked = computePleatLayout({ ...input, availableWidth: 250 })
  assert.deepEqual(
    partitionPleatColumns({ columns: withNotes, layout: stacked }).details.map((column) => column.id),
    ["team", "owner", "notes"]
  )
})

test("the DOM adapter measures immediately, responds to resize and data changes, and disconnects", (t) => {
  const observed = new Set()
  let notify
  let frame
  globalThis.requestAnimationFrame = (fn) => {
    frame = fn
    return 1
  }
  globalThis.cancelAnimationFrame = () => {
    frame = undefined
  }
  const resize = (entries) => {
    notify(entries)
    frame()
    frame = undefined
  }
  globalThis.ResizeObserver = class {
    constructor(callback) {
      notify = callback
    }
    observe(element) {
      observed.add(element)
    }
    unobserve(element) {
      observed.delete(element)
    }
    disconnect() {
      observed.clear()
    }
  }
  globalThis.getComputedStyle = (element) => ({ width: `${element.width}px`, boxSizing: "border-box" })
  globalThis.CSS = { escape: (id) => id }
  t.after(() => {
    delete globalThis.ResizeObserver
    delete globalThis.requestAnimationFrame
    delete globalThis.cancelAnimationFrame
    delete globalThis.getComputedStyle
    delete globalThis.CSS
  })

  const container = { clientWidth: 0 }
  let reads = 0
  const widths = { "[data-pleat-expander]": 30, '[data-pleat-column="name"]': 150.1 }
  const measureElement = {
    ownerDocument: { defaultView: null },
    getRootNode() {
      return this.ownerDocument
    },
    offsetWidth: 200,
    parentElement: null,
    // The one-time style check finds no copy cell here and skips.
    querySelectorAll: () => [],
    querySelector(selector) {
      reads++
      assert.ok(selector in widths)
      return { width: widths[selector], offsetWidth: Math.round(widths[selector]) }
    },
  }
  const columns = [
    { id: "name", role: "title" },
    { id: "email", role: "optional", width: 100 },
  ]
  const events = []
  const observer = observePleatLayout({
    container,
    measureElement,
    columns,
    onChange: (layout) => events.push(layout.kind),
  })
  assert.deepEqual(observed, new Set([container, measureElement]))
  assert.deepEqual(events, [])
  container.clientWidth = 250
  resize([{ target: container }])
  assert.deepEqual(events, ["collapsed"])
  assert.equal(observed.size, 4)
  resize([{ target: container }])
  observer.update()
  assert.equal(events.length, 1)
  assert.equal(observed.size, 4)
  const previousReads = reads
  container.clientWidth = 271
  resize([{ target: container }])
  assert.equal(reads, previousReads)
  observer.update([columns[0], { ...columns[1], width: 200 }])
  resize([{ target: container }])
  assert.deepEqual(events, ["collapsed", "table", "collapsed"])
  widths['[data-pleat-column="name"]'] = 20
  resize([{ target: measureElement }])
  assert.equal(events.at(-1), "table")
  container.clientWidth = 0
  resize([{ target: container }])
  assert.equal(events.length, 4)
  notify([{ target: container }])
  assert.equal(typeof frame, "function")
  observer.disconnect()
  assert.equal(frame, undefined)
  assert.equal(observed.size, 0)
})

test("pinning keeps headers and cells in the same order regardless of input order", () => {
  const unordered = [columns[5], ...columns.slice(1, 5), columns[0]]
  for (const availableWidth of [600, 350, 150]) {
    const layout = computePleatLayout({ columns: unordered, availableWidth, expanderWidth: 40 })
    const { visible, startColumns, actions } = partitionPleatColumns({ columns: unordered, layout })
    assert.deepEqual(startColumns, [columns[0]])
    assert.equal(visible[0], columns[0])
    assert.equal(visible[1], columns[1])
    if (layout.kind === "stacked") assert.deepEqual(actions, [columns[5]])
    else assert.equal(visible.at(-1), columns[5])
  }
})

test("invalid column definitions fail before fields can silently disappear", () => {
  const layout = (columns) => computePleatLayout({ columns, availableWidth: 100, expanderWidth: 40 })
  assert.equal(layout([]).kind, "table")
  assert.throws(() => layout(columns.slice(2)), /exactly one title/)
  assert.throws(() => layout([...columns, { ...columns[1], id: "second" }]), /exactly one title/)
  assert.throws(() => layout([...columns, columns[3]]), /Duplicate ID "team"/)
})

test("removing a folded column never causes a visible column to fold", () => {
  const input = { availableWidth: 340, expanderWidth: 10 }
  const current = computePleatLayout({ ...input, columns })
  assert.deepEqual(current.hiddenColumnIds, ["team"])
  const remaining = columns.filter(({ id }) => id !== "team")
  const next = computePleatLayout({ ...input, columns: remaining }, current)
  assert.equal(next.kind, "table")
  assert.deepEqual(next.hiddenColumnIds, [])
})

test("new optional columns go into details while a stacked table is remeasured", () => {
  const required = columns.slice(0, 3)
  const layout = computePleatLayout({ columns: required, availableWidth: 110, expanderWidth: 40 })
  assert.equal(layout.kind, "stacked")
  const groups = partitionPleatColumns({ columns, layout })
  assert.deepEqual(groups.visible, columns.slice(0, 2))
  assert.deepEqual(groups.details, columns.slice(3, 5))
  assert.equal(groups.hasExpanderColumn, false)
})

test("DOM updates report changed placement without retaining render callbacks", (t) => {
  globalThis.ResizeObserver = class {
    observe() {}
    disconnect() {}
  }
  globalThis.getComputedStyle = () => ({ borderCollapse: "collapse" })
  t.after(() => {
    delete globalThis.ResizeObserver
    delete globalThis.getComputedStyle
  })
  const title = { id: "name", role: "title", width: 180, cell: () => "Ada" }
  const pin = { id: "menu", role: "pinned", width: 36, side: "start" }
  const layouts = []
  const observer = observePleatLayout({
    container: { clientWidth: 150 },
    measureElement: {
      ownerDocument: { defaultView: null },
      getRootNode() {
        return this.ownerDocument
      },
      offsetWidth: 40,
      parentElement: null,
      querySelectorAll: () => [],
      querySelector: () => null,
    },
    columns: [pin, title],
    onChange: (layout) => layouts.push(layout),
  })
  assert.equal(layouts.length, 1)
  assert.equal("cell" in layouts[0].columns[1], false)
  observer.update([{ ...pin, side: "end" }, title])
  assert.equal(layouts.length, 2)
  assert.equal(layouts[1].columns[0].side, "end")
  observer.disconnect()
})
