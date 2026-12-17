import sources from "virtual:registry-sources"

import { CodeView } from "@/components/code-block"

const STEP_CLASS =
  "flex flex-col gap-3 ps-8 relative before:absolute before:inset-s-0 before:top-0 before:grid before:size-6 before:place-items-center before:rounded-full before:bg-muted before:text-xs before:font-medium before:content-[counter(step)] [counter-increment:step]"

export default function ManualInstallation({ item }: { item: keyof typeof sources.items }) {
  const { dependencies, components, targets } = sources.items[item]
  return (
    <ol className="flex flex-col gap-6 [counter-reset:step]">
      {dependencies && (
        <li className={STEP_CLASS}>
          <p>Install the dependencies.</p>
          <CodeView source={dependencies} />
        </li>
      )}
      {components && (
        <li className={STEP_CLASS}>
          <p>Add the shadcn/ui components it uses.</p>
          <CodeView source={components} />
        </li>
      )}
      <li className={STEP_CLASS}>
        <p>Copy {targets.length === 1 ? "this file" : "these files"} into your project.</p>
        {targets.map((target) => (
          <CodeView key={target} source={sources.files[target]} title={target} collapsible />
        ))}
      </li>
      <li className={STEP_CLASS}>
        <p>Update the import paths to match your project setup.</p>
      </li>
    </ol>
  )
}
