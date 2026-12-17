// Run before the first paint, including on static pages.
;(() => {
  const system = matchMedia("(prefers-color-scheme: dark)")
  function applyTheme() {
    let theme
    try {
      theme = localStorage.getItem("theme")
    } catch {
      // Storage can be blocked by the browser.
    }
    const dark = theme === "dark" || (theme !== "light" && system.matches)
    document.documentElement.classList.toggle("dark", dark)
  }
  applyTheme()
  system.addEventListener("change", applyTheme)
  window.addEventListener("storage", applyTheme)
})()
