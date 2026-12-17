const TITLES = [
  "Fix checkout",
  "Add dark mode",
  "Sign in with passkeys",
  "Export invoices",
  "Faster search",
  "Retry webhooks",
  "Archive old projects",
  "Translate onboarding",
]
const STATUSES = ["Open", "In progress", "Done"]
const ASSIGNEES = ["Ada", "Ben", "Cam", "Dana", "Eli"]

export const manyIssues = Array.from({ length: 24 }, (_, index) => ({
  id: String(index + 1),
  title: `${TITLES[index % TITLES.length]} #${index + 1}`,
  status: STATUSES[index % STATUSES.length],
  assignee: ASSIGNEES[index % ASSIGNEES.length],
}))
