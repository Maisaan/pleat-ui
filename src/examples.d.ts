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
  const sources: Record<import("../scripts/examples").RegistrySourceName, {
    dependencies: HighlightedCode
    components: HighlightedCode
    files: (HighlightedCode & { target: string })[]
  }>
  export default sources
}
