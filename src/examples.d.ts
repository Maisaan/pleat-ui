type HighlightedCode = {
  code: string
  html: string
  lang: "tsx" | "bash"
}

declare module "virtual:examples" {
  const examples: Record<import("../scripts/examples").ExampleName, HighlightedCode>
  export default examples
}

declare module "virtual:registry-sources" {
  const sources: {
    items: Record<import("../scripts/examples").RegistrySourceName, {
      dependencies?: HighlightedCode
      components?: HighlightedCode
      targets: string[]
    }>
    files: Record<string, HighlightedCode>
  }
  export default sources
}
