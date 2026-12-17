import type { Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"
import { longIssues, shortIssues } from "@/registry/new-york/blocks/pleat-table-demo/sample-issues"
import { moreIssues, moreLongIssues } from "@/components/playground/more-issues"

export type SampleOptions = { longTitles: boolean; emptyFields: boolean }

const BASE_ISSUES = [...shortIssues, ...moreIssues]
const VARIANTS = new Map([...longIssues, ...moreLongIssues].map((issue) => [issue.key, issue]))
const VARIANT_KEY_EXCEPTIONS: Record<string, string> = { "ENG-412": "ENG-104212" }

function variantOf({ key }: Issue) {
  const variantKey = VARIANT_KEY_EXCEPTIONS[key] ?? `ENG-104${key.slice("ENG-".length)}`
  return VARIANTS.get(variantKey) ?? VARIANTS.get(key)
}

function withLongValues(issue: Issue, variant: Issue): Issue {
  const longerList = (base: string[], long: string[]) => (long.length > base.length ? long : base)
  const biggerCost =
    variant.cost !== undefined && Math.abs(variant.cost) > Math.abs(issue.cost ?? 0) ? variant.cost : issue.cost
  return {
    ...issue,
    key: variant.key,
    title: variant.title,
    repo: variant.repo,
    assignees: longerList(issue.assignees, variant.assignees),
    labels: longerList(issue.labels, variant.labels),
    cost: biggerCost,
  }
}

function withEmptyFields(issue: Issue, variant: Issue): Issue {
  return {
    ...issue,
    progress: variant.progress === undefined ? undefined : issue.progress,
    dueInDays: variant.dueInDays === undefined ? undefined : issue.dueInDays,
    cost: variant.cost === undefined ? undefined : issue.cost,
    assignees: variant.assignees.length ? issue.assignees : [],
    labels: variant.labels.length ? issue.labels : [],
  }
}

export function sampleIssues({ longTitles, emptyFields }: SampleOptions) {
  return BASE_ISSUES.map((issue) => {
    const variant = variantOf(issue)
    if (!variant) return issue
    const long = longTitles ? withLongValues(issue, variant) : issue
    return emptyFields ? withEmptyFields(long, variant) : long
  })
}
