import { getPleatTable, mountPleatTable, type PleatHtmlOptions, type PleatHtmlTable } from "./pleat-html"

const SELECTOR = "[data-pleat]"
const automatic = new WeakSet<PleatHtmlTable>()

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

// One broken table must not stop the rest of the page; the error still reaches the console and error handlers.
function mount(container: HTMLElement) {
  if (getPleatTable(container)) return
  try {
    if (container.matches("table")) throw new Error("Pleat: put data-pleat on the wrapper around the <table>.")
    if (container.querySelector("table")?.closest(SELECTOR) !== container) return
    automatic.add(mountPleatTable(container, optionsFrom(container)))
  } catch (error) {
    reportError(error)
  }
}

function forEachContainer(root: ParentNode, visit: (container: HTMLElement) => void) {
  if (root instanceof HTMLElement && root.matches(SELECTOR)) visit(root)
  for (const container of root.querySelectorAll<HTMLElement>(SELECTOR)) visit(container)
}

export function mountPleatTables(root: ParentNode = document) {
  forEachContainer(root, mount)
}

export { getPleatTable }

function release(container: HTMLElement) {
  const instance = getPleatTable(container)
  if (instance && automatic.has(instance)) instance.destroy()
}

// Mounts tables added later, for example by htmx, and releases tables that leave the page.
export function watchPleatTables() {
  const observer = new MutationObserver((records) => {
    for (const record of records) {
      if (record.type === "attributes" && record.target instanceof HTMLElement) {
        const container = record.target
        if (!container.matches(SELECTOR)) release(container)
        else if (container.isConnected) mount(container)
        continue
      }
      for (const node of record.removedNodes) {
        if (node instanceof HTMLElement && !node.isConnected) forEachContainer(node, release)
      }
      const owner = record.target instanceof Element ? record.target.closest<HTMLElement>(SELECTOR) : null
      const instance = owner && getPleatTable(owner)
      // A swap can replace the table without replacing its wrapper.
      if (owner && instance && automatic.has(instance) && !owner.contains(instance.table)) {
        instance.destroy()
        if (owner.isConnected) mount(owner)
      }
      for (const node of record.addedNodes) {
        if (!(node instanceof HTMLElement) || !node.isConnected) continue
        // A previously empty wrapper may receive its table in a later swap.
        if (owner && !instance && node.contains(owner.querySelector("table"))) mount(owner)
        mountPleatTables(node)
      }
    }
  })
  // The root element, not the body, so a navigation that replaces the body is still seen.
  observer.observe(document.documentElement, { childList: true, subtree: true, attributeFilter: ["data-pleat"] })
  mountPleatTables()
  return () => observer.disconnect()
}
