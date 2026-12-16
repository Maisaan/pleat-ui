import type { Issue } from "@/registry/new-york/blocks/pleat-table-demo/columns"

export const shortIssues: Issue[] = [
  { key: "ENG-412", title: "Fix flaky checkout test", repo: "web/checkout", status: "in-progress", progress: 64, assignees: ["AK", "BL"], dueInDays: 2, priority: 2, labels: ["bug", "ci"], cost: 1240 },
  { key: "ENG-398", title: "Migrate auth to passkeys", repo: "api/auth", status: "blocked", progress: 20, assignees: ["AK", "BL", "CM"], dueInDays: -3, priority: 1, labels: ["security"], cost: -310 },
  { key: "ENG-377", title: "Dark mode for settings", repo: "web/settings", status: "done", progress: 100, assignees: ["DN"], dueInDays: 9, priority: 3, labels: ["ui"], cost: 80 },
]

export const longIssues: Issue[] = [
  {
    key: "ENG-104212",
    title: "Investigate intermittent 502s from the payment gateway when the retry queue is saturated during regional failover",
    repo: "platform/infrastructure/payments-gateway-proxy",
    status: "in-progress",
    progress: 64,
    assignees: ["AK", "BL", "CM", "DN", "EO", "FP", "GQ"],
    dueInDays: 2,
    priority: 2,
    labels: ["incident", "payments", "infrastructure", "needs-triage"],
    cost: 1234567.89,
  },
  { key: "ENG-398", title: "Migrate auth to passkeys", repo: "api/auth", status: "blocked", progress: null, assignees: [], dueInDays: -3, priority: 1, labels: [], cost: null },
  {
    key: "ENG-377",
    title: "Dark mode for settings, notifications, billing, and the onboarding checklist",
    repo: "web/settings",
    status: "done",
    progress: 100,
    assignees: ["DN"],
    dueInDays: 9,
    priority: 3,
    labels: ["ui", "design-system", "accessibility"],
    cost: 80,
  },
]
