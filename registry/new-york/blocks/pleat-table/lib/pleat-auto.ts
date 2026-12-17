import { getPleatTable, mountPleatTable, type PleatHtmlOptions } from "./pleat-html"

const SELECTOR = "[data-pleat]"
const watched = new Set<HTMLElement>()

function optionsFrom(container: HTMLElement): PleatHtmlOptions {
  const { pleatShowDetails, pleatHideDetails, pleatDetailsLabel, pleatExpandClass, pleatKeepWidest, pleatFieldLayout } =
    container.dataset
  return {
    labels: {
      ...(pleatShowDetails && { showDetails: pleatShowDetails }),
      ...(pleatHideDetails && { hideDetails: pleatHideDetails }),
      ...(pleatDetailsLabel && { details: pleatDetailsLabel }),
    },
    expandButtonClass: pleatExpandClass,
    keepWidest: pleatKeepWidest !== "false",
    fieldLayout: pleatFieldLayout === "rows" ? "rows" : "wrap",
  }
}

function containersIn(node: Node) {
  if (!(node instanceof HTMLElement)) return []
  const nested = [...node.querySelectorAll<HTMLElement>(SELECTOR)]
  return node.matches(SELECTOR) ? [node, ...nested] : nested
}

// One broken table must not stop the rest of the page; the error still reaches the console and error handlers.
function mount(container: HTMLElement) {
  if (getPleatTable(container)) return
  try {
    mountPleatTable(container, optionsFrom(container))
    watched.add(container)
  } catch (error) {
    reportError(error)
  }
}

export function mountPleatTables(root: ParentNode = document) {
  for (const container of root.querySelectorAll<HTMLElement>(SELECTOR)) mount(container)
}

export { getPleatTable }

// Mounts tables added later, for example by htmx, and releases tables that leave the page.
export function watchPleatTables() {
  const observer = new MutationObserver((records) => {
    const removed = records.some((record) => record.removedNodes.length > 0)
    if (removed) {
      for (const container of watched) {
        const instance = getPleatTable(container)
        if (instance && container.isConnected && instance.table.isConnected) continue
        instance?.destroy()
        watched.delete(container)
        // The container stayed but its table was swapped out, so enhance the new one.
        if (container.isConnected && container.querySelector("table")) mount(container)
      }
    }
    for (const record of records) {
      // Pleat moves cells inside mounted tables on every layout change. Those can't hold new tables.
      const owner = record.target instanceof Element ? record.target.closest<HTMLElement>(SELECTOR) : null
      if (owner && getPleatTable(owner)) continue
      for (const node of record.addedNodes) {
        for (const container of containersIn(node)) mount(container)
      }
    }
  })
  // The root element, not the body, so a navigation that replaces the body is still seen.
  observer.observe(document.documentElement, { childList: true, subtree: true })
  mountPleatTables()
  return () => observer.disconnect()
}
