// Placeholder rows shown while the recipe list streams in. Mirrors the
// layout of recipe-row.tsx (80px thumbnail + title/description lines) so the
// shell doesn't shift when the real rows arrive.
export function RecipeListSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <ul
      className="mt-8 space-y-3"
      aria-busy="true"
      aria-label="Loading recipes"
    >
      {Array.from({ length: rows }).map((_, i) => (
        <li
          key={i}
          className="flex animate-pulse gap-2 rounded-xl border border-zinc-200 bg-white shadow-sm dark:border-zinc-800 dark:bg-zinc-900"
        >
          <div className="shrink-0 p-4 pr-0">
            <div className="size-20 rounded-lg bg-zinc-100 dark:bg-zinc-800" />
          </div>
          <div className="min-w-0 flex-1 p-4 pl-0">
            <div className="h-4 w-1/3 rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="mt-3 h-3 w-3/4 rounded bg-zinc-100 dark:bg-zinc-800" />
            <div className="mt-2 h-3 w-1/2 rounded bg-zinc-100 dark:bg-zinc-800" />
          </div>
        </li>
      ))}
    </ul>
  );
}
