import assert from "node:assert/strict"
import { readFileSync } from "node:fs"
import { posix } from "node:path"
import { test } from "node:test"

test("standalone registry items keep their dependency boundaries and resolve local imports", () => {
  for (const name of ["table-core", "table-html", "use-pleat-layout", "table-react"]) {
    const item = JSON.parse(readFileSync(`public/r/${name}.json`, "utf8"))
    const isFrameworkFree = name === "table-core" || name === "table-html"
    const forbidden = isFrameworkFree ? /@tanstack|\breact\b/ : /@tanstack/
    assert.doesNotMatch(JSON.stringify(item.dependencies ?? []), forbidden)
    for (const file of item.files) {
      assert.equal(file.content, readFileSync(file.path, "utf8"))
      assert.doesNotMatch(file.content, forbidden)
      // Webpack resolves extensionless TS imports but cannot substitute .ts for an explicit .js.
      for (const [, path] of file.content.matchAll(/from "(\.\/[^"]+)"/g)) {
        const target = posix.join(posix.dirname(file.path), path)
        assert.ok(item.files.some((source) => source.path === target + ".ts" || source.path === target + ".tsx"), path)
      }
    }
  }
})
