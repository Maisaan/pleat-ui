import {
  PleatTableView,
  type PleatTableViewProps,
} from "@/registry/new-york/blocks/pleat-table/components/pleat-table-view"

// Consumers can extend the public props and forward them without constraining their row type.
interface WrapperProps<T> extends PleatTableViewProps<T> {
  title: string
}

export function Wrapper<T>({ title, ...props }: WrapperProps<T>) {
  return (
    <section aria-label={title}>
      <PleatTableView {...props} />
    </section>
  )
}
