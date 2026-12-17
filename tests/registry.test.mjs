import assert from "node:assert/strict"
import { copyFileSync, mkdtempSync, readFileSync, rmSync } from "node:fs"
import { tmpdir } from "node:os"
import { join, posix } from "node:path"
import { test } from "node:test"
import { pathToFileURL } from "node:url"

const registry = JSON.parse(readFileSync("registry.json", "utf8"))

test("all registry downloads match their sources and include local imports", () => {
  assert.deepEqual(JSON.parse(readFileSync("public/r/registry.json", "utf8")), registry)
  for (const { name, files } of registry.items) {
    const item = JSON.parse(readFileSync(`public/r/${name}.json`, "utf8"))
    assert.deepEqual(
      item.files.map(({ path }) => path),
      files.map(({ path }) => path)
    )
    const available = new Set(files.map(({ path }) => path.replace(/\.tsx?$/, "")))
    for (const dependency of item.registryDependencies ?? []) {
      const local = registry.items.find((entry) => dependency === `${registry.homepage}/r/${entry.name}.json`)
      for (const file of local?.files ?? []) available.add(file.path.replace(/\.tsx?$/, ""))
    }

    for (const file of item.files) {
      assert.equal(file.content, readFileSync(file.path, "utf8"), file.path)
      for (const [, path] of file.content.matchAll(/from "(\.\/[^"]+|@\/registry\/new-york\/blocks\/[^"]+)"/g)) {
        const target = path.startsWith("@/") ? path.slice(2) : posix.join(posix.dirname(file.path), path)
        assert.ok(available.has(target), `${name} is missing ${target}`)
      }
    }
  }
})

test("standalone registry items keep their dependency boundaries", () => {
  for (const name of ["table-core", "table-html", "use-pleat-layout", "table-react"]) {
    const item = JSON.parse(readFileSync(`public/r/${name}.json`, "utf8"))
    const isFrameworkFree = name === "table-core" || name === "table-html"
    const forbidden = isFrameworkFree ? /@tanstack|\breact\b/ : /@tanstack/
    assert.doesNotMatch(JSON.stringify(item.dependencies ?? []), forbidden)
    for (const file of item.files) assert.doesNotMatch(file.content, forbidden)
  }
})

test("documented browser modules work without unpublished shared chunks", async (t) => {
  const folder = mkdtempSync(join(tmpdir(), "pleat-modules-"))
  t.after(() => rmSync(folder, { recursive: true }))
  for (const name of ["layout", "dom", "html", "auto"]) {
    const file = `pleat-${name}.js`
    const target = join(folder, file)
    copyFileSync(join("public/pleat", file), target)
    await import(pathToFileURL(target).href)
  }
})
