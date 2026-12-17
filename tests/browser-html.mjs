import assert from "node:assert/strict"
import { test } from "node:test"
import { chromium } from "playwright-core"

const ROW = (id, title, status, owner, team, email) => `
  <tr>
    <td><input type="checkbox" name="selected" value="${id}" aria-label="Select ${id}"></td>
    <td><a href="#${id}">${title}</a></td>
    <td>${status}</td>
    <td><input id="owner-${id}" name="owner-${id}" value="${owner}" size="12"></td>
    <td>${team}</td>
    <td>${email}</td>
    <td><button type="button" class="edit">Edit</button></td>
  </tr>`

const PAGE = `<!doctype html>
<html><head><style>
  body { font: 14px/1.4 sans-serif; margin: 0 }
  #container { width: 1000px }
  .grid { border-collapse: collapse }
  .grid th, .grid td { padding: 6px 10px; text-align: start; white-space: nowrap; overflow: hidden }
  .grid td:nth-child(2) { white-space: normal }
</style></head><body>
<form id="page-form">
  <div id="container">
    <table class="grid">
      <thead><tr>
        <th data-pleat-column="select" data-pleat-role="pinned" data-pleat-width="40"><span class="sr">Select</span></th>
        <th data-pleat-column="title" data-pleat-role="title" data-pleat-min-width="140">Title</th>
        <th data-pleat-column="status" data-pleat-role="required">Status</th>
        <th data-pleat-column="owner" data-pleat-role="optional" data-pleat-priority="1">Owner</th>
        <th data-pleat-column="team" data-pleat-role="optional" data-pleat-priority="2">Team</th>
        <th data-pleat-column="email" data-pleat-role="optional" data-pleat-priority="3" data-pleat-label="Email address">Email</th>
        <th data-pleat-column="actions" data-pleat-role="pinned" data-pleat-side="end"><span>Actions</span></th>
      </tr></thead>
      <tbody>
        ${ROW(1, "Checkout fails when the cart holds a gift card", "Open", "Aisha", "Payments", "aisha@example.com")}
        ${ROW(2, "Search ignores diacritics", "In review", "Ibrahim", "Discovery", "")}
        ${ROW(3, "Export to CSV drops the last row", "Closed", "Mariyam", "Reporting", "mariyam@example.com")}
      </tbody>
    </table>
  </div>
</form>
</body></html>`

async function open(t) {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  page.on("console", (message) => message.type() === "error" && errors.push(message.text()))
  await page.route("http://pleat.test/**", (route) => {
    const path = new URL(route.request().url()).pathname
    if (path === "/") return route.fulfill({ contentType: "text/html", body: PAGE })
    return route.fulfill({ path: "public/pleat" + path })
  })
  await page.goto("http://pleat.test/")
  await page.evaluate(async () => {
    window.original = document.querySelector("#container").outerHTML
    const { mountPleatTable } = await import("/pleat-html.js")
    window.edits = 0
    document.querySelector("tbody").addEventListener("click", (event) => {
      if (event.target.closest(".edit")) window.edits++
    })
    window.pleat = mountPleatTable(document.querySelector("#container"))
    window.settle = async () => {
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    }
    window.setWidth = async (width) => {
      document.querySelector("#container").style.width = width + "px"
      await window.settle()
    }
    await window.settle()
  })
  return { page, errors }
}

const setWidth = (page, width) => page.evaluate((width) => window.setWidth(width), width)
const shownHeaders = (page) =>
  page.$$eval("#container > table thead th:not([hidden])", (cells) =>
    cells.map((cell) => cell.dataset.pleatColumn ?? cell.dataset.slot)
  )
const firstRow = (page) => page.locator("#container > table tbody tr").first()

test("layouts fold optional columns by priority and never scroll sideways", async (t) => {
  const { page, errors } = await open(t)
  assert.equal(await page.getAttribute("#container", "data-layout"), "table")
  assert.deepEqual(await shownHeaders(page), ["select", "title", "status", "owner", "team", "email", "actions"])

  const seen = []
  for (let width = 1000; width >= 160; width -= 20) {
    await setWidth(page, width)
    const state = await page.evaluate(() => {
      const table = document.querySelector("#container > table")
      return {
        kind: table.dataset.layout,
        hidden: window.pleat.layout.hiddenColumnIds.join(","),
        overflow: table.scrollWidth - document.querySelector("#container").clientWidth,
      }
    })
    assert.ok(state.overflow <= 0, `overflows by ${state.overflow}px at ${width}px (${state.kind})`)
    const key = `${state.kind}:${state.hidden}`
    if (seen.at(-1) !== key) seen.push(key)
  }
  assert.deepEqual(seen, [
    "table:",
    "collapsed:email",
    "collapsed:team,email",
    "collapsed:owner,team,email",
    "stacked:owner,team,email",
  ])

  await setWidth(page, 1000)
  assert.equal(await page.getAttribute("#container", "data-layout"), "table")
  assert.equal(await page.locator('#container > table [data-slot="pleat-table-expand"]').count(), 0)
  assert.deepEqual(errors, [])
})

test("details hold the folded cells themselves, keeping listeners, values and focus", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  assert.equal(await page.getAttribute("#container", "data-layout"), "collapsed")

  const button = firstRow(page).getByRole("button", { name: "Show details" })
  const describedBy = await button.getAttribute("aria-describedby")
  assert.match(await page.locator(`[id="${describedBy}"]`).innerText(), /Checkout fails/)
  await button.click()
  const expandedButton = firstRow(page).getByRole("button", { name: "Hide details" })
  assert.equal(await expandedButton.getAttribute("aria-expanded"), "true")
  const detailsId = await expandedButton.getAttribute("aria-controls")
  const details = page.locator(`[id="${detailsId}"]`)
  assert.deepEqual(await details.locator("dt").allInnerTexts(), ["Owner", "Team", "Email address"])

  const owner = details.locator("input")
  await owner.fill("Aisha R.")
  await owner.focus()
  await setWidth(page, 1000)
  assert.equal(await page.evaluate(() => document.activeElement?.id), "owner-1")
  assert.equal(await page.inputValue("#owner-1"), "Aisha R.")
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 0)
  assert.deepEqual(await shownHeaders(page), ["select", "title", "status", "owner", "team", "email", "actions"])

  await setWidth(page, 200)
  assert.equal(await page.getAttribute("#container", "data-layout"), "stacked")
  await firstRow(page).getByRole("button", { name: "Edit" }).click()
  assert.equal(await page.evaluate(() => window.edits), 1)

  assert.deepEqual(await errors, [])
})

test("empty cells stay out of details and rows without details get no expander", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 600)
  assert.deepEqual(await page.evaluate(() => window.pleat.layout.hiddenColumnIds), ["email"])
  const rows = page.locator("#container > table tbody tr")
  assert.equal(await rows.nth(0).getByRole("button", { name: "Show details" }).count(), 1)
  assert.equal(await rows.nth(1).getByRole("button", { name: "Show details" }).count(), 0)
  assert.equal(await rows.nth(1).evaluate((row) => row.style.cursor), "")

  await setWidth(page, 420)
  await rows.nth(1).getByRole("button", { name: "Show details" }).click()
  assert.deepEqual(await page.locator('[data-slot="pleat-table-details"] dt').allInnerTexts(), ["Owner", "Team"])
})

test("row clicks toggle details but clicks on controls inside the row don't", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 520)
  const row = firstRow(page)
  await row.locator("td").nth(2).click()
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 1)
  await row.getByRole("checkbox").click()
  await row.getByRole("button", { name: "Edit" }).click()
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 1)
  await row.locator("td").nth(2).click()
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 0)
})

test("stacked rows show facts with labels and move actions into the row footer", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 200)
  assert.deepEqual(await shownHeaders(page), ["select", "title"])
  const titleHeader = page.locator('#container > table th[data-pleat-column="title"]')
  assert.equal(await titleHeader.getAttribute("colspan"), "1")
  assert.equal(await titleHeader.locator('[data-slot="pleat-table-header-actions"]').innerText(), "Actions")

  const footer = firstRow(page).locator('[data-slot="pleat-table-row-footer"]')
  assert.equal(await footer.locator('[data-slot="pleat-table-facts"]').innerText(), "Status: Open")
  const actions = footer.locator('[data-slot="pleat-table-row-actions"]')
  assert.deepEqual(await actions.getByRole("button").evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent)), ["Edit", "Show details"])
  await actions.getByRole("button", { name: "Show details" }).click()
  const detailsRow = page.locator('[data-slot="pleat-table-details"]')
  assert.deepEqual(await detailsRow.locator("dt").allInnerTexts(), ["Owner", "Team", "Email address"])
  assert.equal(await detailsRow.locator("td").first().getAttribute("colspan"), "1")
  assert.equal(await detailsRow.locator("td").first().isHidden(), false)
})

test("the measurement copy never duplicates IDs or submits with the page form", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 520)
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  const ids = await page.$$eval("[id]", (elements) => elements.map((element) => element.id))
  assert.equal(new Set(ids).size, ids.length)
  const fields = await page.evaluate(() => [...new FormData(document.querySelector("#page-form")).keys()])
  assert.deepEqual(fields.sort(), ["owner-1", "owner-2", "owner-3"])
  assert.equal(await page.getByRole("button", { name: "Edit" }).count(), 3)
})

test("rows swapped in by the server are picked up and measured", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 700)
  assert.equal(await page.getAttribute("#container", "data-layout"), "table")
  await page.evaluate(() => {
    document.querySelector("tbody").innerHTML = `
      <tr><td></td><td>Page two</td><td>Open</td><td><input value="Someone with a much much longer name" size="40"></td><td>Infra</td><td>x@example.com</td><td><button type="button" class="edit">Edit</button></td></tr>`
  })
  await page.evaluate(() => window.settle())
  assert.equal(await page.getAttribute("#container", "data-layout"), "collapsed")
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  assert.match(await page.locator('[data-slot="pleat-table-details"]').innerText(), /Infra/)

  await page.evaluate(() => {
    const body = document.querySelector("tbody")
    body.insertAdjacentHTML("beforeend", body.rows[0].outerHTML.replace("Page two", "Appended"))
  })
  await page.evaluate(() => window.settle())
  const appended = page.locator("#container > table tbody tr", { hasText: "Appended" })
  assert.equal(await appended.getByRole("button", { name: "Show details" }).count(), 1)
  assert.deepEqual(errors, [])
})

test("destroy restores the server markup exactly", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 200)
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  await setWidth(page, 520)
  const restored = await page.evaluate(() => {
    window.pleat.destroy()
    const container = document.querySelector("#container")
    container.style.width = "1000px"
    return container.outerHTML === window.original.replace('id="container"', 'id="container" style="width: 1000px;"')
  })
  assert.equal(restored, true)
})

test("labels and the expand button can be customized", async (t) => {
  const { page } = await open(t)
  await page.evaluate(async () => {
    window.pleat.destroy()
    const { mountPleatTable } = await import("/pleat-html.js")
    window.pleat = mountPleatTable(document.querySelector("#container"), {
      labels: { showDetails: "Mehr", hideDetails: "Weniger", details: "Einzelheiten" },
      createExpandButton() {
        const button = document.createElement("button")
        button.className = "btn btn-link"
        button.textContent = "More"
        return button
      },
    })
    await window.setWidth(520)
  })
  const button = firstRow(page).getByRole("button", { name: "Mehr" })
  assert.equal(await button.getAttribute("class"), "btn btn-link")
  await button.click()
  assert.equal(await firstRow(page).getByRole("button", { name: "Weniger" }).count(), 1)
  assert.equal(await page.locator('th[data-slot="pleat-table-expander"]').innerText(), "Einzelheiten")
})
