export function PageHeader({ title, description }: { title: string; description: string }) {
  return (
    <header className="flex flex-col gap-2">
      <h1 className="text-3xl font-bold tracking-tight">{title}</h1>
      <p className="text-muted-foreground">{description}</p>
    </header>
  )
}

export function SectionHeading({ id, children }: { id: string; children: React.ReactNode }) {
  return (
    <h2 id={id} className="scroll-m-20 text-xl font-semibold tracking-tight">
      <a href={`#${id}`} className="hover:underline">
        {children}
      </a>
    </h2>
  )
}

export function InlineCode({ children }: { children: React.ReactNode }) {
  return <code className="text-foreground">{children}</code>
}

export function PropertyList({ items }: { items: { name: string; description: React.ReactNode }[] }) {
  return (
    <dl className="divide-y rounded-lg border text-sm">
      {items.map((item) => (
        <div key={item.name} className="flex flex-col gap-1 px-4 py-3 sm:flex-row sm:gap-4">
          <dt className="font-mono text-[13px] sm:w-24 sm:shrink-0">{item.name}</dt>
          <dd className="text-muted-foreground">{item.description}</dd>
        </div>
      ))}
    </dl>
  )
}
