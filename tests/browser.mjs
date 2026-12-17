import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { chromium } from "playwright-core"

const base = `http://pleat.test${process.env.PAGES_BASE_PATH ?? ""}`

// Exercise the prerendered Pages build without starting a server.
async function openPagesBuild(t, pageOptions) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage(pageOptions)
  page.setDefaultTimeout(10000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (msg) => {
    if (msg.type() === "error" || (msg.type() === "warning" && msg.text().startsWith("Pleat:"))) errors.push(msg.text())
  })
  await page.route("**/*", (route) => {
    const url = route.request().url()
    if (!url.startsWith(`${base}/`)) return route.abort()
    const path = `dist/client${url.slice(base.length).split("?")[0].replace(/\/$/, "/index.html")}`
    return existsSync(path) ? route.fulfill({ path }) : route.abort()
  })
  return { page, errors }
}

test("React and TanStack tables stay interactive across layout changes", async (t) => {
  const { page, errors } = await openPagesBuild(t)

  await page.goto(`${base}/`)
  const handle = page.getByRole("slider", { name: "Table width" })
  await handle.press("Home")
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.equal(await handle.getAttribute("aria-valuenow"), "240")
  await page.getByRole("button", { name: "Reset", exact: true }).click()
  await page.locator('[data-slot="pleat-table"] colgroup').waitFor({ state: "attached" })
  assert.equal(await handle.getAttribute("aria-valuenow"), await handle.getAttribute("aria-valuemax"))

  await page.goto(`${base}/docs/react/`)
  const table = page.locator('[data-slot="pleat-table"][data-layout]')
  await table.getByRole("button", { name: "Show details" }).first().click()
  const details = table.locator('[data-slot="pleat-table-details"]')
  assert.match(await details.innerText(), /Payments/)
  for (const [width, kind] of [
    [180, "stacked"],
    [720, "table"],
    [320, "collapsed"],
  ]) {
    await table.evaluate((element, width) => {
      element.style.width = `${width}px`
    }, width)
    await page.locator(`[data-slot="pleat-table"][data-layout="${kind}"]`).waitFor()
  }
  assert.match(await details.innerText(), /Payments/)

  await page.getByRole("tab", { name: "Manual" }).first().click()
  await page.getByText("components/pleat-table-view.tsx", { exact: true }).first().waitFor()

  await page.goto(`${base}/docs/concepts/`)
  const modes = page.locator('[data-slot="pleat-table"][data-layout]')
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.deepEqual(await modes.evaluateAll((tables) => tables.map((t) => t.dataset.layout)), [
    "table",
    "collapsed",
    "stacked",
  ])

  for (const file of ["llms.txt", "llms-full.txt", "docs.md", "docs/table.md"]) {
    assert.ok(existsSync(`dist/client/${file}`), `${file} is generated`)
  }
  assert.match(readFileSync("dist/client/docs/table.md", "utf8"), /^# PleatTable\n/)

  await page.goto(`${base}/stress/layout/?s=react&w=240`)
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.equal(await table.getByRole("columnheader").first().innerText(), "ID")
  assert.equal(await table.getByRole("cell").first().innerText(), "1")
  assert.equal(await table.locator('[data-slot="pleat-measure"] th[data-pleat-column]').count(), 1)
  await table.getByRole("button", { name: "Show details" }).click()
  assert.match(await details.innerText(), /ada@example.com/)

  await page.goto(`${base}/stress/tanstack/`)
  const pinned = page.locator('[data-case="end-pinned-header"][data-width="320"]')
  await pinned.getByRole("button", { name: "Show details" }).first().click()
  assert.match(await pinned.locator('[data-slot="pleat-table-details"]').innerText(), /ada@example.com/)
  const selected = pinned.locator('tbody[data-state="selected"]')
  await pinned.getByRole("checkbox").nth(1).click()
  await selected.waitFor()
  // WebKit does not focus a button on mouse click. Exercise Escape from the selected row.
  await selected.getByRole("checkbox").press("Escape")
  await selected.waitFor({ state: "detached" })
  await pinned.getByRole("combobox").selectOption("age")
  await pinned.getByRole("button", { name: "Sort descending" }).click()
  await pinned.locator("tbody").first().getByText("Katherine Johnson").waitFor()

  const expanded = pinned.locator('tbody[data-expanded="true"]')
  assert.match(await expanded.innerText(), /Ada Lovelace/)
  assert.match(await expanded.innerText(), /ada@example.com/)

  const paging = page.locator('[data-case="paging"]')
  const before = await paging.innerText()
  await paging.locator("[data-next-page]").click()
  assert.notEqual(await paging.innerText(), before)

  await page.goto(`${base}/stress/a11y/`)
  await page.locator("#w-320").click()
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.deepEqual(await page.locator("#stress-form").evaluate((form) => [...new FormData(form)]), [])
  assert.deepEqual(errors, [])
})

test("the phone demo scales the table so every layout is reachable", async (t) => {
  const { page, errors } = await openPagesBuild(t, {
    viewport: { width: 375, height: 812 },
    hasTouch: true,
    isMobile: true,
  })
  await page.goto(`${base}/`)
  const ruler = page.getByRole("slider", { name: "Table width" })
  const table = page.locator('[data-slot="pleat-table"][data-layout]')
  await table.and(page.locator('[data-layout="collapsed"]')).waitFor()
  await ruler.press("End")
  await table.and(page.locator('[data-layout="table"]')).waitFor()
  assert.ok(Number(await ruler.getAttribute("aria-valuemax")) > 375)
  await page.getByRole("button", { name: "View at 100%" }).click()
  await page.getByRole("button", { name: "Fit to screen" }).waitFor()
  await ruler.press("Home")
  await table.and(page.locator('[data-layout="stacked"]')).waitFor()
  assert.deepEqual(await page.evaluate(() => document.documentElement.scrollWidth), 375)
  assert.deepEqual(errors, [])
})

test("edge cells take their own padding, whichever columns fold", async (t) => {
  const { page, errors } = await openFixture(t, "tests/edges.tsx", {
    viewport: { width: 1200, height: 800 },
    styles: true,
    beforeMount: (page) =>
      page.addStyleTag({
        content:
          ".padded-edges [data-pleat-edge-start] { padding-inline-start: 32px } .padded-edges [data-pleat-edge-end] { padding-inline-end: 32px }",
      }),
  })
  const table = page.locator("#edges")
  await page.waitForFunction(() => document.querySelector("#edges colgroup"))
  const setWidth = (width) =>
    page.evaluate(async (width) => {
      document.querySelector("#frame").style.width = `${width}px`
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    }, width)
  const edgesByRow = () =>
    table
      .locator("[data-slot=table-container] tr")
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.cells].map((cell) =>
            [
              cell.dataset.pleatColumn ?? cell.dataset.slot,
              cell.hasAttribute("data-pleat-edge-start") ? "start" : "",
              cell.hasAttribute("data-pleat-edge-end") ? "end" : "",
            ]
              .filter(Boolean)
              .join(" ")
          )
        )
      )
  const overflowing = () =>
    table
      .locator("[data-slot=table-container] :is(th, td):not([data-pleat-column=name])")
      .evaluateAll((cells) =>
        cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.dataset.pleatColumn)
      )

  await setWidth(900)
  assert.equal(await table.getAttribute("data-layout"), "table")
  assert.deepEqual((await edgesByRow())[0], ["type start", "name", "email", "role", "actions end"])
  assert.deepEqual(await overflowing(), [])

  await setWidth(560)
  assert.equal(await table.getAttribute("data-layout"), "collapsed")
  const [header, row] = await edgesByRow()
  assert.equal(header.at(0), "name start", "the title takes the start edge once the first column folds")
  assert.equal(header.at(-1), "table-head end", "the expander takes the end edge")
  assert.deepEqual(row.filter((cell) => /start|end/.test(cell)).length, 2)
  assert.deepEqual(await overflowing(), [])
  const expanderGap = await table
    .locator("tbody td[data-pleat-expander]")
    .first()
    .evaluate((cell) => cell.getBoundingClientRect().right - cell.querySelector("button").getBoundingClientRect().right)
  assert.ok(expanderGap >= 32 - 0.5, `the expand button keeps the full end padding, got ${expanderGap}`)
  await table.getByRole("button", { name: "Show details" }).first().click()
  const details = table.locator('[data-slot="pleat-table-details"] > td')
  assert.equal(await details.count(), 1)
  assert.equal(
    await details.evaluate(
      (cell) => cell.hasAttribute("data-pleat-edge-start") && cell.hasAttribute("data-pleat-edge-end")
    ),
    true
  )
  const [titleText, detailsText] = await Promise.all([
    table
      .locator('tbody td[data-pleat-column="name"]')
      .first()
      .evaluate((cell) => cell.getBoundingClientRect().left + parseFloat(getComputedStyle(cell).paddingInlineStart)),
    table
      .locator('[data-slot="pleat-table-details"] dt')
      .first()
      .evaluate((node) => node.getBoundingClientRect().left),
  ])
  assert.ok(Math.abs(titleText - detailsText) < 1, "details line up with the title")

  await setWidth(300)
  assert.equal(await table.getAttribute("data-layout"), "stacked")
  assert.deepEqual((await edgesByRow())[0], ["name start end"])
  assert.deepEqual(errors, [])
})

async function openFixture(t, entry, { viewport, styles = false, beforeMount } = {}) {
  const { build } = await import("vite")
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    resolve: { tsconfigPaths: true },
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry, formats: ["iife"], name: "fixture" } },
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => {
    if (message.type() === "error" || (message.type() === "warning" && message.text().startsWith("Pleat"))) {
      errors.push(message.text())
    }
  })
  await beforeMount?.(page)
  if (styles) {
    const css = readdirSync("dist/client/assets").filter((file) => file.endsWith(".css"))
    for (const file of css) await page.addStyleTag({ path: `dist/client/assets/${file}` })
  }
  await page.addScriptTag({ content: bundle.output[0].code })
  return { page, errors }
}

test("unchanged rows skip both render passes while shared TanStack state stays live", async (t) => {
  const { page, errors } = await openFixture(t, "tests/render.tsx")
  await page.waitForFunction(() => document.querySelectorAll("colgroup").length === 2)
  const counts = () => page.evaluate(() => window.renders)
  assert.deepEqual(await counts(), { plain: 100, pure: 100, reactive: 100 })
  await page.getByText("Parent 0").click()
  await page.getByText("Parent 1").waitFor()
  assert.deepEqual(await counts(), { plain: 100, pure: 100, reactive: 100 })
  const untouched = await page.locator("#plain [data-slot=pleat-measure] tbody tr").last().elementHandle()
  await untouched.evaluate((row) => {
    customElements.define(
      "connection-probe",
      class extends HTMLElement {
        connectedCallback() {
          window.connections++
        }
      }
    )
    window.connections = 0
    row.cells[0].append(document.createElement("connection-probe"))
  })
  await page.getByText("Edit").click()
  await page.locator("#plain tbody").first().getByText("Grace").waitFor()
  await page
    .locator("#plain [data-slot=pleat-measure] tbody tr")
    .first()
    .getByText("Grace")
    .waitFor({ state: "attached" })
  assert.ok(await untouched.evaluate((row) => row.isConnected), "an edit leaves other measured rows intact")
  assert.equal(await page.evaluate(() => window.connections), 1, "an edit never detaches the measuring tree")
  const rows = page.locator("#tanstack [data-slot=table-container] tbody")
  await rows.first().getByText("Grace").waitFor()
  assert.deepEqual(await counts(), { plain: 102, pure: 102, reactive: 200 })

  const select = page.getByRole("button", { name: "Select", exact: true })
  await select.click()
  await rows.first().getByText("Selected", { exact: true }).waitFor()
  await rows.last().getByText("Another row selected").waitFor()
  assert.equal((await counts()).pure, 102)
  await select.click()
  await rows.last().getByText("No selection").waitFor()
  await page.getByText("Reverse").click()
  await rows.last().getByText("Grace").waitFor()
  assert.equal((await counts()).pure, 102)
  assert.deepEqual(errors, [])
})

test("PleatTable measures only the shown page and keeps the widest width until the data changes", async (t) => {
  const { page, errors } = await openFixture(t, "tests/widths.tsx", { viewport: { width: 1200, height: 800 } })
  await page.waitForFunction(() => document.querySelector("#paged colgroup"))

  const settle = () =>
    page.evaluate(async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    })
  const ownerWidth = () =>
    page.evaluate(() => parseFloat(document.querySelectorAll("#paged colgroup col")[1].style.width))
  const measuredRows = () =>
    page.locator("#paged [data-slot=pleat-measure] table:not([data-pleat-edge-probe]) tbody tr").count()
  const act = async (run) => {
    await page.evaluate(run)
    await settle()
  }

  assert.equal(await measuredRows(), 10)
  const narrow = await ownerWidth()
  await act(() => window.table.setPageIndex(4))
  const wide = await ownerWidth()
  assert.ok(wide > narrow + 150, `owner grew from ${narrow} to ${wide}`)
  await act(() => window.table.setPageIndex(5))
  assert.equal(await ownerWidth(), wide)
  await act(() => window.table.setSorting([{ id: "title", desc: true }]))
  assert.equal(await ownerWidth(), wide)
  await act(() => window.table.getRowModel().rows[0].toggleSelected())
  assert.equal(await ownerWidth(), wide)
  assert.equal(await measuredRows(), 10)

  await act(() => window.setData((issues) => issues.map((issue) => ({ ...issue }))))
  assert.equal(await ownerWidth(), narrow)
  assert.deepEqual(errors, [])
})

test("PleatTable aligns, styles rows and lays out fields as options ask", async (t) => {
  const { page, errors } = await openFixture(t, "tests/fields.tsx", {
    viewport: { width: 1200, height: 800 },
    styles: true,
  })
  const table = page.locator("#fields")
  await page.waitForFunction(() => document.querySelector("#fields colgroup"))
  const layout = () => table.getAttribute("data-layout")
  const setWidth = (width) =>
    page.evaluate((width) => {
      document.querySelector("#frame").style.width = `${width}px`
    }, width)

  assert.equal(await table.locator("tbody.custom-row").count(), 2)
  const totalCell = table.locator('tbody [data-slot="table-row"]').first().locator('td[data-pleat-column="total"]')
  assert.equal(await totalCell.evaluate((cell) => getComputedStyle(cell).textAlign), "end")
  assert.equal(
    await table.getByRole("columnheader", { name: "Total" }).evaluate((cell) => getComputedStyle(cell).textAlign),
    "end"
  )

  assert.equal(await layout(), "table")
  assert.equal(await table.getByRole("columnheader", { name: "Note" }).count(), 0)
  assert.equal(await table.getByRole("button", { name: "Show details" }).count(), 1)
  await table.getByRole("button", { name: "Show details" }).click()
  const note = table.getByRole("group", { name: "Note" })
  assert.equal(await note.innerText(), "Note\nDeliver to the side entrance.")
  assert.equal(await note.getAttribute("data-slot"), "pleat-table-panel")
  assert.equal(await table.locator('[data-slot="pleat-table-details"] dl').count(), 0)
  await table.getByRole("button", { name: "Hide details" }).click()

  for (let width = 700; width > 200 && (await layout()) !== "collapsed"; width -= 10) {
    await setWidth(width)
    await page.evaluate(() => new Promise(requestAnimationFrame))
  }
  assert.equal(await layout(), "collapsed")
  const titleHeader = table.getByRole("columnheader", { name: /^Customer/ })
  await titleHeader.getByRole("combobox", { name: "Sort by" }).waitFor()
  assert.match(await titleHeader.innerText(), /^Customer/)
  const sortOptions = await titleHeader.getByRole("combobox", { name: "Sort by" }).locator("option").allInnerTexts()
  assert.ok(sortOptions.includes("Total") && !sortOptions.includes("Note"), sortOptions.join())
  assert.equal(await table.locator('tbody [data-slot="table-row"] td[data-pleat-expander]').count(), 2)

  await setWidth(200)
  await page.locator('#fields[data-layout="stacked"]').waitFor()
  const facts = table.locator('[data-slot="pleat-table-facts"]').first()
  assert.equal(await facts.evaluate((node) => getComputedStyle(node).flexDirection), "column")
  assert.equal(await facts.textContent(), "Status: Paid")
  await table.getByRole("button", { name: "Show details" }).first().click()
  const details = table.locator('[data-slot="pleat-table-details"] dl')
  assert.equal(await details.evaluate((node) => getComputedStyle(node).flexDirection), "column")
  assert.deepEqual(await details.locator("dt").allInnerTexts(), ["Team", "Total"])
  assert.equal(await note.count(), 1)
  assert.deepEqual(
    await details
      .locator('[data-slot="pleat-table-detail"]')
      .evaluateAll((items) => items.map((item) => item.dataset.pleatColumn)),
    ["team", "total"]
  )
  assert.equal(await facts.locator('[data-slot="pleat-table-fact"]').getAttribute("data-pleat-column"), "status")
  assert.equal(await table.locator("tr[data-expanded]").count(), 1)
  assert.equal(await table.locator('tbody [data-slot="table-row"] td[data-pleat-column="customer"]').count(), 2)

  await setWidth(800)
  await page.evaluate(() =>
    window.fixtureTable.setColumnVisibility({ customer: false, status: false, team: false, total: false })
  )
  await table.getByRole("columnheader", { name: "Note" }).waitFor()
  assert.deepEqual(await table.locator('tbody [data-slot="table-row"] td[data-pleat-column]').allInnerTexts(), [
    "Deliver to the side entrance.",
    "",
  ])
  assert.deepEqual(errors, [])
})

test("row expansion can be controlled by the view's props or TanStack's expanding state", async (t) => {
  const { page, errors } = await openFixture(t, "tests/expansion.tsx", { viewport: { width: 800, height: 800 } })
  await page.waitForFunction(
    () => document.querySelector("#controlled colgroup") && document.querySelector("#tanstack colgroup")
  )

  const controlled = page.locator("#controlled")
  const openRows = (table) =>
    table
      .locator('tr[data-slot="table-row"][data-expanded]')
      .evaluateAll((rows) => rows.map((row) => row.textContent.trim()))
  const rowButton = (table, name) =>
    table.locator('tbody [data-slot="table-row"]', { hasText: name }).getByRole("button")
  assert.deepEqual(await openRows(controlled), ["Grace"])
  await rowButton(controlled, "Ada").click()
  assert.deepEqual(await openRows(controlled), ["Ada", "Grace"])
  assert.deepEqual(await page.evaluate(() => window.fixture.viewChanges.at(-1)), ["2", "1"])

  await page.evaluate(() => {
    window.fixture.locked = true
  })
  await rowButton(controlled, "Ada").click()
  assert.deepEqual(await page.evaluate(() => window.fixture.viewChanges.at(-1)), ["2"])
  assert.deepEqual(await openRows(controlled), ["Ada", "Grace"], "the owner kept the row open")
  await page.evaluate(() => window.fixture.setViewExpanded?.(new Set()))
  await page.waitForFunction(() => !document.querySelector("#controlled tr[data-expanded]"))

  const tanstack = page.locator("#tanstack")
  await tanstack.getByRole("button", { name: "Clear selection" }).click()
  await tanstack.locator('tbody[data-state="selected"]').waitFor({ state: "detached" })
  assert.deepEqual(await page.evaluate(() => window.expandingTable.store.state.rowSelection), {})
  const state = () => page.evaluate(() => window.expandingTable.store.state.expanded)
  await page.evaluate(() => window.expandingTable.setExpanded({ 1: true }))
  await page.waitForFunction(() => document.querySelector("#tanstack tr[data-expanded]"))
  assert.deepEqual(await openRows(tanstack), ["Ada"])
  await rowButton(tanstack, "Ada").click()
  assert.deepEqual(await state(), {})
  await rowButton(tanstack, "Grace").click()
  assert.deepEqual(await state(), { 2: true })
  assert.deepEqual(await openRows(tanstack), ["Grace"])
  assert.deepEqual(errors, [])
})

test("browser core handles rotation, equal-total width swaps and synchronous rendering", async (t) => {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  await page.route("http://pleat.test/**", (route) => {
    const path = new URL(route.request().url()).pathname
    if (path !== "/") return route.fulfill({ path: `public/pleat${path}` })
    return route.fulfill({
      contentType: "text/html",
      body: `
      <div style="transform:rotate(90deg)">
        <div id="container" style="width:350px"></div>
        <div id="copy" style="display:flex;width:max-content;height:20px">
          <div data-pleat-column="status" style="width:100px"></div>
          <div data-pleat-column="owner" style="width:200px"></div>
          <div data-pleat-expander style="width:40px"></div>
        </div>
      </div>`,
    })
  })
  await page.goto("http://pleat.test/")
  const result = await page.evaluate(async () => {
    const { observePleatLayout } = await import("/pleat-dom.js")
    const errors = []
    window.addEventListener("error", (event) => errors.push(event.message))
    const container = document.querySelector("#container")
    const measureElement = document.querySelector("#copy")
    const events = []
    const observer = observePleatLayout({
      container,
      measureElement,
      columns: [
        { id: "name", role: "title", width: 140 },
        { id: "status", role: "required" },
        { id: "owner", role: "optional" },
      ],
      onChange({ kind }) {
        events.push(kind)
        container.style.height = kind === "stacked" ? "120px" : "40px"
      },
    })
    const settle = async () => {
      for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
    }
    await settle()
    measureElement.children[0].style.width = "200px"
    measureElement.children[1].style.width = "100px"
    await settle()
    container.style.width = "500px"
    await settle()
    observer.disconnect()
    return { errors, events }
  })
  assert.deepEqual(result, { errors: [], events: ["collapsed", "stacked", "table"] })
})

test("published docs links reach the right pages, sections and downloads", async (t) => {
  const { page, errors } = await openPagesBuild(t)
  const index = readFileSync("dist/client/llms.txt", "utf8")
  const full = readFileSync("dist/client/llms-full.txt", "utf8")
  for (const file of readdirSync("src/content/docs").filter((name) => name.endsWith(".mdx"))) {
    const slug = file === "index.mdx" ? "/docs" : `/docs/${file.slice(0, -4)}`
    const markdown = readFileSync(`dist/client${slug}.md`, "utf8")
    assert.ok(index.includes(`${slug}.md)`), file)
    assert.ok(full.includes(markdown.trim()), file)
    assert.doesNotMatch(markdown, /@\/registry\/|<ComponentPreview|<Installation /)
    await page.goto(`${base + slug}/`)
    const links = await page.locator("article a").evaluateAll((anchors) => anchors.map((a) => a.href))
    for (const link of links) {
      if (!link.startsWith(`${base}/`)) continue
      const [path, hash] = link.slice(base.length).split("#")
      const target = `dist/client${path.replace(/\/$/, "/index.html")}`
      assert.ok(existsSync(target), `${file} links to missing ${link}`)
      if (hash) assert.ok(readFileSync(target, "utf8").includes(`id="${hash}"`), `${file} links to missing ${link}`)
    }
  }
  assert.deepEqual(errors, [])
})

test("measuring radio buttons with an explicit form owner preserves the visible selection", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", { styles: true })
  await page.locator("colgroup").waitFor({ state: "attached" })
  const choice = () => page.locator("#order").evaluate((form) => new FormData(form).getAll("pick"))
  assert.deepEqual(await choice(), ["a"])
  const width = () =>
    page
      .locator("colgroup col")
      .last()
      .evaluate((column) => parseFloat(column.style.width))
  const initial = await width()
  const b = page.getByRole("radio", { name: "b", exact: true })
  await b.check()
  await page.getByText("Refresh", { exact: true }).click()
  await page.locator('[data-slot="pleat-measure"] tbody tr').nth(2).waitFor({ state: "attached" })
  const refreshed = await width()
  assert.ok(refreshed > initial)
  // Only the nested cell consumes the context update. The table itself doesn't rerender.
  await page.getByText("Show more").click()
  await page.waitForFunction((previous) => {
    const column = document.querySelector("colgroup col:last-child")
    return parseFloat(column.style.width) > previous
  }, refreshed)
  assert.equal(await b.isChecked(), true)
  assert.deepEqual(await choice(), ["b"])
  assert.deepEqual(await page.locator("#order").evaluate((form) => new FormData(form).getAll("extra")), ["a"])
  assert.equal(await page.locator("#order").evaluate((form) => form.elements.length), 4)
  await page.getByRole("radio", { name: "Extra b" }).check()
  assert.deepEqual(await page.locator("#order").evaluate((form) => [...new FormData(form)]), [
    ["pick", "b"],
    ["extra", "b"],
  ])
  await page.locator("#order").evaluate((form) => form.reset())
  assert.deepEqual(await choice(), ["a"])
  assert.deepEqual(errors, [])
})

test("cells can measure themselves in a layout effect", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", { styles: true })
  const width = await page
    .locator("colgroup col")
    .nth(1)
    .evaluate((col) => parseFloat(col.style.width))
  assert.ok(width >= 200, `expected room for a 200px cell, measured ${width}px`)
  assert.deepEqual(errors, [])
})

test("mounting a checked radio in a folded measurement cell leaves the external group alone", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", {
    styles: true,
    viewport: { width: 250, height: 650 },
  })
  await page.locator('[data-layout="stacked"]').first().waitFor()
  const value = () => page.locator("#order").evaluate((form) => new FormData(form).get("extra"))
  assert.equal(await value(), "external")
  await page.getByText("Show more").click()
  await page.locator('[data-slot="pleat-measure"] input[name="extra"]').first().waitFor({ state: "attached" })
  assert.equal(await value(), "external")
  assert.deepEqual(errors, [])
})

test("a radio keeps the user's choice when the form owner changes or two commits run together", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", { styles: true })
  const values = (id) => page.locator(id).evaluate((form) => [...new FormData(form)])
  await page.getByRole("radio", { name: "b", exact: true }).check()
  await page.getByRole("button", { name: "Move" }).click()
  assert.deepEqual(await values("#second"), [["pick", "b"]])
  await page.getByRole("button", { name: "Show and refresh" }).click()
  assert.deepEqual(await values("#order"), [["extra", "a"]])
  assert.deepEqual(await values("#second"), [["pick", "b"]])
  assert.deepEqual(errors, [])
})

test("measurement follows wrapper styles added and removed after mount", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", { styles: true })
  const column = page.locator("colgroup col").last()
  const initial = await column.evaluate((col) => parseFloat(col.style.width))
  const style = await page.addStyleTag({
    content: '.orders[data-slot="pleat-table"] [data-pleat-column="label"] { padding-inline: 90px }',
  })
  await page.waitForFunction(
    (w) => parseFloat(document.querySelector("colgroup col:last-child").style.width) > w + 140,
    initial
  )
  await style.evaluate((node) => node.remove())
  await page.waitForFunction(
    (w) => parseFloat(document.querySelector("colgroup col:last-child").style.width) === w,
    initial
  )
  const url = "http://pleat.test/density.css"
  await page.route(url, (route) =>
    route.fulfill({
      contentType: "text/css",
      body: '.orders [data-pleat-column="label"] { padding-inline: 50px }',
    })
  )
  await page.addStyleTag({ url })
  await page.waitForFunction(
    (w) => parseFloat(document.querySelector("colgroup col:last-child").style.width) > w + 65,
    initial
  )
  assert.deepEqual(errors, [])
})

test("linked styles apply on the first layout and are never refetched on unrelated changes", async (t) => {
  let requests = 0
  const { page, errors } = await openFixture(t, "tests/measurement.tsx", {
    async beforeMount(page) {
      await page.route("http://pleat.test/**", async (route) => {
        const path = new URL(route.request().url()).pathname
        if (path === "/pending.css") return
        if (path === "/")
          return route.fulfill({
            contentType: "text/html",
            body: '<!doctype html><link rel="stylesheet" href="/table.css"><body></body>',
          })
        requests++
        await route.fulfill({
          contentType: "text/css",
          headers: { "cache-control": "no-store" },
          body: ".summary { position: absolute } td { --gap: 42px; padding: 0 var(--gap) }",
        })
      })
      await page.goto("http://pleat.test/")
      await page.evaluate(() =>
        document.head.insertAdjacentHTML("beforeend", '<link rel="stylesheet" href="/pending.css">')
      )
    },
  })
  const width = () =>
    page
      .locator("colgroup col")
      .last()
      .evaluate((node) => parseFloat(node.style.width))
  const initial = await width()
  assert.ok(initial >= 84 && initial < 120, String(initial))
  await page.addStyleTag({ content: "body { overflow: hidden }" })
  await page.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))
  )
  assert.equal(await width(), initial)
  const toggle = page.getByRole("button", { name: "Toggle" })
  await toggle.click()
  await page.getByText("Loading").waitFor()
  await toggle.click()
  await page.locator('[data-slot="pleat-table"][data-layout]').waitFor()
  assert.equal(await width(), initial)
  assert.equal(requests, 1)
  assert.deepEqual(errors, [])
})

test("a detached container and an iframe both measure in their own document", async (t) => {
  for (const frame of [false, true]) {
    const { page, errors } = await openFixture(t, "tests/measurement.tsx", {
      async beforeMount(page) {
        if (frame) await page.setContent("<iframe></iframe>")
        await page.evaluate((frame) => {
          if (!frame) location.hash = "detached"
          const target = document.querySelector("iframe")?.contentDocument ?? document
          target.head.insertAdjacentHTML(
            "beforeend",
            "<style>#mount { width: 70px } .summary { white-space: nowrap }</style>"
          )
        }, frame)
      },
    })
    const scope = frame ? page.frameLocator("iframe") : page
    await scope.locator('[data-slot="pleat-table"][data-layout]:not([data-layout="table"])').waitFor()
    assert.deepEqual(errors, [])
  }
})

test("measurement follows body styles, CSSOM rules and adopted sheets", async (t) => {
  const { page, errors } = await openFixture(t, "tests/radios.tsx", { styles: true })
  const initial = await page
    .locator("colgroup col")
    .last()
    .evaluate((col) => parseFloat(col.style.width))
  const expectGrowth = (amount) =>
    page.waitForFunction(
      (minimum) => parseFloat(document.querySelector("colgroup col:last-child").style.width) > minimum,
      initial + amount
    )
  await page.evaluate(() => {
    document.body.insertAdjacentHTML(
      "beforeend",
      '<section><style id="density">[data-density=compact] td { padding-inline: 60px }</style></section>'
    )
  })
  await expectGrowth(45)
  await page.evaluate(() =>
    document.getElementById("density").sheet.insertRule("td { padding-inline: 100px !important }")
  )
  await expectGrowth(120)
  await page.evaluate(() => {
    const sheet = new CSSStyleSheet()
    sheet.replaceSync("td { padding-inline: 150px !important }")
    document.adoptedStyleSheets = [sheet]
  })
  await expectGrowth(220)
  assert.deepEqual(errors, [])
})

test("a cross-origin stylesheet can finish after mount without retaining unstyled widths", async (t) => {
  const { page, errors } = await openFixture(t, "tests/measurement.tsx", {
    async beforeMount(page) {
      const url = "http://pleat.test/external.css"
      await page.route(url, (route) =>
        route.fulfill({
          contentType: "text/css",
          headers: { "cache-control": "no-store" },
          body: ".summary { position: absolute } td { padding-inline: 35px }",
        })
      )
      await page.addStyleTag({ url })
    },
  })
  await page.waitForFunction(() => {
    const width = parseFloat(document.querySelector("colgroup col:last-child")?.style.width)
    return width >= 70 && width < 100
  })
  assert.deepEqual(errors, [])
})
