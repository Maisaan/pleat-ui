import type * as React from "react"

export type Person = {
  id: string
  name: string
  email: string
  role: string
  team: string
  city: string
  age: number
  notes: string
  children?: Person[]
}

export const people: Person[] = [
  {
    id: "p1",
    name: "Ada Lovelace",
    email: "ada@example.com",
    role: "Engineer",
    team: "Core",
    city: "London",
    age: 36,
    notes: "Analytical engine notes",
  },
  {
    id: "p2",
    name: "Grace Hopper",
    email: "grace@example.com",
    role: "Admiral",
    team: "Compilers",
    city: "New York",
    age: 85,
    notes: "COBOL",
  },
  {
    id: "p3",
    name: "Alan Turing",
    email: "alan@example.com",
    role: "Researcher",
    team: "Core",
    city: "Manchester",
    age: 41,
    notes: "",
  },
  {
    id: "p4",
    name: "Katherine Johnson",
    email: "kj@example.com",
    role: "Mathematician",
    team: "Orbits",
    city: "Hampton",
    age: 101,
    notes: "Trajectory analysis",
  },
  {
    id: "p5",
    name: "Edsger Dijkstra",
    email: "ewd@example.com",
    role: "Professor",
    team: "Compilers",
    city: "Austin",
    age: 72,
    notes: "Shortest paths, semaphores, structured programming and a very long note to widen the column",
  },
]

export const peopleWithChildren: Person[] = [
  {
    ...people[0],
    children: [
      { ...people[1], id: "p1a" },
      { ...people[2], id: "p1b" },
    ],
  },
  { ...people[3], children: [{ ...people[4], id: "p4a" }] },
]

export function Frame({ name, width, children }: { name: string; width: number; children: React.ReactNode }) {
  return (
    <section data-case={name} data-width={width} className="flex flex-col gap-1">
      <h2 className="font-mono text-xs">
        {name} @ {width}px
      </h2>
      <div style={{ width }} className="border">
        {children}
      </div>
    </section>
  )
}
