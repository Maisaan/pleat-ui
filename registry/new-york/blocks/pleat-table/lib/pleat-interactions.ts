const INTERACTIVE_SELECTOR = [
  "a",
  "button",
  "input",
  "select",
  "textarea",
  "label",
  "summary",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
  ...["button", "link", "checkbox", "switch", "radio", "menuitem", "tab", "combobox", "option", "slider"].map(
    (role) => `[role=${role}]`
  ),
].join(", ")

export const FOCUSABLE_SELECTOR = [
  "a[href]",
  "button:not(:disabled)",
  "input:not(:disabled):not([type=hidden])",
  "select:not(:disabled)",
  "textarea:not(:disabled)",
  "[contenteditable]:not([contenteditable=false])",
  "[tabindex]:not([tabindex='-1'])",
].join(", ")
// Widgets that already use arrow keys themselves.
export const OWN_KEYS_WIDGET_SELECTOR = [
  "input:not([type=checkbox]):not([type=button]):not([type=submit]):not([type=reset])",
  "select",
  "textarea",
  "[contenteditable]:not([contenteditable=false])",
  ...["slider", "radio", "combobox", "listbox", "option", "menuitem", "tab", "spinbutton"].map(
    (role) => `[role=${role}]`
  ),
].join(", ")
export const ROW_NAVIGATION_KEYS = ["ArrowUp", "ArrowDown", "Home", "End"]

// Ignore controls, text selection, and events bubbling from a portal outside the row.
export function shouldToggleRow(row: HTMLElement, target: EventTarget | null) {
  if (!(target instanceof Element) || !row.contains(target)) return false
  const interactive = target.closest(INTERACTIVE_SELECTOR)
  return !(interactive && row.contains(interactive)) && window.getSelection()?.isCollapsed !== false
}

export function navigationRow<T>({ rows, key, index }: { rows: readonly T[]; key: string; index: number }) {
  if (key === "Home") return rows.at(0)
  if (key === "End") return rows.at(-1)
  const next = index + (key === "ArrowDown" ? 1 : -1)
  return next < 0 ? undefined : rows.at(next)
}
