import { createRoot } from "react-dom/client"

import {
  PleatTableView,
  type PleatViewColumn,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

type Member = { id: string; type: string; name: string; email: string; role: string }

const columns: PleatViewColumn<Member>[] = [
  { id: "type", role: "optional", priority: 2, header: "Responses (30d)", cell: (member) => member.type },
  { id: "name", role: "title", header: "Name", cell: (member) => member.name },
  { id: "email", role: "required", header: "Email", cell: (member) => member.email },
  { id: "role", role: "optional", priority: 1, header: "Role", cell: (member) => member.role },
  { id: "actions", role: "pinned", side: "end", header: "Actions", cell: () => <button type="button">Edit</button> },
]

const members: Member[] = [
  { id: "1", type: "Bureau staff", name: "Aisha Rahman", email: "aisha@example.com", role: "Administrator" },
  { id: "2", type: "Agency", name: "Ibrahim Nasser", email: "ibrahim@example.com", role: "Viewer" },
]

createRoot(document.body).render(
  <div id="frame" style={{ width: 900 }}>
    <PleatTableView id="edges" className="padded-edges" data={members} columns={columns} />
  </div>
)
