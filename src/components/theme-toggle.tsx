import { Moon, Sun } from "lucide-react"

import { Button } from "@/registry/new-york/ui/button"

function toggleTheme() {
  const dark = document.documentElement.classList.toggle("dark")
  try {
    localStorage.setItem("theme", dark ? "dark" : "light")
  } catch {
    // Keep the change for this page even when storage is blocked.
  }
}

export function ThemeToggle() {
  return (
    <Button type="button" variant="outline" size="icon" aria-label="Toggle dark mode" onClick={toggleTheme}>
      <Sun className="dark:hidden" />
      <Moon className="hidden dark:block" />
    </Button>
  )
}
