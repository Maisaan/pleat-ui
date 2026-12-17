import { Tabs } from "radix-ui"
import type examples from "virtual:examples"
import sources from "virtual:registry-sources"

import { CodeBlock, CodeView } from "@/components/code-block"
import { TAB_CLASS, TAB_LIST_CLASS, TABS_CLASS } from "@/components/component-preview"

const STEP_CLASS = "flex flex-col gap-3 ps-8 relative before:absolute before:start-0 before:top-0 before:grid before:size-6 before:place-items-center before:rounded-full before:bg-muted before:text-xs before:font-medium before:content-[counter(step)] [counter-increment:step]"

export function Installation({ item, command }: { item: keyof typeof sources; command: keyof typeof examples }) {
  const { dependencies, components, files } = sources[item]

  return (
    <Tabs.Root defaultValue="cli" className={TABS_CLASS}>
      <Tabs.List aria-label="Installation method" className={TAB_LIST_CLASS}>
        <Tabs.Trigger value="cli" className={TAB_CLASS}>CLI</Tabs.Trigger>
        <Tabs.Trigger value="manual" className={TAB_CLASS}>Manual</Tabs.Trigger>
      </Tabs.List>
      <Tabs.Content value="cli">
        <CodeBlock name={command} className="rounded-none border-0" />
      </Tabs.Content>
      <Tabs.Content value="manual" className="p-4 sm:p-6">
        <ol className="flex flex-col gap-6 [counter-reset:step]">
          <li className={STEP_CLASS}>
            <p>Install the dependencies.</p>
            <CodeView source={dependencies} />
          </li>
          <li className={STEP_CLASS}>
            <p>Add the shadcn/ui components it uses.</p>
            <CodeView source={components} />
          </li>
          <li className={STEP_CLASS}>
            <p>Copy {files.length === 1 ? "this file" : "these files"} into your project.</p>
            {files.map((file) => (
              <CodeView key={file.target} source={file} title={file.target} collapsible />
            ))}
          </li>
          <li className={STEP_CLASS}>
            <p>Update the import paths to match your project setup.</p>
          </li>
        </ol>
      </Tabs.Content>
    </Tabs.Root>
  )
}
