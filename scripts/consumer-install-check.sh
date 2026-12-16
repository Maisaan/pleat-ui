#!/usr/bin/env bash
# Installs the pleat-table registry item into a fresh shadcn Next.js app and builds it.
# Usage: scripts/consumer-install-check.sh <empty-work-dir> [registry-item-url]
set -euo pipefail

work_dir=$1
item_url=${2:-http://localhost:3104/r/table.json}
repo_dir=$(cd "$(dirname "$0")/.." && pwd)
demo_dir=$repo_dir/registry/new-york/blocks/pleat-table-demo

mkdir -p "$work_dir"
cd "$work_dir"
CI=1 pnpm dlx shadcn@latest init -d -n next-app --no-monorepo </dev/null
cd next-app
CI=1 pnpm dlx shadcn@latest add "$item_url" -y </dev/null
CI=1 pnpm dlx shadcn@latest add "${item_url%table.json}table-pagination.json" -y </dev/null

mkdir -p components/demo
rewrite_imports() {
  sed -e 's#@/registry/new-york/ui/#@/components/ui/#' \
      -e 's#@/registry/new-york/blocks/pleat-table/components/pleat-table#@/components/pleat-table#' \
      -e 's#@/registry/new-york/blocks/pleat-table-pagination/components/pleat-table-pagination#@/components/pleat-table-pagination#' \
      -e 's#@/registry/new-york/blocks/pleat-table-demo/#@/components/demo/#' "$1"
}
for file in columns.tsx pleat-table-demo.tsx; do
  rewrite_imports "$demo_dir/$file" > "components/demo/$file"
done
rewrite_imports "$repo_dir/components/sample-issues.ts" > components/demo/sample-issues.ts

cat > app/page.tsx <<'PAGE'
import { PleatTableDemo } from "@/components/demo/pleat-table-demo"
import { longIssues, shortIssues } from "@/components/demo/sample-issues"

export default function Page() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4">
      <PleatTableDemo initialIssues={shortIssues} />
      <PleatTableDemo initialIssues={longIssues} />
    </main>
  )
}
PAGE

pnpm typecheck
pnpm lint
pnpm build
echo "Built. Run: (cd $work_dir/next-app && pnpm start -p 3114)"
