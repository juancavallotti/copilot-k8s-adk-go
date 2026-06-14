import { Star, Trash2 } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { useFetcher } from "react-router";

import type { RecipePhoto } from "~/lib/recipe-api";

type PhotoItem = { id: string; featured: boolean };

type PhotoActionResult = { ok: true } | { ok: false; error: string };

function toItems(photos: RecipePhoto[]): PhotoItem[] {
  return photos
    .filter((p): p is RecipePhoto & { id: string } => p.id != null && p.id !== "")
    .map((p) => ({ id: p.id, featured: p.featured }));
}

export type RecipePhotosEditorProps = {
  recipeId: string;
  photos: RecipePhoto[];
};

/**
 * Photo management for the edit page: pick the featured photo and delete
 * photos. These are immediate, independent mutations (separate from the
 * recipe text draft saved via PATCH), so we keep an optimistic local list
 * and submit to the recipe.$id.photos resource route, rolling back on error.
 */
export function RecipePhotosEditor({ recipeId, photos }: RecipePhotosEditorProps) {
  const fetcher = useFetcher<PhotoActionResult>();
  const [items, setItems] = useState<PhotoItem[]>(() => toItems(photos));
  const [error, setError] = useState<string | null>(null);
  const [confirmingId, setConfirmingId] = useState<string | null>(null);
  const rollbackRef = useRef<PhotoItem[] | null>(null);
  const handledRef = useRef<PhotoActionResult | null>(null);

  const busy = fetcher.state !== "idle";

  // Roll back the optimistic update if the server rejected it.
  useEffect(() => {
    if (fetcher.state !== "idle" || fetcher.data == null) return;
    if (fetcher.data === handledRef.current) return;
    handledRef.current = fetcher.data;
    if (fetcher.data.ok === false) {
      if (rollbackRef.current != null) setItems(rollbackRef.current);
      setError(fetcher.data.error);
    }
    rollbackRef.current = null;
  }, [fetcher.state, fetcher.data]);

  function submit(intent: "feature" | "delete", photoId: string) {
    rollbackRef.current = items;
    setError(null);
    fetcher.submit(
      { intent, photo_id: photoId },
      { method: "post", action: `/recipe/${recipeId}/photos` },
    );
  }

  function setFeatured(photoId: string) {
    if (busy) return;
    setItems((prev) => prev.map((p) => ({ ...p, featured: p.id === photoId })));
    submit("feature", photoId);
  }

  function remove(photoId: string) {
    setConfirmingId(null);
    setItems((prev) => prev.filter((p) => p.id !== photoId));
    submit("delete", photoId);
  }

  return (
    <section className="mt-6 rounded-xl border border-zinc-200 bg-white p-6 shadow-sm dark:border-zinc-800 dark:bg-zinc-900">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h3 className="text-base font-medium text-zinc-900 dark:text-zinc-50">
          Photos
        </h3>
        <p className="text-xs text-zinc-500 dark:text-zinc-400">
          Changes apply immediately.
        </p>
      </div>

      {error ? (
        <div
          className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          <p>{error}</p>
          <button
            type="button"
            className="mt-1 text-sm font-medium text-red-900 underline-offset-2 hover:underline dark:text-red-100"
            onClick={() => setError(null)}
          >
            Dismiss
          </button>
        </div>
      ) : null}

      {items.length === 0 ? (
        <p className="mt-4 text-sm text-zinc-500 dark:text-zinc-400">
          No photos yet.
        </p>
      ) : (
        <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3">
          {items.map((photo) => {
            const isConfirming = confirmingId === photo.id;
            return (
              <li
                key={photo.id}
                className="group relative overflow-hidden rounded-lg border border-zinc-200 bg-zinc-100 dark:border-zinc-700 dark:bg-zinc-800"
              >
                <div className="aspect-square">
                  <img
                    src={`/images/${photo.id}`}
                    alt=""
                    className="size-full object-cover"
                  />
                </div>

                {photo.featured ? (
                  <span className="absolute left-2 top-2 inline-flex items-center gap-1 rounded-md bg-amber-500/90 px-1.5 py-0.5 text-xs font-medium text-white shadow-sm">
                    <Star className="size-3 fill-current stroke-[2]" aria-hidden />
                    Featured
                  </span>
                ) : null}

                <div className="absolute inset-x-0 bottom-0 flex items-center justify-between gap-2 bg-gradient-to-t from-black/60 to-transparent p-2">
                  <button
                    type="button"
                    onClick={() => setFeatured(photo.id)}
                    disabled={busy || photo.featured}
                    aria-label={
                      photo.featured ? "Featured photo" : "Set as featured photo"
                    }
                    aria-pressed={photo.featured}
                    className="inline-flex items-center gap-1 rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-zinc-700 shadow-sm transition-colors hover:bg-white disabled:cursor-default disabled:opacity-70 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-900"
                  >
                    <Star
                      className={`size-3.5 stroke-[2] ${photo.featured ? "fill-amber-500 text-amber-500" : ""}`}
                      aria-hidden
                    />
                    {photo.featured ? "Featured" : "Feature"}
                  </button>

                  {isConfirming ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => setConfirmingId(null)}
                        disabled={busy}
                        className="rounded-md bg-white/90 px-2 py-1 text-xs font-medium text-zinc-700 shadow-sm transition-colors hover:bg-white disabled:opacity-40 dark:bg-zinc-900/90 dark:text-zinc-200 dark:hover:bg-zinc-900"
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        onClick={() => remove(photo.id)}
                        disabled={busy}
                        className="rounded-md bg-red-600 px-2 py-1 text-xs font-medium text-white shadow-sm transition-colors hover:bg-red-700 disabled:opacity-40"
                      >
                        Delete
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmingId(photo.id)}
                      disabled={busy}
                      aria-label="Delete photo"
                      className="inline-flex items-center justify-center rounded-md bg-white/90 p-1.5 text-zinc-600 shadow-sm transition-colors hover:bg-red-50 hover:text-red-700 disabled:opacity-40 dark:bg-zinc-900/90 dark:text-zinc-300 dark:hover:bg-red-950/60 dark:hover:text-red-300"
                    >
                      <Trash2 className="size-3.5 stroke-[2]" aria-hidden />
                    </button>
                  )}
                </div>
              </li>
            );
          })}
        </ul>
      )}
    </section>
  );
}
