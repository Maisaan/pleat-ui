import { mountPleatTable, type PleatHtmlOptions, type PleatHtmlTable } from "./pleat-html"

const SELECTOR = "[data-pleat]"
const mounted = new Map<HTMLElement, PleatHtmlTable>()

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

export function mountPleatTables(root: ParentNode = document) {
  for (const container of root.querySelectorAll<HTMLElement>(SELECTOR)) {
    if (!mounted.has(container)) mounted.set(container, mountPleatTable(container, optionsFrom(container)))
  }
}

export function getPleatTable(container: HTMLElement) {
  return mounted.get(container)
}

// Mounts tables added later, for example by htmx, and releases tables that leave the page.
export function watchPleatTables() {
  mountPleatTables()
  const observer = new MutationObserver((records) => {
    const removed = records.some((record) => record.removedNodes.length > 0)
    if (removed) {
      for (const [container, instance] of mounted) {
        if (container.isConnected && instance.table.isConnected) continue
        instance.destroy()
        mounted.delete(container)
        // The container stayed but its table was swapped out, so enhance the new one.
        if (container.isConnected && container.querySelector("table")) {
          mounted.set(container, mountPleatTable(container, optionsFrom(container)))
        }
      }
    }
    for (const record of records) {
      // Pleat moves cells inside mounted tables on every layout change. Those can't hold new tables.
      const owner = record.target instanceof Element ? record.target.closest<HTMLElement>(SELECTOR) : null
      if (owner && mounted.has(owner)) continue
      for (const node of record.addedNodes) {
        for (const container of containersIn(node)) {
          if (!mounted.has(container)) mounted.set(container, mountPleatTable(container, optionsFrom(container)))
        }
      }
    }
  })
  observer.observe(document.body, { childList: true, subtree: true })
  return () => observer.disconnect()
}
