import assert from "node:assert/strict"
import { existsSync, readdirSync, readFileSync } from "node:fs"
import { test } from "node:test"
import { chromium } from "playwright-core"

const base = "http://pleat.test" + (process.env.PAGES_BASE_PATH ?? "")

// Exercise the prerendered Pages build without starting a server.
async function openPagesBuild(t, pageOptions) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage(pageOptions)
  page.setDefaultTimeout(10000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (msg) => {
    if (msg.type() === "error") errors.push(msg.text())
  })
  await page.route("**/*", (route) => {
    const url = route.request().url()
    if (!url.startsWith(base + "/")) return route.abort()
    const path = "dist/client" + url.slice(base.length).split("?")[0].replace(/\/$/, "/index.html")
    return existsSync(path) ? route.fulfill({ path }) : route.abort()
  })
  return { page, errors }
}

test("React and TanStack tables stay interactive across layout changes", async (t) => {
  const { page, errors } = await openPagesBuild(t)

  await page.goto(base + "/")
  const handle = page.getByRole("slider", { name: "Table width" })
  await handle.press("Home")
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.equal(await handle.getAttribute("aria-valuenow"), "240")
  await page.getByRole("button", { name: "Reset", exact: true }).click()
  await page.locator('[data-slot="pleat-table"] colgroup').waitFor({ state: "attached" })
  assert.equal(await handle.getAttribute("aria-valuenow"), await handle.getAttribute("aria-valuemax"))

  await page.goto(base + "/docs/react/")
  const table = page.locator('[data-slot="pleat-table"]')
  await table.getByRole("button", { name: "Show details" }).first().click()
  const details = table.locator('[data-slot="pleat-table-details"]')
  assert.match(await details.innerText(), /Payments/)
  for (const [width, kind] of [[180, "stacked"], [720, "table"], [320, "collapsed"]]) {
    await table.evaluate((element, width) => { element.style.width = width + "px" }, width)
    await page.locator(`[data-slot="pleat-table"][data-layout="${kind}"]`).waitFor()
  }
  assert.match(await details.innerText(), /Payments/)

  await page.getByRole("tab", { name: "Manual" }).first().click()
  await page.getByText("components/pleat-table-view.tsx", { exact: true }).first().waitFor()

  await page.goto(base + "/docs/concepts/")
  const modes = page.locator('[data-slot="pleat-table"]')
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.deepEqual(await modes.evaluateAll((tables) => tables.map((t) => t.dataset.layout)), ["table", "collapsed", "stacked"])

  for (const file of ["llms.txt", "llms-full.txt", "docs.md", "docs/table.md"]) {
    assert.ok(existsSync("dist/client/" + file), file + " is generated")
  }
  assert.match(readFileSync("dist/client/docs/table.md", "utf8"), /^# PleatTable\n/)

  await page.goto(base + "/stress/layout/?s=react&w=240")
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.equal(await table.getByRole("columnheader").first().innerText(), "ID")
  assert.equal(await table.getByRole("cell").first().innerText(), "1")
  assert.equal(await table.locator('[data-slot="pleat-measure"] th[data-pleat-column]').count(), 1)
  await table.getByRole("button", { name: "Show details" }).click()
  assert.match(await details.innerText(), /ada@example.com/)

  await page.goto(base + "/stress/tanstack/")
  const pinned = page.locator('[data-case="end-pinned-header"][data-width="320"]')
  await pinned.getByRole("button", { name: "Show details" }).first().click()
  assert.match(await pinned.locator('[data-slot="pleat-table-details"]').innerText(), /ada@example.com/)
  const selected = pinned.locator('tbody[data-state="selected"]')
  await pinned.getByRole("checkbox").nth(1).click()
  await selected.waitFor()
  await page.keyboard.press("Escape")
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

  await page.goto(base + "/stress/a11y/")
  await page.locator("#w-320").click()
  await page.locator('[data-slot="pleat-table"][data-layout="stacked"]').waitFor()
  assert.deepEqual(await page.locator("#stress-form").evaluate((form) => [...new FormData(form)]), [])
  assert.deepEqual(errors, [])
})

test("the phone demo scales the table so every layout is reachable", async (t) => {
  const { page, errors } = await openPagesBuild(t, { viewport: { width: 375, height: 812 }, hasTouch: true, isMobile: true })
  await page.goto(base + "/")
  const ruler = page.getByRole("slider", { name: "Table width" })
  const table = page.locator('[data-slot="pleat-table"]')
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

test("unchanged rows skip both render passes while shared TanStack state stays live", async (t) => {
  const { build } = await import("vite")
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    resolve: { tsconfigPaths: true },
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry: "tests/render.tsx", formats: ["iife"], name: "fixture" } },
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage()
  page.setDefaultTimeout(5000)
  await page.addScriptTag({ content: bundle.output[0].code })
  await page.waitForFunction(() => document.querySelectorAll("colgroup").length === 2)
  const counts = () => page.evaluate(() => window.renders)
  assert.deepEqual(await counts(), { plain: 100, pure: 100, reactive: 100 })
  await page.getByText("Parent 0").click()
  await page.getByText("Parent 1").waitFor()
  assert.deepEqual(await counts(), { plain: 100, pure: 100, reactive: 100 })
  await page.getByText("Edit").click()
  await page.locator("#plain tbody").first().getByText("Grace").waitFor()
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
})

test("PleatTable measures only the shown page and keeps the widest width until the data changes", async (t) => {
  const { build } = await import("vite")
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    resolve: { tsconfigPaths: true },
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry: "tests/widths.tsx", formats: ["iife"], name: "fixture" } },
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.addScriptTag({ content: bundle.output[0].code })
  await page.waitForFunction(() => document.querySelector("#paged colgroup"))

  const settle = () => page.evaluate(async () => {
    for (let i = 0; i < 4; i++) await new Promise(requestAnimationFrame)
  })
  const ownerWidth = () => page.evaluate(() => parseFloat(document.querySelectorAll("#paged colgroup col")[1].style.width))
  const measuredRows = () => page.evaluate(() => document.querySelectorAll("#paged form tbody tr").length)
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
  const { build } = await import("vite")
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    resolve: { tsconfigPaths: true },
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry: "tests/fields.tsx", formats: ["iife"], name: "fixture" } },
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1200, height: 800 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => message.type() === "warning" && message.text().startsWith("Pleat") && errors.push(message.text()))
  // The fixture has no stylesheet of its own; the site build includes every registry class.
  const css = readdirSync("dist/client/assets").filter((file) => file.endsWith(".css"))
  for (const file of css) await page.addStyleTag({ path: "dist/client/assets/" + file })
  await page.addScriptTag({ content: bundle.output[0].code })
  const table = page.locator("#fields")
  await page.waitForFunction(() => document.querySelector("#fields colgroup"))
  const layout = () => table.getAttribute("data-layout")
  const setWidth = (width) => page.evaluate((width) => { document.querySelector("#frame").style.width = width + "px" }, width)

  assert.equal(await table.locator("tbody.custom-row").count(), 2)
  const totalCell = table.locator('tbody [data-slot="table-row"]').first().locator('td[data-pleat-column="total"]')
  assert.equal(await totalCell.evaluate((cell) => getComputedStyle(cell).textAlign), "end")
  assert.equal(await table.getByRole("columnheader", { name: "Total" }).evaluate((cell) => getComputedStyle(cell).textAlign), "end")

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
  assert.deepEqual(await details.locator('[data-slot="pleat-table-detail"]').evaluateAll((items) => items.map((item) => item.dataset.pleatColumn)), ["team", "total"])
  assert.equal(await facts.locator('[data-slot="pleat-table-fact"]').getAttribute("data-pleat-column"), "status")
  assert.equal(await table.locator('tr[data-expanded]').count(), 1)
  assert.equal(await table.locator('tbody [data-slot="table-row"] td[data-pleat-column="customer"]').count(), 2)

  await setWidth(800)
  await page.evaluate(() => window.fixtureTable.setColumnVisibility({ customer: false, status: false, team: false, total: false }))
  await table.getByRole("columnheader", { name: "Note" }).waitFor()
  assert.deepEqual(await table.locator('tbody [data-slot="table-row"] td[data-pleat-column]').allInnerTexts(), ["Deliver to the side entrance.", ""])
  assert.deepEqual(errors, [])
})

test("row expansion can be controlled by the view's props or TanStack's expanding state", async (t) => {
  const { build } = await import("vite")
  const [bundle] = await build({
    configFile: false,
    logLevel: "error",
    resolve: { tsconfigPaths: true },
    define: { "process.env.NODE_ENV": '"production"' },
    build: { write: false, lib: { entry: "tests/expansion.tsx", formats: ["iife"], name: "fixture" } },
  })
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 800, height: 800 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.addScriptTag({ content: bundle.output[0].code })
  await page.waitForFunction(() => document.querySelector("#controlled colgroup") && document.querySelector("#tanstack colgroup"))

  const controlled = page.locator("#controlled")
  const openRows = (table) => table.locator('tr[data-slot="table-row"][data-expanded]').evaluateAll((rows) => rows.map((row) => row.innerText.trim()))
  const rowButton = (table, name) => table.locator('tbody [data-slot="table-row"]', { hasText: name }).getByRole("button")
  assert.deepEqual(await openRows(controlled), ["Grace"])
  await rowButton(controlled, "Ada").click()
  assert.deepEqual(await openRows(controlled), ["Ada", "Grace"])
  assert.deepEqual(await page.evaluate(() => window.fixture.viewChanges.at(-1)), ["2", "1"])

  await page.evaluate(() => { window.fixture.locked = true })
  await rowButton(controlled, "Ada").click()
  assert.deepEqual(await page.evaluate(() => window.fixture.viewChanges.at(-1)), ["2"])
  assert.deepEqual(await openRows(controlled), ["Ada", "Grace"], "the owner kept the row open")
  await page.evaluate(() => window.fixture.setViewExpanded?.(new Set()))
  await page.waitForFunction(() => !document.querySelector("#controlled tr[data-expanded]"))

  const tanstack = page.locator("#tanstack")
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
    if (path !== "/") return route.fulfill({ path: "public/pleat" + path })
    return route.fulfill({ contentType: "text/html", body: `
      <div style="transform:rotate(90deg)">
        <div id="container" style="width:350px"></div>
        <div id="copy" style="display:flex;width:max-content;height:20px">
          <div data-pleat-column="status" style="width:100px"></div>
          <div data-pleat-column="owner" style="width:200px"></div>
          <div data-pleat-expander style="width:40px"></div>
        </div>
      </div>` })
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
