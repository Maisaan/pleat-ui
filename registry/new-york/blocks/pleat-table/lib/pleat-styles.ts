// A document stylesheet cannot be adopted directly. Parse each loaded sheet once
// per document and share the constructed copy across all its measurement roots.
type Scope = Document | ShadowRoot
type Mirror = { rules: CSSRuleList; count: number; media: string; sheet: CSSStyleSheet }
const mirrors = new WeakMap<CSSStyleSheet, Mirror | null>()

function mirror(source: CSSStyleSheet, view: Window & typeof globalThis) {
  const cached = mirrors.get(source)
  if (cached === null) return
  const media = source.media.mediaText
  if (cached && cached.count === cached.rules.length && cached.media === media) return cached.sheet

  let rules: CSSRuleList
  try {
    rules = source.cssRules
  } catch {
    // Cross-origin rules can be applied by the browser but cannot be read here.
    mirrors.set(source, null)
    return
  }
  // replaceSync drops @import. Leave these sheets to the browser too.
  if ([...rules].some((rule) => rule instanceof view.CSSImportRule)) {
    mirrors.set(source, null)
    return
  }
  const sheet = new view.CSSStyleSheet({ baseURL: source.href ?? undefined, media })
  sheet.replaceSync([...rules].map((rule) => rule.cssText).join("\n"))
  mirrors.set(source, { rules, count: rules.length, media, sheet })
  return sheet
}

// Keep fallback nodes through ref cleanup (including Suspense hide/reveal).
// A weak key lets the browser release them with the shadow root.
const links = new WeakMap<ShadowRoot, Map<CSSStyleSheet, HTMLElement>>()

function syncLinks(root: ShadowRoot, external: Set<CSSStyleSheet>) {
  const copies = links.get(root) ?? new Map<CSSStyleSheet, HTMLElement>()
  for (const [source, copy] of copies) {
    if (external.has(source)) continue
    copy.remove()
    copies.delete(source)
  }
  const updatePending = () => {
    root.host.toggleAttribute(
      "data-pleat-pending",
      [...copies.values()].some((node) => node.onload !== null)
    )
  }
  for (const source of external) {
    if (copies.has(source)) continue
    const copy = source.ownerNode?.cloneNode(true)
    const view = root.ownerDocument.defaultView
    if (!view || !(copy instanceof view.HTMLElement)) continue
    copy.onload = copy.onerror = () => {
      copy.onload = copy.onerror = null
      updatePending()
    }
    copies.set(source, copy)
    root.append(copy)
  }
  updatePending()
  links.set(root, copies)
}

function watchStyles(scope: Scope, view: Window & typeof globalThis) {
  const roots = new Set<ShadowRoot>()
  let sources: CSSStyleSheet[] = []
  let sheets: CSSStyleSheet[] = []
  let external = new Set<CSSStyleSheet>()

  function apply(root: ShadowRoot) {
    root.adoptedStyleSheets = sheets
    if (external.size || links.has(root)) syncLinks(root, external)
  }

  function sync() {
    const next: CSSStyleSheet[] = []
    const fallback = new Set<CSSStyleSheet>()
    sources = [...scope.styleSheets]
    for (const source of sources) {
      if (source.disabled) continue
      const sheet = mirror(source, view)
      if (sheet) next.push(sheet)
      else fallback.add(source)
    }
    next.push(...scope.adoptedStyleSheets)
    if (
      sheets.length === next.length &&
      sheets.every((sheet, i) => sheet === next[i]) &&
      external.size === fallback.size &&
      [...external].every((sheet) => fallback.has(sheet))
    )
      return
    sheets = next
    external = fallback
    roots.forEach(apply)
  }

  // Compare the browser's stylesheet list instead of walking every inserted row.
  const observer = new MutationObserver((records) => {
    const current = scope.styleSheets
    if (
      sources.length !== current.length ||
      sources.some((source, i) => source !== current[i]) ||
      records.some(({ target }) => target instanceof view.HTMLStyleElement || target instanceof view.HTMLLinkElement)
    )
      sync()
  })
  observer.observe(scope, {
    childList: true,
    subtree: true,
    characterData: true,
    attributeFilter: ["rel", "media", "disabled", "href"],
  })
  const onLoad = (event: Event) => {
    if (event.target instanceof view.HTMLLinkElement) sync()
  }
  scope.addEventListener("load", onLoad, true)
  // CSSOM insertRule/deleteRule and adoptedStyleSheets assignment emit no DOM
  // mutation. Check identities and rule counts once per scope, never per table.
  const timer = view.setInterval(sync, 500)
  return {
    add(root: ShadowRoot) {
      sync()
      roots.add(root)
      apply(root)
      return () => {
        roots.delete(root)
        if (roots.size) return
        view.clearInterval(timer)
        observer.disconnect()
        scope.removeEventListener("load", onLoad, true)
        watchers.delete(scope)
      }
    },
  }
}

const watchers = new WeakMap<Scope, ReturnType<typeof watchStyles>>()

export function mirrorStyles(root: ShadowRoot) {
  const view = root.ownerDocument.defaultView
  if (!view) return
  const tree = root.host.getRootNode()
  // A portal may first render into a detached element or into another window.
  const scope = tree instanceof view.ShadowRoot ? tree : root.ownerDocument
  const watcher = watchers.get(scope) ?? watchStyles(scope, view)
  watchers.set(scope, watcher)
  return watcher.add(root)
}
