import type { Metadata } from "next"
import Link from "next/link"
import { ArrowRight } from "lucide-react"

import { PageHeader } from "@/components/docs"
import { OpenInV0Button } from "@/components/open-in-v0-button"
import { PleatTablePlayground } from "@/components/pleat-table-playground"
import { Button } from "@/registry/new-york/ui/button"

export const metadata: Metadata = { title: "Table demo" }

export default function DemoPage() {
  return (
    <div className="flex flex-col gap-8">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <PageHeader
          title="Pleat Table"
          description="Narrow the table to see which columns move into row details."
        />
        <div className="flex items-center gap-2">
          <OpenInV0Button name="table-demo" />
          <Button asChild>
            <Link href="/docs#quick-start">Quick start <ArrowRight /></Link>
          </Button>
        </div>
      </div>
      <PleatTablePlayground />
    </div>
  )
}
