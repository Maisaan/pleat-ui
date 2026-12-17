import { lazy, Suspense } from "react"
import { Tabs } from "radix-ui"
import type examples from "virtual:examples"
import type sources from "virtual:registry-sources"

import { CodeBlock } from "@/components/code-block"
import { TAB_CLASS, TAB_LIST_CLASS, TABS_CLASS } from "@/components/component-preview"

const ManualInstallation = lazy(() => import("./manual-installation"))

export function Installation({ item, command }: { item: keyof typeof sources.items; command: keyof typeof examples }) {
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
        <Suspense fallback={<p role="status">Loading source files…</p>}>
          <ManualInstallation item={item} />
        </Suspense>
      </Tabs.Content>
    </Tabs.Root>
  )
}
