declare module "virtual:examples" {
  const examples: Record<import("../scripts/examples").ExampleName, {
    code: string
    html: string
    lang: "tsx" | "bash"
  }>
  export default examples
}
