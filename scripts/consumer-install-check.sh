#!/usr/bin/env bash
# Installs the fit-table registry item into a fresh shadcn Next.js app and builds it.
# Usage: scripts/consumer-install-check.sh <empty-work-dir> [registry-item-url]
set -euo pipefail

work_dir=$1
item_url=${2:-http://localhost:3104/r/fit-table.json}
repo_dir=$(cd "$(dirname "$0")/.." && pwd)
demo_dir=$repo_dir/registry/new-york/blocks/fit-table-demo

mkdir -p "$work_dir"
cd "$work_dir"
CI=1 pnpm dlx shadcn@latest init -d -n next-app --no-monorepo </dev/null
cd next-app
CI=1 pnpm dlx shadcn@latest add "$item_url" -y </dev/null

mkdir -p components/demo
rewrite_imports() {
  sed -e 's#@/registry/new-york/ui/#@/components/ui/#' \
      -e 's#@/registry/new-york/blocks/fit-table/components/fit-table#@/components/fit-table#' \
      -e 's#@/registry/new-york/blocks/fit-table-demo/#@/components/demo/#' "$1"
}
for file in columns.tsx fit-table-demo.tsx; do
  rewrite_imports "$demo_dir/$file" > "components/demo/$file"
done
rewrite_imports "$repo_dir/components/sample-issues.ts" > components/demo/sample-issues.ts

cat > app/page.tsx <<'PAGE'
import { FitTableDemo } from "@/components/demo/fit-table-demo"
import { longIssues, shortIssues } from "@/components/demo/sample-issues"

export default function Page() {
  return (
    <main className="mx-auto flex max-w-5xl flex-col gap-6 p-4">
      <FitTableDemo data={shortIssues} />
      <FitTableDemo data={longIssues} />
    </main>
  )
}
PAGE

pnpm typecheck
pnpm lint
pnpm build
echo "Built. Run: (cd $work_dir/next-app && pnpm start -p 3114)"
