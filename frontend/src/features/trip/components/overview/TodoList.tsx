import Link from "next/link"
import { CheckCircle2, ChevronRight } from "lucide-react"

import type { OverviewTodo } from "@/features/trip/lib/overviewTodos"

/** What is still missing for the trip, each item linking to where it is fixed. */
export function TodoList({ todos }: { todos: OverviewTodo[] }) {
  if (todos.length === 0) {
    return (
      <p className="flex items-center gap-2 text-sm text-muted-foreground">
        <CheckCircle2 className="size-5 shrink-0 text-primary" aria-hidden="true" />
        Everything is in place.
      </p>
    )
  }
  return (
    <section aria-labelledby="overview-todo-heading">
      <h3 id="overview-todo-heading" className="text-sm font-bold text-muted-foreground">
        Still to do
      </h3>
      <ul>
        {todos.map((todo) => (
          <li key={todo.label}>
            <Link
              href={todo.href}
              className="-mx-2 flex min-h-11 items-center gap-3 rounded-lg px-2 text-sm text-foreground transition-colors hover:bg-primary-soft"
            >
              <span className="flex-1">{todo.label}</span>
              <ChevronRight className="size-5 shrink-0 text-primary" aria-hidden="true" />
            </Link>
          </li>
        ))}
      </ul>
    </section>
  )
}
