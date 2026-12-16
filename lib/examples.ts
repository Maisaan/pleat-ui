import { readFile } from "node:fs/promises"
import path from "node:path"

const REGISTRY_BLOCK_IMPORT = /@\/registry\/new-york\/blocks\/[^/]+\/components\//g

export async function readExample(fileName: string) {
  const source = await readFile(path.join(process.cwd(), "components/examples", fileName), "utf8")
  return source.replace(REGISTRY_BLOCK_IMPORT, "@/components/")
}
