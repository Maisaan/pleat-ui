import { readFileSync } from "node:fs"
import { resolve } from "node:path"
import { codeToHtml } from "shiki"
import type { Plugin } from "vite"

import { REGISTRY_URL } from "../src/lib/site.ts"

// Rewrites this repo's registry imports to the paths shadcn installs into (components.json aliases).
function withInstalledImports(code: string) {
  return code
    .replace(/@\/registry\/new-york\/ui\//g, "@/components/ui/")
    .replace(/@\/registry\/new-york\/blocks\/[^/]+\/(components|hooks|lib)\//g, "@/$1/")
}

export type SnippetLang = "tsx" | "bash" | "json"

export function snippets(watch: (path: string) => void) {
  function example(file: string) {
    const path = resolve("src/components/examples", file)
    watch(path)
    return { code: withInstalledImports(readFileSync(path, "utf8")), lang: "tsx" as const }
  }
  const bash = (code: string) => ({ code, lang: "bash" as const })

  return {
    installCore: bash(`npx shadcn@latest add ${REGISTRY_URL}/table-core.json`),
    installHtml: bash(`npx shadcn@latest add ${REGISTRY_URL}/table-html.json`),
    installHook: bash(`npx shadcn@latest add ${REGISTRY_URL}/use-pleat-layout.json`),
    installReact: bash(`npx shadcn@latest add ${REGISTRY_URL}/table-react.json`),
    installTable: bash(`npx shadcn@latest add ${REGISTRY_URL}/table.json`),
    installPagination: bash(`npx shadcn@latest add ${REGISTRY_URL}/table-pagination.json`),
    installNamespaced: bash("npx shadcn@latest add @pleat/table"),
    registries: {
      code: JSON.stringify({ registries: { "@pleat": `${REGISTRY_URL}/{name}.json` } }, null, 2),
      lang: "json" as const,
    },
    reactIssueTable: example("react-issue-table.tsx"),
    issueTable: example("issue-table.tsx"),
    teamIssueTable: example("team-issue-table.tsx"),
    paginatedTable: example("paginated-issue-table.tsx"),
  }
}

export type ExampleName = keyof ReturnType<typeof snippets>

const INSTALL_FOLDER: Record<string, string> = {
  "registry:component": "components",
  "registry:hook": "hooks",
  "registry:lib": "lib",
}

type RegistryItem = {
  name: string
  dependencies?: string[]
  registryDependencies?: string[]
  files: { path: string; type: string }[]
}

const SOURCE_ITEMS = ["table-core", "table-html", "table-react", "table", "table-pagination"] as const
export type RegistrySourceName = typeof SOURCE_ITEMS[number]

function highlight(code: string, lang: SnippetLang) {
  return codeToHtml(code, {
    lang,
    themes: { light: "github-light", dark: "github-dark" },
    defaultColor: false,
  })
}

async function registrySources(watch: (path: string) => void) {
  const registryPath = resolve("registry.json")
  watch(registryPath)
  const { items } = JSON.parse(readFileSync(registryPath, "utf8")) as { items: RegistryItem[] }
  // Registry items share files. Highlight and ship each source only once.
  const files = new Map<string, string>()
  const entries = await Promise.all(SOURCE_ITEMS.map(async (name) => {
    const item = items.find((candidate) => candidate.name === name)
    if (!item) throw new Error(`registry.json has no item named ${name}`)
    const dependencies = item.dependencies?.length ? `npm install ${item.dependencies.join(" ")}` : undefined
    const components = item.registryDependencies?.length ? `npx shadcn@latest add ${item.registryDependencies.join(" ")}` : undefined
    const targets = item.files.map((file) => {
      const target = `${INSTALL_FOLDER[file.type]}/${file.path.split("/").at(-1)}`
      files.set(target, file.path)
      return target
    })
    return [name, {
      dependencies: dependencies && { code: dependencies, html: await highlight(dependencies, "bash"), lang: "bash" },
      components: components && { code: components, html: await highlight(components, "bash"), lang: "bash" },
      targets,
    }]
  }))
  const sources = await Promise.all([...files].map(async ([target, file]) => {
    const path = resolve(file)
    watch(path)
    const code = withInstalledImports(readFileSync(path, "utf8"))
    return [target, { code, html: await highlight(code, "tsx"), lang: "tsx" }]
  }))
  return { items: Object.fromEntries(entries), files: Object.fromEntries(sources) }
}

// Share pre-highlighted examples between the static HTML and client-side navigation.
export function docsExamples(): Plugin {
  return {
    name: "pleat-docs-examples",
    resolveId(id) {
      if (id === "virtual:examples" || id === "virtual:registry-sources") return `\0${id}`
    },
    async load(id) {
      const watch = (path: string) => this.addWatchFile(path)
      if (id === "\0virtual:registry-sources") {
        return `export default ${JSON.stringify(await registrySources(watch))}`
      }
      if (id !== "\0virtual:examples") return
      const entries = await Promise.all(Object.entries(snippets(watch)).map(async ([name, { code, lang }]) => (
        [name, { code, html: await highlight(code, lang), lang }]
      )))
      return `export default ${JSON.stringify(Object.fromEntries(entries))}`
    },
  }
}
