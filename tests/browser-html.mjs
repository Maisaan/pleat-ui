import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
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
    return route.fulfill({ path: `public/pleat${path}` })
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
      document.querySelector("#container").style.width = `${width}px`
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
  await setWidth(page, 440)
  assert.deepEqual(await page.evaluate(() => window.pleat.layout.hiddenColumnIds), ["owner", "team", "email"])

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

  assert.deepEqual(errors, [])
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
  await row
    .locator("td")
    .nth(1)
    .evaluate((cell) => cell.insertAdjacentHTML("beforeend", ' <span role="button" tabindex="0">Custom</span>'))
  await row.getByRole("button", { name: "Custom" }).click()
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 1)
  await row.locator("td").nth(2).click()
  assert.equal(await page.locator('[data-slot="pleat-table-details"]').count(), 0)
})

test("stacked rows show facts with labels and actions beside the title", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 200)
  assert.deepEqual(await shownHeaders(page), ["select", "title"])
  const titleHeader = page.locator('#container > table th[data-pleat-column="title"]')
  assert.equal(await titleHeader.getAttribute("colspan"), null)
  assert.equal(await titleHeader.locator('[data-slot="pleat-table-header-actions"]').innerText(), "Actions")

  const card = firstRow(page).locator('[data-slot="pleat-table-row-card"]')
  assert.equal(await card.locator('[data-slot="pleat-table-facts"]').textContent(), "Status: Open")
  assert.equal(await card.locator('[data-slot="pleat-table-fact-label"]').isVisible(), true)
  assert.equal(await card.locator('[data-slot="pleat-table-fact"]').getAttribute("data-pleat-column"), "status")
  assert.equal(await firstRow(page).locator('td[data-pleat-column="title"]').count(), 1)
  assert.deepEqual(await card.evaluate((card) => [...card.children].map((child) => child.dataset.slot ?? "title")), [
    "title",
    "pleat-table-facts",
    "pleat-table-row-actions",
  ])
  const actions = card.locator('[data-slot="pleat-table-row-actions"]')
  const [titleBox, actionsBox] = await Promise.all([card.getByRole("link").boundingBox(), actions.boundingBox()])
  assert.ok(
    actionsBox.x > titleBox.x + titleBox.width - 1 && actionsBox.y < titleBox.y + titleBox.height,
    "actions sit beside the title"
  )
  assert.deepEqual(
    await actions
      .getByRole("button")
      .evaluateAll((buttons) => buttons.map((b) => b.getAttribute("aria-label") ?? b.textContent)),
    ["Edit", "Show details"]
  )
  await actions.getByRole("button", { name: "Show details" }).click()
  const detailsRow = page.locator('[data-slot="pleat-table-details"]')
  assert.deepEqual(await detailsRow.locator("dt").allInnerTexts(), ["Owner", "Team", "Email address"])
  assert.deepEqual(
    await detailsRow
      .locator('[data-slot="pleat-table-detail"]')
      .evaluateAll((items) => items.map((item) => item.dataset.pleatColumn)),
    ["owner", "team", "email"]
  )
  assert.equal(await page.locator("#container > table tr[data-expanded]").count(), 1)
  assert.equal(await detailsRow.locator("td").count(), 2, "a spacer sits under the start-pinned select column")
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
  await setWidth(page, 760)
  assert.equal(await page.getAttribute("#container", "data-layout"), "table")
  await page.evaluate(() => {
    document.querySelector("tbody").innerHTML = `
      <tr><td></td><td>Page two</td><td>Open</td><td><input value="Someone with a much much longer name" size="60"></td><td>Infra</td><td>x@example.com</td><td><button type="button" class="edit">Edit</button></td></tr>`
  })
  await page.evaluate(() => window.settle())
  assert.equal(await page.getAttribute("#container", "data-layout"), "collapsed")
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  assert.match(await page.locator('[data-slot="pleat-table-details"]').innerText(), /Infra/)

  await page.evaluate(() => {
    document.querySelector("tbody").insertAdjacentHTML(
      "beforeend",
      `
      <tr><td></td><td>Appended</td><td>Open</td><td>Lee</td><td>Infra</td><td></td><td><button type="button" class="edit">Edit</button></td></tr>`
    )
  })
  await page.evaluate(() => window.settle())
  const appended = page.locator("#container > table tbody tr", { hasText: "Appended" })
  assert.equal(await appended.getByRole("button", { name: "Show details" }).count(), 1)
  assert.deepEqual(errors, [])
})

test("columns keep the widest width seen across pages until widths are reset", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 760)
  const ownerWidth = () => page.evaluate(() => window.pleat.layout.columnWidths.owner)
  const narrow = await ownerWidth()
  const swap = (owner) =>
    page.evaluate(async (owner) => {
      document.querySelector("tbody").innerHTML = `
      <tr><td></td><td>Next page</td><td>Open</td><td>${owner}</td><td>Infra</td><td>x@example.com</td><td></td></tr>`
      await window.settle()
    }, owner)

  await swap("Someone with a much, much longer name than the others")
  const wide = await ownerWidth()
  assert.ok(wide > narrow + 100, `owner grew from ${narrow} to ${wide}`)
  assert.equal(await page.getAttribute("#container", "data-layout"), "collapsed")

  await swap("Lee")
  assert.equal(await ownerWidth(), wide)
  assert.equal(await page.getAttribute("#container", "data-layout"), "collapsed")

  await page.evaluate(async () => {
    window.pleat.resetWidths()
    await window.settle()
  })
  assert.ok((await ownerWidth()) < narrow)
  assert.equal(await page.getAttribute("#container", "data-layout"), "table")
  assert.deepEqual(errors, [])
})

test("malformed rows throw a clear error without stopping later updates", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  await page.evaluate(() =>
    document.querySelector("tbody").insertAdjacentHTML("beforeend", "<tr><td>Too few cells</td></tr>")
  )
  await page.evaluate(() => window.settle())
  assert.match(errors.join("\n"), /every body and footer row needs one cell per column \(7\)/)
  await page.evaluate(() => {
    const body = document.querySelector("tbody")
    body.lastElementChild.remove()
    body.insertAdjacentHTML(
      "beforeend",
      `<tr><td></td><td>Fixed</td><td>Open</td><td>Lee</td><td>Infra</td><td>lee@example.com</td><td></td></tr>`
    )
  })
  await page.evaluate(() => window.settle())
  const fixed = page.locator("#container > table tbody tr", { hasText: "Fixed" })
  assert.equal(await fixed.getByRole("button", { name: "Show details" }).count(), 1)
})

test("a bad row never leaves valid rows half enhanced", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  const good = `<tr><td></td><td>Good</td><td>Open</td><td>Lee</td><td>Infra</td><td>lee@example.com</td><td></td></tr>`
  await page.evaluate((good) => {
    document.querySelector("tbody").innerHTML = `${good}<tr><td>Bad</td></tr>`
  }, good)
  await page.evaluate(() => window.settle())
  assert.equal(errors.length, 1)
  await page.evaluate(() => document.querySelector("tbody").lastElementChild.remove())
  await page.evaluate(() => window.settle())
  assert.equal(errors.length, 1, errors.join("\n"))
  const row = page.locator("#container > table tbody tr", { hasText: "Good" })
  assert.equal(await row.locator("td").count(), 8)
  assert.equal(await row.getByRole("button", { name: "Show details" }).count(), 1)
})

test("footers, server colgroups, hidden cells and radios with form= keep working", async (t) => {
  const { page, errors } = await open(t)
  const result = await page.evaluate(async () => {
    window.pleat.destroy()
    const table = document.querySelector("#container > table")
    table.insertAdjacentHTML(
      "afterbegin",
      '<colgroup><col style="width:600px"><col><col><col><col><col><col></colgroup>'
    )
    table.insertAdjacentHTML(
      "beforeend",
      "<tfoot><tr><td></td><td>Total</td><td>3</td><td>Owners: 3</td><td>Teams: 3</td><td>Emails: 2</td><td></td></tr></tfoot>"
    )
    document.querySelector("tbody tr td:nth-child(6)").hidden = true
    document
      .querySelector("tbody td:last-child")
      .insertAdjacentHTML("beforeend", '<input type="radio" name="pick" value="a" form="page-form" checked>')
    const { mountPleatTable } = await import("/pleat-html.js")
    let calls = 0
    window.pleat = mountPleatTable(document.querySelector("#container"), { onLayoutChange: () => calls++ })
    await window.setWidth(330)
    const container = document.querySelector("#container")
    const before = calls
    document
      .querySelector("tbody")
      .insertAdjacentHTML(
        "beforeend",
        "<tr><td></td><td>Added</td><td>Open</td><td>Lee</td><td>Infra</td><td></td><td></td></tr>"
      )
    await window.settle()
    const visibleFooter = [...table.tFoot.rows[0].cells].filter((cell) => !cell.hidden).map((cell) => cell.textContent)
    const out = {
      kind: window.pleat.layout.kind,
      overflow: table.scrollWidth - container.clientWidth,
      colgroups: table.querySelectorAll(":scope > colgroup").length,
      visibleFooter,
      callsAfterRowChange: calls - before,
      radio: new FormData(document.querySelector("#page-form")).get("pick"),
      checkedRadios: document.querySelectorAll('input[name="pick"]:checked').length,
    }
    window.pleat.destroy()
    out.serverHidden = document.querySelector("tbody tr td:nth-child(6)").hidden
    out.restoredColgroup = table.querySelector(":scope > colgroup col").style.width
    return out
  })
  assert.equal(result.kind, "stacked")
  assert.ok(result.overflow <= 0, `overflows by ${result.overflow}px`)
  assert.equal(result.colgroups, 1)
  assert.deepEqual(result.visibleFooter, ["", "Total"])
  assert.equal(result.callsAfterRowChange, 0)
  assert.equal(result.radio, "a")
  assert.equal(result.checkedRadios, 1)
  assert.equal(result.serverHidden, true)
  assert.equal(result.restoredColgroup, "600px")
  assert.deepEqual(errors, [])
})

test("arrow keys move between rows and stacked headers keep their own name", async (t) => {
  const { page } = await open(t)
  await page.locator("#container > table tbody tr").first().getByRole("button", { name: "Edit" }).focus()
  await page.keyboard.press("ArrowDown")
  assert.equal(
    await page.evaluate(() => document.activeElement.closest("tr").querySelector("a").textContent),
    "Search ignores diacritics"
  )
  await page.keyboard.press("End")
  assert.equal(
    await page.evaluate(() => document.activeElement.closest("tr").querySelector("a").textContent),
    "Export to CSV drops the last row"
  )
  assert.equal(await page.evaluate(() => document.activeElement.textContent), "Edit")

  await setWidth(page, 200)
  const title = page.locator('#container > table th[data-pleat-column="title"]')
  assert.equal(await title.getAttribute("aria-label"), "Title")
  await setWidth(page, 1000)
  assert.equal(await title.getAttribute("aria-label"), null)
})

test("right-to-left tables mirror the collapsed chevron", async (t) => {
  const { page } = await open(t)
  await page.evaluate(() => document.querySelector("#container").setAttribute("dir", "rtl"))
  await setWidth(page, 520)
  const chevron = page.locator('#container > table tbody tr [data-slot="pleat-table-expand"] svg').first()
  assert.equal(await chevron.evaluate((svg) => svg.style.transform), "scaleX(-1)")
  await page.locator('#container > table tbody tr [data-slot="pleat-table-expand"]').first().click()
  assert.equal(await chevron.evaluate((svg) => svg.style.transform), "rotate(90deg)")
})

test("destroy restores the server markup, marking rows that were open", async (t) => {
  const { page } = await open(t)
  await setWidth(page, 200)
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  await setWidth(page, 520)
  const restored = await page.evaluate(() => {
    const container = document.querySelector("#container")
    window.pleat.destroy()
    return container.outerHTML
  })
  const original = await page.evaluate(() => window.original)
  const expected = original
    .replace('id="container"', 'id="container" style="width: 520px;"')
    .replace("<tbody>\n        \n  <tr>", '<tbody>\n        \n  <tr data-expanded="">')
  assert.notEqual(expected, original.replace('id="container"', 'id="container" style="width: 520px;"'))
  assert.equal(restored, expected)
})

test("fields can show one per line, label at the start and value at the end", async (t) => {
  const { page } = await open(t)
  await page.evaluate(async () => {
    window.pleat.destroy()
    const { mountPleatTable } = await import("/pleat-html.js")
    window.pleat = mountPleatTable(document.querySelector("#container"), { fieldLayout: "rows" })
  })
  await setWidth(page, 200)
  const facts = firstRow(page).locator('[data-slot="pleat-table-facts"]')
  assert.equal(await facts.textContent(), "Status: Open")
  assert.equal(await facts.evaluate((node) => getComputedStyle(node).flexDirection), "column")
  const [factsBox, labelBox, valueBox] = await Promise.all([
    facts.boundingBox(),
    facts.locator('[data-slot="pleat-table-fact-label"]').boundingBox(),
    facts.locator('[data-slot="pleat-table-fact-label"] + div').boundingBox(),
  ])
  assert.ok(Math.abs(labelBox.x - factsBox.x) < 1, "label starts the line")
  assert.ok(Math.abs(valueBox.x + valueBox.width - (factsBox.x + factsBox.width)) < 1, "value ends the line")
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  const detailsList = page.locator('[data-slot="pleat-table-details"] dl')
  assert.equal(await detailsList.evaluate((node) => getComputedStyle(node).flexDirection), "column")
})

test("a details column always opens below the row at full width, even when every column fits", async (t) => {
  const { page, errors } = await open(t)
  await page.evaluate(async () => {
    window.pleat.destroy()
    const container = document.querySelector("#container")
    container
      .querySelector("thead tr")
      .insertAdjacentHTML("beforeend", '<th data-pleat-column="notes" data-pleat-role="details"></th>')
    const notes = [
      "Reproduced on Safari and Chrome with a long explanation that would never fit a column.",
      "",
      "Fixed in the last release.",
    ]
    for (const [index, row] of container.querySelectorAll("tbody tr").entries())
      row.insertAdjacentHTML("beforeend", `<td>${notes[index]}</td>`)
    const { mountPleatTable } = await import("/pleat-html.js")
    window.pleat = mountPleatTable(container)
    await window.settle()
  })
  await setWidth(page, 1100)
  assert.equal(await page.locator("#container").getAttribute("data-layout"), "table")
  assert.deepEqual(await shownHeaders(page), [
    "select",
    "title",
    "status",
    "owner",
    "team",
    "email",
    "actions",
    "pleat-table-expander",
  ])
  const rows = page.locator("#container > table tbody tr:not([data-slot])")
  assert.equal(await rows.nth(1).getByRole("button", { name: "Show details" }).count(), 0)

  await rows.first().getByRole("button", { name: "Show details" }).click()
  const details = page.locator('[data-slot="pleat-table-details"]')
  const panel = details.locator('[data-slot="pleat-table-panel"][data-pleat-column="notes"]')
  assert.match(await panel.textContent(), /^Reproduced on Safari/)
  assert.equal(
    await panel.locator('[data-slot="pleat-table-panel-label"]').count(),
    0,
    "an empty header shows no label"
  )
  assert.equal(await panel.getAttribute("role"), null)
  assert.equal(await page.locator('[data-slot="pleat-measure"]').getByText("Reproduced on Safari").count(), 0)
  assert.equal(await details.locator("dl").count(), 0)

  await setWidth(page, 520)
  assert.equal(await page.locator("#container").getAttribute("data-layout"), "collapsed")
  assert.equal(await details.locator("td").count(), 2, "a spacer sits under the start-pinned select column")
  assert.ok((await details.locator('dl [data-slot="pleat-table-detail"]').count()) > 0, "folded fields join the panel")
  await panel.evaluate((node) =>
    node.insertAdjacentHTML("beforeend", '<div style="width: 2000px">Wide line items</div>')
  )
  assert.ok(
    await panel.evaluate((node) => node.scrollWidth > node.clientWidth),
    "wide content scrolls inside the panel"
  )
  assert.equal(
    await page.evaluate(() => document.documentElement.scrollWidth > document.documentElement.clientWidth),
    false
  )
  const [listBox, panelBox] = await Promise.all([details.locator("dl").boundingBox(), panel.boundingBox()])
  assert.ok(panelBox.y > listBox.y, "the panel follows the folded fields")
  assert.ok(Math.abs(panelBox.width - listBox.width) < 1, "the panel spans the full width")
  assert.deepEqual(errors, [])
})

test("without start columns, first-child padding lines the details up with the title", async (t) => {
  const { page, errors } = await open(t)
  await page.evaluate(async () => {
    window.pleat.destroy()
    const container = document.querySelector("#container")
    for (const cell of container.querySelectorAll("tr > :first-child")) cell.remove()
    document.head.insertAdjacentHTML(
      "beforeend",
      "<style>#container tr > :first-child { padding-inline-start: 32px }</style>"
    )
    const { mountPleatTable } = await import("/pleat-html.js")
    window.pleat = mountPleatTable(container)
    await window.settle()
  })
  await setWidth(page, 520)
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  const details = page.locator('[data-slot="pleat-table-details"]')
  assert.equal(await details.locator("td").count(), 1)
  const [title, term] = await Promise.all([
    firstRow(page)
      .locator('td[data-pleat-column="title"]')
      .evaluate((cell) => cell.getBoundingClientRect().left + parseFloat(getComputedStyle(cell).paddingLeft)),
    details
      .locator("dt")
      .first()
      .evaluate((node) => node.getBoundingClientRect().left),
  ])
  assert.ok(Math.abs(title - term) < 1, `details start at ${term}, title text at ${title}`)
  assert.deepEqual(errors, [])
})

test("edge cells take their own padding, whichever cells are shown", async (t) => {
  const { page, errors } = await open(t)
  const warnings = []
  page.on("console", (message) => message.type() === "warning" && warnings.push(message.text()))
  await page.evaluate(async () => {
    document.head.insertAdjacentHTML(
      "beforeend",
      "<style>#container [data-pleat-edge-start] { padding-inline-start: 32px } #container [data-pleat-edge-end] { padding-inline-end: 32px }</style>"
    )
    window.pleat.resetWidths()
    await window.settle()
  })
  const edgesByRow = () =>
    page
      .locator("#container > table tr")
      .evaluateAll((rows) =>
        rows.map((row) =>
          [...row.cells]
            .filter((cell) => cell.hasAttribute("data-pleat-edge-start") || cell.hasAttribute("data-pleat-edge-end"))
            .map((cell) =>
              [
                cell.dataset.pleatColumn ?? cell.dataset.slot ?? "details",
                cell.hasAttribute("data-pleat-edge-start") ? "start" : "",
                cell.hasAttribute("data-pleat-edge-end") ? "end" : "",
              ]
                .filter(Boolean)
                .join(" ")
            )
        )
      )
  const overflowing = () =>
    page
      // The select column has a fixed width narrower than its header text.
      .locator(
        "#container > table :is(th, td):not([hidden]):not([data-pleat-column=title], [data-pleat-column=select])"
      )
      .evaluateAll((cells) =>
        cells.filter((cell) => cell.scrollWidth > cell.clientWidth + 1).map((cell) => cell.dataset.pleatColumn)
      )

  await setWidth(page, 1100)
  assert.equal(await page.locator("#container").getAttribute("data-layout"), "table")
  assert.deepEqual((await edgesByRow())[0], ["select start", "actions end"])
  assert.deepEqual(await overflowing(), [])

  await setWidth(page, 520)
  assert.equal(await page.locator("#container").getAttribute("data-layout"), "collapsed")
  assert.deepEqual((await edgesByRow())[0], ["select start", "pleat-table-expander end"])
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  const [, body, details] = await edgesByRow()
  assert.deepEqual(body, ["select start", "pleat-table-expander end"])
  assert.deepEqual(details, ["details start", "details end"])
  assert.deepEqual(await overflowing(), [])

  const expanderGap = await firstRow(page)
    .locator("td[data-pleat-expander]")
    .evaluate((cell) => cell.getBoundingClientRect().right - cell.querySelector("button").getBoundingClientRect().right)
  assert.ok(expanderGap >= 32 - 0.5, `the expand button keeps the full end padding, got ${expanderGap}`)

  await page.evaluate(async () => {
    document.head.insertAdjacentHTML(
      "beforeend",
      "<style>.no-select [data-pleat-column=select] { display: none }</style>"
    )
    document.querySelector("#container").classList.add("no-select")
    await window.settle()
  })
  assert.deepEqual(
    (await edgesByRow())[0],
    ["title start", "pleat-table-expander end"],
    "a column hidden by CSS gives up its edge"
  )
  await page.evaluate(() => document.querySelector("#container").classList.remove("no-select"))

  await page.evaluate(async () => {
    const container = document.querySelector("#container")
    container.parentElement.style.display = "none"
    const original = new DOMParser().parseFromString(window.original, "text/html")
    container.querySelector("tbody").append(original.querySelector("tbody tr"))
    await window.settle()
  })
  assert.deepEqual(
    (await edgesByRow()).at(-1),
    ["select start", "pleat-table-expander end"],
    "rows added while the table is hidden get edges"
  )
  await page.evaluate(async () => {
    document.querySelector("#container").parentElement.style.display = ""
    await window.settle()
  })

  await setWidth(page, 200)
  assert.equal(await page.locator("#container").getAttribute("data-layout"), "stacked")
  assert.deepEqual((await edgesByRow())[0], ["select start", "title end"])
  assert.deepEqual(errors, [])
  assert.deepEqual(warnings, [])
})

test("pages can open rows themselves, veto toggles and render rows open on the server", async (t) => {
  const { page, errors } = await open(t)
  const result = await page.evaluate(async () => {
    window.pleat.destroy()
    const container = document.querySelector("#container")
    const [first, second, third] = container.querySelectorAll("tbody tr")
    third.setAttribute("data-expanded", "")
    const { mountPleatTable } = await import("/pleat-html.js")
    const pleat = mountPleatTable(container)
    await window.setWidth(520)
    const shown = () =>
      [first, second, third].flatMap((row, index) => (row.hasAttribute("data-expanded") ? [index] : []))
    const fromServer = shown()

    const toggles = []
    container.addEventListener("pleat:toggle", (event) => toggles.push(event.detail.open))
    pleat.setExpanded(first, true)
    const opened = { shown: shown(), isExpanded: pleat.isExpanded(first), toggles: toggles.length }

    const veto = (event) => event.preventDefault()
    container.addEventListener("pleat:toggle", veto)
    second.querySelector('[data-slot="pleat-table-expand"]').click()
    const vetoed = { shown: shown(), toggles: [...toggles] }
    container.removeEventListener("pleat:toggle", veto)
    second.querySelector('[data-slot="pleat-table-expand"]').click()

    let foreign = ""
    try {
      pleat.setExpanded(document.createElement("tr"), true)
    } catch (error) {
      foreign = error.message
    }
    const final = shown()
    pleat.destroy()
    return {
      fromServer,
      opened,
      vetoed,
      final,
      toggles,
      foreign,
      restored: third.getAttribute("data-expanded"),
      keptOpen: first.getAttribute("data-expanded"),
    }
  })
  assert.deepEqual(result.fromServer, [2])
  assert.deepEqual(result.opened, { shown: [0, 2], isExpanded: true, toggles: 0 })
  assert.deepEqual(result.vetoed, { shown: [0, 2], toggles: [true] })
  assert.deepEqual(result.final, [0, 1, 2])
  assert.deepEqual(result.toggles, [true, true])
  assert.match(result.foreign, /isn't in this table/)
  assert.equal(result.restored, "")
  assert.equal(result.keptOpen, "")
  assert.deepEqual(errors, [])
})

test("content written straight into a cell replaces it, even while the cell is folded", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  const teamCell = firstRow(page).locator('td[data-pleat-column="team"]')
  assert.equal(await teamCell.isHidden(), true)
  await page.evaluate(() => {
    document.querySelector('#container > table tbody tr td[data-pleat-column="team"]').textContent = "Checkout"
    window.pleat.refresh()
  })
  await firstRow(page).getByRole("button", { name: "Show details" }).click()
  const team = page.locator('[data-slot="pleat-table-details"] [data-pleat-column="team"] dd')
  assert.equal(await team.innerText(), "Checkout")
  await setWidth(page, 1100)
  assert.equal(await teamCell.innerText(), "Checkout")
  await page.evaluate(() => {
    document.querySelector('#container > table tbody tr td[data-pleat-column="team"]').textContent = "Growth"
    window.pleat.refresh()
  })
  assert.equal(await teamCell.innerText(), "Growth")
  assert.deepEqual(errors, [])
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

const BARE_TABLE = (id, rows) => `
  <div id="${id}" data-pleat data-pleat-expand-class="more" data-pleat-show-details="Mehr">
    <table class="grid">
      <thead><tr><th><span class="sr">Select</span></th><th>Title</th><th>Status</th><th>Owner</th><th>Team</th></tr></thead>
      <tbody>${rows}</tbody>
    </table>
  </div>`
const BARE_ROWS = `
  <tr><td><input type="checkbox"></td><td>Checkout fails when the cart holds a gift card</td><td>Open</td><td>Aisha Rasheed</td><td>Payments and Billing</td></tr>
  <tr><td><input type="checkbox"></td><td>Search ignores diacritics</td><td>Closed</td><td>Ibrahim Naseer</td><td>Discovery</td></tr>`
const NO_RESULTS = `<tr><td colspan="5">No issues found</td></tr>`

const BROKEN_TABLE = `<div id="broken" data-pleat><table><thead><tr><th></th></tr></thead><tbody><tr><td>x</td></tr></tbody></table></div>`

async function openStandalone(t, before = "") {
  const browser = await chromium.launch()
  t.after(() => browser.close())
  const page = await browser.newPage({ viewport: { width: 1200, height: 900 } })
  page.setDefaultTimeout(5000)
  const errors = []
  page.on("pageerror", (error) => errors.push(error.message))
  await page.route("http://pleat.test/**", (route) => {
    const path = new URL(route.request().url()).pathname
    if (path !== "/") return route.fulfill({ path: `public/pleat${path}` })
    return route.fulfill({
      contentType: "text/html",
      body: `<!doctype html>
      <style>body { font: 14px/1.4 sans-serif } .grid td, .grid th { padding: 6px 10px; white-space: nowrap }
        .sr { position: absolute; width: 1px; height: 1px; overflow: hidden; clip: rect(0 0 0 0); white-space: nowrap }</style>
      <body>${before}${BARE_TABLE("bare", BARE_ROWS)}${BARE_TABLE("empty", NO_RESULTS)}
      <script src="/pleat.min.js"></script></body>`,
    })
  })
  await page.goto("http://pleat.test/")
  await page.waitForFunction(() => document.querySelector("#bare").dataset.layout)
  return { page, errors }
}

const resize = (page, selector, width) =>
  page.evaluate(
    async ({ selector, width }) => {
      document.querySelector(selector).style.width = `${width}px`
      for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    },
    { selector, width }
  )

test("one script tag mounts unmarked tables with sensible defaults", async (t) => {
  const { page, errors } = await openStandalone(t)
  const layout = () => page.evaluate(() => window.Pleat.getPleatTable(document.querySelector("#bare")).layout)
  assert.equal((await layout()).kind, "table")
  const folds = []
  for (let width = 700; width >= 200; width -= 20) {
    await resize(page, "#bare", width)
    const { kind, hiddenColumnIds } = await layout()
    const key = `${kind}:${hiddenColumnIds}`
    if (folds.at(-1) !== key) folds.push(key)
  }
  assert.deepEqual(folds, [
    "table:",
    "collapsed:column-5",
    "collapsed:column-4,column-5",
    "collapsed:column-3,column-4,column-5",
    "stacked:column-3,column-4,column-5",
  ])

  await resize(page, "#bare", 420)
  const button = page.locator("#bare tbody tr").first().getByRole("button", { name: "Mehr" })
  assert.equal(await button.getAttribute("class"), "more")
  await button.click()
  const labels = { "column-3": "Status", "column-4": "Owner", "column-5": "Team" }
  const expected = (await layout()).hiddenColumnIds.map((id) => labels[id])
  assert.ok(expected.length > 0)
  assert.deepEqual(await page.locator('#bare [data-slot="pleat-table-details"] dt').allInnerTexts(), expected)

  assert.equal(await page.locator("#empty > table tbody td").innerText(), "No issues found")
  assert.equal(
    await page
      .locator("#empty > table tbody td")
      .evaluate((cell) => cell.hasAttribute("data-pleat-edge-start") && cell.hasAttribute("data-pleat-edge-end")),
    true,
    "a message row spans both edges"
  )
  assert.equal(await page.locator('#empty > table [data-slot="pleat-table-expand"]').count(), 0)
  assert.deepEqual(errors, [])
})

test("tables added, replaced or removed later are mounted and released", async (t) => {
  const { page, errors } = await openStandalone(t)
  await page.evaluate(
    async (html) => {
      document.body.insertAdjacentHTML("beforeend", html)
      await new Promise(requestAnimationFrame)
    },
    BARE_TABLE("added", BARE_ROWS)
  )
  await page.waitForFunction(() => document.querySelector("#added").dataset.layout)

  const replaced = await page.evaluate(async (html) => {
    const container = document.querySelector("#added")
    const before = window.Pleat.getPleatTable(container)
    container.innerHTML = html
    await new Promise((resolve) => setTimeout(resolve))
    const after = window.Pleat.getPleatTable(container)
    return after !== before && after.table === container.querySelector("table")
  }, `<table class="grid"><thead><tr><th>Name</th><th>City</th></tr></thead><tbody><tr><td>Ada</td><td>London</td></tr></tbody></table>`)
  assert.equal(replaced, true)

  const released = await page.evaluate(async () => {
    const container = document.querySelector("#added")
    container.remove()
    await new Promise((resolve) => setTimeout(resolve))
    return (
      window.Pleat.getPleatTable(container) === undefined && !container.querySelector('[data-slot="pleat-measure"]')
    )
  })
  assert.equal(released, true)
  assert.deepEqual(errors, [])
})

test("removing an expanded row takes its details with it", async (t) => {
  const { page, errors } = await openStandalone(t)
  await resize(page, "#bare", 420)
  await page.locator("#bare tbody tr").first().getByRole("button", { name: "Mehr" }).click()
  assert.equal(await page.locator('#bare [data-slot="pleat-table-details"]').count(), 1)
  await page.evaluate(async () => {
    document.querySelector("#bare tbody tr").remove()
    await new Promise((resolve) => setTimeout(resolve))
  })
  assert.equal(await page.locator('#bare [data-slot="pleat-table-details"]').count(), 0)
  assert.equal(await page.locator("#bare > table tbody tr").count(), 1)
  assert.deepEqual(errors, [])
})

test("a broken table reports its error without stopping the tables after it", async (t) => {
  const { page, errors } = await openStandalone(t, BROKEN_TABLE)
  assert.equal(await page.locator("#bare").getAttribute("data-layout"), "table")
  assert.equal(await page.evaluate(() => window.Pleat.getPleatTable(document.querySelector("#broken"))), undefined)
  assert.match(errors.join(), /exactly one title column/)
  await page.evaluate((html) => document.body.insertAdjacentHTML("beforeend", html), BARE_TABLE("added", BARE_ROWS))
  await page.waitForFunction(() => document.querySelector("#added").dataset.layout)
})

test("manual mounts register, destroy releases them and remounting is guarded", async (t) => {
  const { page, errors } = await openStandalone(t)
  const result = await page.evaluate(async (html) => {
    const { Pleat } = window
    const bare = document.querySelector("#bare")
    Pleat.getPleatTable(bare).destroy()
    const releasedOnDestroy = Pleat.getPleatTable(bare) === undefined
    Pleat.mountPleatTables()
    const remounted = Pleat.getPleatTable(bare) !== undefined
    let doubleMount = ""
    try {
      Pleat.mountPleatTable(bare)
    } catch (error) {
      doubleMount = error.message
    }

    const manual = document.createElement("div")
    manual.innerHTML = html
    document.body.append(manual)
    const instance = Pleat.mountPleatTable(manual)
    const found = Pleat.getPleatTable(manual) === instance

    // A page cache stores the enhanced markup, then restores it into a fresh element.
    const restored = document.createElement("div")
    restored.innerHTML = manual.innerHTML
    let cached = ""
    try {
      Pleat.mountPleatTable(restored)
    } catch (error) {
      cached = error.message
    }
    return { releasedOnDestroy, remounted, doubleMount, found, cached }
  }, `<table><thead><tr><th>Name</th><th>City</th></tr></thead><tbody><tr><td>Ada</td><td>London</td></tr></tbody></table>`)
  assert.equal(result.releasedOnDestroy, true)
  assert.equal(result.remounted, true)
  assert.match(result.doubleMount, /already mounted/)
  assert.equal(result.found, true)
  assert.match(result.cached, /already enhanced/)
  assert.deepEqual(errors, [])
})

test("tables keep mounting after a navigation replaces the body", async (t) => {
  const { page, errors } = await openStandalone(t)
  await page.evaluate(
    (html) => {
      const body = document.createElement("body")
      body.innerHTML = html
      document.body.replaceWith(body)
    },
    BARE_TABLE("next", BARE_ROWS)
  )
  await page.waitForFunction(() => document.querySelector("#next").dataset.layout)
  assert.deepEqual(errors, [])
})

test("captions stay first and row clicks a page handles itself don't toggle", async (t) => {
  const { page, errors } = await openStandalone(t)
  const result = await page.evaluate(async () => {
    const container = document.createElement("div")
    container.innerHTML = `<table><caption>Issues</caption><colgroup><col style="width: 50%"><col></colgroup><thead><tr><th>Name</th><th>City</th></tr></thead><tbody><tr><td>Ada</td><td>London</td></tr></tbody></table>`
    document.body.append(container)
    const original = container.innerHTML
    const pleat = window.Pleat.mountPleatTable(container)
    container.style.width = "40px"
    for (let i = 0; i < 3; i++) await new Promise(requestAnimationFrame)
    const table = container.querySelector("table")
    const captionFirst = table.firstElementChild.tagName === "CAPTION"
    const row = table.tBodies[0].rows[0]
    const handled = (event) => event.preventDefault()
    row.addEventListener("click", handled)
    row.cells[0].click()
    const toggledWhenHandled = row.dataset.expanded !== undefined
    row.removeEventListener("click", handled)
    row.cells[0].click()
    const toggled = row.dataset.expanded !== undefined
    row.cells[0].click()
    pleat.destroy()
    return { captionFirst, toggledWhenHandled, toggled, restored: container.innerHTML === original }
  })
  assert.deepEqual(result, { captionFirst: true, toggledWhenHandled: false, toggled: true, restored: true })
  assert.deepEqual(errors, [])
})

test("border spacing counts toward the width, so separated cells never overflow", async (t) => {
  const { page, errors } = await open(t)
  await page.evaluate(async () => {
    window.pleat.destroy()
    document.querySelector(".grid").style.cssText = "border-collapse: separate; border-spacing: 8px"
    const { mountPleatTable } = await import("/pleat-html.js")
    window.pleat = mountPleatTable(document.querySelector("#container"))
    await window.settle()
  })
  const overflows = []
  for (let width = 900; width >= 300; width -= 16) {
    await setWidth(page, width)
    // Undercounted spacing comes out of the title, squeezing it below the width Pleat reserved for it.
    const titleWidth = await page.evaluate(() => {
      const container = document.querySelector("#container")
      if (container.dataset.layout === "stacked") return Infinity
      return container.querySelector(':scope > table th[data-pleat-column="title"]').getBoundingClientRect().width
    })
    if (titleWidth < 139) overflows.push(`${width}: title ${titleWidth}`)
  }
  assert.deepEqual(overflows, [])
  assert.deepEqual(errors, [])
})

test("styles that miss the measuring copy get one warning", async (t) => {
  const { page, errors } = await open(t)
  const warnings = []
  page.on("console", (message) => message.type() === "warning" && warnings.push(message.text()))
  const remount = (css) =>
    page.evaluate(async (css) => {
      window.pleat.destroy()
      document.head.insertAdjacentHTML("beforeend", `<style>${css}</style>`)
      const { mountPleatTable } = await import("/pleat-html.js")
      window.pleat = mountPleatTable(document.querySelector("#container"))
      await window.settle()
    }, css)
  await remount("")
  assert.deepEqual(warnings, [])
  await remount("#container > table td { padding-left: 40px }")
  assert.equal(warnings.length, 1)
  assert.match(warnings[0], /column "select".*padding-left/)
  await remount("#container > table th { padding-right: 40px }")
  assert.equal(warnings.length, 2)
  assert.match(warnings[1], /column "select".*padding-right/)
  assert.deepEqual(errors, [])
})

const roleOf = (page, id) =>
  page.evaluate((id) => {
    const { layout } = window.Pleat.getPleatTable(document.querySelector(`#${id}`))
    return Object.fromEntries(layout.columns.map((column) => [column.id, column.role]))
  }, id)

test("roles come from visible header text, however the header is styled or hidden", async (t) => {
  const { page, errors } = await openStandalone(t)
  await page.evaluate(() => {
    const head = (cells) => `<thead><tr>${cells}</tr></thead><tbody><tr>${"<td>x</td>".repeat(4)}</tr></tbody>`
    document.body.insertAdjacentHTML(
      "beforeend",
      `
      <style>.contents { display: contents } .d-none { display: none }</style>
      <div id="contents" data-pleat><table>${head('<th><span class="sr">Select</span></th><th><span class="contents">Name</span></th><th>City</th><th aria-label="Starred" data-pleat-role="optional"><svg width="12" height="12"></svg></th>')}</table></div>
      <div id="responsive" data-pleat><table>${head('<th><span class="sr">Select</span></th><th>Name</th><th class="d-none">City</th><th>Team</th>')}</table></div>
      <div id="tab" data-pleat hidden><table>${head('<th><span class="sr">Select</span></th><th>Name</th><th>City</th><th></th>')}</table></div>`
    )
  })
  await page.waitForFunction(() => document.querySelector("#responsive").dataset.layout)
  assert.deepEqual(await roleOf(page, "contents"), {
    "column-1": "pinned",
    "column-2": "title",
    "column-3": "optional",
    "column-4": "optional",
  })
  assert.deepEqual(await roleOf(page, "responsive"), {
    "column-1": "pinned",
    "column-2": "title",
    "column-3": "optional",
    "column-4": "optional",
  })

  assert.equal(
    await page.evaluate(() => window.Pleat.getPleatTable(document.querySelector("#tab")).layout.columns.length),
    0
  )
  await page.evaluate(() => {
    document.querySelector("#tab").hidden = false
  })
  await page.waitForFunction(() => document.querySelector("#tab").dataset.layout)
  assert.deepEqual(await roleOf(page, "tab"), {
    "column-1": "pinned",
    "column-2": "title",
    "column-3": "optional",
    "column-4": "pinned",
  })

  await resize(page, "#contents", 60)
  await page.locator("#contents tbody tr").first().getByRole("button").click()
  assert.ok((await page.locator('#contents [data-slot="pleat-table-details"] dt').allInnerTexts()).includes("Starred"))
  assert.deepEqual(errors, [])
})

test("a table without a title column gets a clear error and stays untouched", async (t) => {
  const { page } = await openStandalone(t)
  const result = await page.evaluate(() => {
    const container = document.createElement("div")
    container.innerHTML = `<table><thead><tr><th></th><th></th></tr></thead><tbody><tr><td>a</td><td>b</td></tr></tbody></table>`
    document.body.append(container)
    const before = container.innerHTML
    try {
      window.Pleat.mountPleatTable(container)
      return "mounted"
    } catch (error) {
      return { message: error.message, untouched: container.innerHTML === before }
    }
  })
  assert.match(result.message, /exactly one title column/)
  assert.equal(result.untouched, true)
})

test("a container without a box of its own gets a clear error", async (t) => {
  const { page } = await openStandalone(t)
  const message = await page.evaluate(() => {
    const container = document.createElement("div")
    container.style.display = "contents"
    container.innerHTML = `<table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>`
    document.body.append(container)
    try {
      window.Pleat.mountPleatTable(container)
      return "mounted"
    } catch (error) {
      return error.message
    }
  })
  assert.match(message, /display: contents/)
})

test("invalid column IDs and spans leave the original table ready to fix and retry", async (t) => {
  const { page } = await open(t)
  const failures = await page.evaluate(async () => {
    const { mountPleatTable, getPleatTable } = await import("/pleat-html.js")
    const cases = [
      ['<th data-pleat-column="column-2">Name</th><th>City</th>', "<td>Ada</td><td>London</td>"],
      ['<th colspan="2">Name</th><th>City</th>', "<td>Ada</td><td>London</td>"],
      ["<th>Name</th><th>City</th>", '<td rowspan="2">Ada</td><td>London</td>'],
      ['<th rowspan="0">Name</th><th>City</th>', "<td>Ada</td><td>London</td>"],
    ]
    return cases.map(([head, body]) => {
      const container = document.createElement("div")
      document.body.append(container)
      container.innerHTML = `<table><thead><tr>${head}</tr></thead><tbody><tr>${body}</tr></tbody></table>`
      const before = container.outerHTML
      try {
        mountPleatTable(container)
        return "mounted"
      } catch (error) {
        if (container.outerHTML !== before || getPleatTable(container)) return "modified"
        return error.message
      } finally {
        container.remove()
      }
    })
  })
  assert.match(failures[0], /Duplicate ID/)
  assert.match(failures[1], /span/)
  assert.match(failures[2], /one cell per column/)
  assert.match(failures[3], /span/)
})

test("destroy stays in effect after observer delivery and a scoped scan includes its root", async (t) => {
  const { page, errors } = await openStandalone(t)
  const states = await page.evaluate(async () => {
    const container = document.querySelector("#bare")
    Pleat.getPleatTable(container).destroy()
    await new Promise(requestAnimationFrame)
    const released = !Pleat.getPleatTable(container)
    Pleat.mountPleatTables(container)
    return [released, Boolean(Pleat.getPleatTable(container))]
  })
  assert.deepEqual(states, [true, true])
  assert.deepEqual(errors, [])
})

test("detached rows can be reinserted with their original controls and open state", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 180)
  const result = await page.evaluate(async () => {
    const body = pleat.table.tBodies[0]
    const row = body.rows[0]
    const input = document.querySelector("#owner-1")
    pleat.setExpanded(row, true)
    input.value = "Edited"
    row.remove()
    await window.settle()
    const detached = [row.cells.length, row.contains(input)]
    body.append(row)
    await window.settle()
    return [detached, row.nextElementSibling?.contains(input), input.value, pleat.isExpanded(row)]
  })
  assert.deepEqual(result, [[7, true], true, "Edited", true])
  assert.deepEqual(errors, [])
})

test("a stale hidden-table handle cannot destroy a newer mount", async (t) => {
  const { page } = await open(t)
  const registered = await page.evaluate(async () => {
    const { mountPleatTable, getPleatTable } = await import("/pleat-html.js")
    const container = document.querySelector("#container")
    pleat.destroy()
    container.hidden = true
    const first = mountPleatTable(container)
    first.destroy()
    const second = mountPleatTable(container)
    first.destroy()
    return getPleatTable(container) === second
  })
  assert.equal(registered, true)
})

test("a throwing button factory or first layout callback leaves a clean, reusable table", async (t) => {
  const { page, errors } = await open(t)
  const attempts = await page.evaluate(async () => {
    const { mountPleatTable, getPleatTable } = await import("/pleat-html.js")
    pleat.destroy()
    const container = document.querySelector("#container")
    const original = container.outerHTML
    let buttons = 0
    const results = []
    for (const options of [
      {
        createExpandButton() {
          if (++buttons === 2) throw new Error("factory")
          return document.createElement("button")
        },
      },
      {
        onLayoutChange() {
          throw new Error("layout")
        },
      },
    ]) {
      try {
        mountPleatTable(container, options)
      } catch (error) {
        results.push([error.message, !getPleatTable(container), container.outerHTML === original])
      }
    }
    if (container.outerHTML === original) results.push(mountPleatTable(container).layout.kind)
    return results
  })
  assert.deepEqual(attempts, [["factory", true, true], ["layout", true, true], "table"])
  assert.deepEqual(errors, [])
})

test("the watcher releases removed subtrees and respects later manual mounts", async (t) => {
  const { page, errors } = await openStandalone(t)
  const state = await page.evaluate(async () => {
    const wrapper = document.createElement("section")
    const bare = document.querySelector("#bare")
    const empty = document.querySelector("#empty")
    document.body.append(wrapper)
    wrapper.append(bare, empty)
    const original = Pleat.getPleatTable(bare)
    await new Promise(requestAnimationFrame)
    const moved = Pleat.getPleatTable(bare) === original
    original.destroy()
    const manual = Pleat.mountPleatTable(bare)
    wrapper.remove()
    await new Promise(requestAnimationFrame)
    const retained = Pleat.getPleatTable(bare) === manual
    manual.destroy()
    return { moved, retained, released: !Pleat.getPleatTable(empty) }
  })
  assert.deepEqual(state, { moved: true, retained: true, released: true })
  assert.deepEqual(errors, [])
})

test("removing an outer row releases nested automatic tables", async (t) => {
  const inner = BARE_TABLE("inner", BARE_ROWS)
  const outer = BARE_TABLE("outer", BARE_ROWS.replace("Open", inner))
  const { page, errors } = await openStandalone(t, outer)
  const released = await page.evaluate(async () => {
    const nested = document.querySelector("#inner")
    if (!Pleat.getPleatTable(nested)) throw new Error("inner table never mounted")
    document.querySelector("#outer tbody tr").remove()
    await new Promise(requestAnimationFrame)
    return !Pleat.getPleatTable(nested)
  })
  assert.equal(released, true)
  assert.deepEqual(errors, [])
})

test("an empty automatic wrapper can receive a table later", async (t) => {
  const { page, errors } = await openStandalone(t, '<div id="later" data-pleat></div>')
  const mounted = await page.evaluate(async () => {
    const later = document.querySelector("#later")
    later.innerHTML = "<table><thead><tr><th>Name</th></tr></thead><tbody><tr><td>Ada</td></tr></tbody></table>"
    await new Promise(requestAnimationFrame)
    return Boolean(Pleat.getPleatTable(later))
  })
  assert.equal(mounted, true)
  assert.deepEqual(errors, [])
})

test("direct cell edits survive immediate removal, reinsertion and destroy", async (t) => {
  const { page, errors } = await open(t)
  const values = await page.evaluate(async () => {
    const body = pleat.table.tBodies[0]
    const row = body.rows[0]
    const cell = row.cells[2]
    cell.textContent = "New"
    row.remove()
    await settle()
    const detached = cell.textContent
    body.append(row)
    await settle()
    const reinserted = cell.textContent
    cell.textContent = "Final"
    pleat.destroy()
    return [detached, reinserted, cell.textContent]
  })
  assert.deepEqual(values, ["New", "New", "Final"])
  assert.deepEqual(errors, [])
})

test("a second header row keeps filters aligned and restores their values", async (t) => {
  const filters =
    '<tr><th></th><th><input aria-label="Title filter"></th><th></th><th></th><th><input aria-label="Team filter"></th></tr>'
  const { page, errors } = await openStandalone(
    t,
    BARE_TABLE("filters", BARE_ROWS).replace("</thead>", `${filters}</thead>`)
  )
  const filter = page.getByRole("textbox", { name: "Team filter" })
  await filter.fill("Sales")
  await resize(page, "#filters", 230)
  const rows = page.locator("#filters > table thead tr")
  const hidden = await rows.evaluateAll((rows) => rows.map((row) => [...row.cells].map((cell) => cell.hidden)))
  assert.deepEqual(hidden[1], hidden[0])
  assert.equal(await filter.isVisible(), false)
  await resize(page, "#filters", 1000)
  assert.equal(await filter.inputValue(), "Sales")
  await page.locator("#filters").evaluate((node) => Pleat.getPleatTable(node).destroy())
  assert.equal(await rows.last().innerHTML(), filters.slice(4, -5))
  assert.deepEqual(errors, [])
})

test("the htmx history recipe saves clean markup and remounts after a partial swap", async (t) => {
  const { page, errors } = await openStandalone(t)
  const docs = readFileSync("src/content/docs/html.mdx", "utf8")
  const recipe = docs
    .split("```js\n")
    .find((snippet) => snippet.startsWith('document.addEventListener("htmx:beforeHistorySave"'))
  await page.addScriptTag({ content: recipe.split("```")[0] })
  const result = await page.evaluate(async (rows) => {
    document.dispatchEvent(new Event("htmx:beforeHistorySave"))
    const original = document.body.innerHTML
    const clean = !document.querySelector('[data-slot="pleat-measure"]')
    document.querySelector("#empty tbody").innerHTML = rows
    await new Promise(requestAnimationFrame)
    const active = () => ["bare", "empty"].every((id) => Pleat.getPleatTable(document.getElementById(id)))
    const afterSwap = active()
    document.body.innerHTML = original
    await new Promise(requestAnimationFrame)
    return [clean, afterSwap, active()]
  }, BARE_ROWS)
  assert.deepEqual(result, [true, true, true])
  assert.deepEqual(errors, [])
})

test("appended and prepended nodes survive refresh, removal and immediate teardown in order", async (t) => {
  const { page, errors } = await open(t)
  const result = await page.evaluate(async () => {
    const body = pleat.table.tBodies[0]
    const cells = [...body.rows].map((row) => row.cells[2])
    const original = cells.map((cell) => cell.textContent)
    const [first, second, third] = cells
    const append = (cell) => {
      cell.prepend("(")
      cell.append(")")
    }
    append(first)
    pleat.refresh()
    append(second)
    body.rows[1].remove()
    await settle()
    append(third)
    pleat.destroy()
    return cells.map((cell, index) => cell.textContent === `(${original[index]})`)
  })
  assert.deepEqual(result, [true, true, true])
  assert.deepEqual(errors, [])
})

test("short, full-width, grouped and empty secondary headers survive teardown", async (t) => {
  const filters =
    '<tr><td colspan="5">Filters</td></tr><tr></tr><tr><th>Short</th></tr><tr hidden=""><th rowspan="2">Group</th></tr><tr><th colspan="2">Item</th><th colspan="3">Details</th></tr>'
  const { page, errors } = await openStandalone(
    t,
    BARE_TABLE("groups", BARE_ROWS).replace("</thead>", `${filters}</thead>`)
  )
  const state = await page.locator("#groups").evaluate((root) => {
    const table = Pleat.getPleatTable(root)
    table?.destroy()
    return [Boolean(table), root.querySelector("thead").innerHTML]
  })
  assert.equal(state[0], true)
  assert.ok(state[1].endsWith(filters))
  assert.deepEqual(errors, [])
})

test("nested tables mount after swaps and never revive a destroyed parent", async (t) => {
  const { page, errors } = await openStandalone(t)
  const result = await page.evaluate(
    async (html) => {
      const outer = document.querySelector("#bare")
      const cell = outer.querySelector("tbody td")
      cell.firstElementChild.insertAdjacentHTML("beforeend", html)
      await new Promise(requestAnimationFrame)
      const inner = document.querySelector("#inner")
      const added = Boolean(Pleat.getPleatTable(inner))
      outer.innerHTML = `<table><thead><tr><th>Name</th><th>Data</th></tr></thead><tbody><tr><td>x</td><td>${html}</td></tr></tbody></table>`
      await new Promise(requestAnimationFrame)
      const swapped = Boolean(Pleat.getPleatTable(document.querySelector("#inner")))
      const released = !Pleat.getPleatTable(inner)
      Pleat.getPleatTable(outer).destroy()
      await new Promise(requestAnimationFrame)
      return { added, swapped, released, remounted: Boolean(Pleat.getPleatTable(outer)) }
    },
    BARE_TABLE("inner", BARE_ROWS)
  )
  assert.deepEqual(result, { added: true, swapped: true, released: true, remounted: false })
  assert.deepEqual(errors, [])
})

test("removing the automatic marker releases a detached wrapper", async (t) => {
  const { page, errors } = await openStandalone(t)
  assert.ok(
    await page.evaluate(async () => {
      const root = document.querySelector("#bare")
      root.removeAttribute("data-pleat")
      root.remove()
      await new Promise(requestAnimationFrame)
      return !Pleat.getPleatTable(root) && !root.querySelector('[data-slot="pleat-measure"]')
    })
  )
  assert.deepEqual(errors, [])
})

test("folded cells distinguish appending from replacing and clearing content", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  const values = await page.evaluate(() => {
    const row = pleat.table.tBodies[0].rows[0]
    const cell = row.cells[4]
    pleat.setExpanded(row, true)
    const team = () => row.nextElementSibling.querySelector('[data-pleat-column="team"] dd')?.textContent
    cell.prepend("Team ")
    cell.append("!")
    pleat.refresh()
    const added = team()
    cell.textContent = "New"
    pleat.refresh()
    const replaced = team()
    cell.textContent = ""
    pleat.refresh()
    const cleared = team()
    pleat.destroy()
    return [added, replaced, cleared, cell.textContent]
  })
  assert.deepEqual(values, ["Team Payments!", "New", undefined, ""])
  assert.deepEqual(errors, [])
})

test("replacement filters fold and a full-width header follows the physical columns", async (t) => {
  const banner = '<tr><th colspan="5">Filters</th></tr>'
  const { page, errors } = await openStandalone(
    t,
    BARE_TABLE("filters", BARE_ROWS).replace("</thead>", `${banner}</thead>`)
  )
  await resize(page, "#filters", 230)
  const result = await page.locator("#filters").evaluate((root) => {
    const instance = Pleat.getPleatTable(root)
    const { table } = instance
    const banner = table.tHead.rows[1]
    const spansTable = banner.cells[0].colSpan === table.querySelectorAll("col").length
    banner.outerHTML = `<tr>${"<th></th>".repeat(5)}</tr>`
    instance.refresh()
    const hidden = [...table.tHead.rows].map((row) => [...row.cells].map((cell) => cell.hidden))
    return { spansTable, restored: banner.cells[0].colSpan, hidden }
  })
  assert.equal(result.spansTable, true)
  assert.equal(result.restored, 5)
  assert.deepEqual(result.hidden[0], result.hidden[1])
  assert.deepEqual(errors, [])
})

test("a marker on the table itself points to the required wrapper", async (t) => {
  const { errors } = await openStandalone(t, "<table data-pleat></table>")
  assert.equal(errors.length, 1)
  assert.match(errors[0], /wrapper/)
})

test("refresh reads replacement cells and keeps focus on an appended control", async (t) => {
  const { page, errors } = await open(t)
  await setWidth(page, 520)
  const result = await page.evaluate(() => {
    const row = pleat.table.tBodies[0].rows[0]
    row.innerHTML = "<td></td><td>New title</td><td>Ready</td><td>Ada</td><td>Team</td><td>Email</td><td></td>"
    pleat.refresh()
    const input = document.createElement("input")
    row.cells[1].append(input)
    input.focus()
    pleat.refresh()
    const focused = document.activeElement === input
    const hidden = row.cells[5].hidden
    pleat.destroy()
    return [focused, hidden, row.cells.length, row.cells[1].textContent]
  })
  assert.deepEqual(result, [true, true, 7, "New title"])
  assert.deepEqual(errors, [])
})
