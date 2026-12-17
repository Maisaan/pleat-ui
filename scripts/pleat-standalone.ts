import {
  getPleatTable,
  mountPleatTables,
  watchPleatTables,
} from "../registry/new-york/blocks/pleat-table/lib/pleat-auto"
import { mountPleatTable } from "../registry/new-york/blocks/pleat-table/lib/pleat-html"

Object.assign(window, { Pleat: { mountPleatTable, mountPleatTables, getPleatTable } })

if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", () => watchPleatTables())
else watchPleatTables()
