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
  return <code className="text-foreground bg-muted rounded px-1 py-0.5 text-[0.9em] [overflow-wrap:anywhere]">{children}</code>
}

export function PropertyList({ items }: { items: { name: string; type: string; description: string }[] }) {
  return (
    <dl className="divide-y rounded-lg border text-sm">
      {items.map((item) => (
        <div key={item.name} className="flex flex-col gap-1.5 px-4 py-4 sm:grid sm:grid-cols-[14rem_1fr] sm:gap-5">
          <dt className="flex flex-col gap-1 font-mono text-[13px]">
            <span className="font-medium">{item.name}</span>
            <span className="text-muted-foreground text-xs [overflow-wrap:anywhere]">{item.type}</span>
          </dt>
          <dd className="text-muted-foreground leading-relaxed">{item.description}</dd>
        </div>
      ))}
    </dl>
  )
}
