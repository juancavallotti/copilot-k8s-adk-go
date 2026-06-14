import { Download, Upload } from "lucide-react";
import { Suspense, useCallback, useEffect, useRef } from "react";
import {
  Await,
  Link,
  useFetcher,
  useLoaderData,
  useRevalidator,
} from "react-router";

import { RecipeList } from "~/components/recipe-list";
import { RecipeListSkeleton } from "~/components/recipe-list-skeleton";
import type { Recipe } from "~/lib/recipe-api";
import type { RestoreResult } from "~/lib/recipes-http.server";
import {
  RecipesIndexProvider,
  useRecipesIndexState,
} from "~/state/recipes-index/context";
import { RecipesIndexActionType } from "~/state/recipes-index/types";

import type { Route } from "./+types/_index";

type RestoreActionResult =
  | { ok: true; result: RestoreResult }
  | { ok: false; error: string };

type DeleteActionResult = { ok: true } | { ok: false; error: string };

type IndexActionResult = DeleteActionResult | RestoreActionResult;

export type RecipesListData = {
  recipes: Recipe[] | null;
  listError: string | null;
};

export async function loader({ request }: Route.LoaderArgs) {
  const { listRecipes } = await import("~/lib/recipes-http.server");
  // Return the promise unawaited so the page shell streams immediately and
  // the recipe list fills in behind a <Suspense> skeleton. Errors are folded
  // into the resolved value (never rejected) so <Await> renders the inline
  // "Try again" panel rather than the route error boundary.
  const recipesPromise: Promise<RecipesListData> = listRecipes(request).then(
    (recipes) => ({ recipes, listError: null }),
    (err) => ({
      recipes: null,
      listError: err instanceof Error ? err.message : "Something went wrong",
    }),
  );
  return { recipesPromise };
}

export async function action({ request }: Route.ActionArgs) {
  const formData = await request.formData();
  const intent = formData.get("intent");

  if (intent === "delete") {
    const { deleteRecipe } = await import("~/lib/recipes-http.server");
    const id = formData.get("id");
    if (typeof id !== "string" || id === "") {
      return { ok: false as const, error: "Missing recipe id." };
    }
    try {
      await deleteRecipe(request, id);
      return { ok: true as const };
    } catch (err) {
      return {
        ok: false as const,
        error:
          err instanceof Error ? err.message : "Could not delete recipe",
      };
    }
  }

  if (intent === "restore") {
    const { uploadBackup } = await import("~/lib/recipes-http.server");
    const file = formData.get("file");
    if (!(file instanceof File) || file.size === 0) {
      return { ok: false as const, error: "Pick a .zip backup to restore." };
    }
    try {
      const result = await uploadBackup(request, file);
      return { ok: true as const, result };
    } catch (err) {
      return {
        ok: false as const,
        error:
          err instanceof Error ? err.message : "Could not restore backup",
      };
    }
  }

  return { ok: false as const, error: "Unsupported action." };
}

export function meta({}: Route.MetaArgs) {
  return [
    { title: "Recipes · Recipe manager" },
    { name: "description", content: "Browse recipes" },
  ];
}

function RecipesIndexContent() {
  const { recipesPromise } = useLoaderData<typeof loader>();
  const revalidator = useRevalidator();
  const restoreFetcher = useFetcher<IndexActionResult>();
  const restoreFormRef = useRef<HTMLFormElement | null>(null);

  const restoreData = restoreFetcher.data;
  const isRestoring = restoreFetcher.state !== "idle";
  const lastSubmittedIntent =
    restoreFetcher.formData?.get("intent");
  const restoreResult =
    !isRestoring &&
    restoreData != null &&
    restoreData.ok === true &&
    "result" in restoreData
      ? restoreData.result
      : null;
  const restoreError =
    !isRestoring &&
    restoreData != null &&
    restoreData.ok === false &&
    lastSubmittedIntent === "restore"
      ? restoreData.error
      : null;

  useEffect(() => {
    if (restoreResult != null && restoreResult.imported > 0) {
      void revalidator.revalidate();
    }
  }, [restoreResult, revalidator]);

  return (
    <div className="mx-auto max-w-3xl">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-base font-medium text-zinc-900 dark:text-zinc-50">
            Recipes
          </h2>
          <p className="mt-2 text-sm text-zinc-600 dark:text-zinc-400">
            All recipes from your library, newest first.
          </p>
        </div>
        <div className="flex shrink-0 items-center gap-2">
          <a
            href="/recipes/backup"
            className="inline-flex items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
          >
            <Download className="size-4 stroke-[2]" aria-hidden />
            Backup
          </a>
          <restoreFetcher.Form
            ref={restoreFormRef}
            method="post"
            encType="multipart/form-data"
            className="contents"
          >
            <input type="hidden" name="intent" value="restore" />
            <label
              className={
                isRestoring
                  ? "inline-flex cursor-not-allowed items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-400 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-600"
                  : "inline-flex cursor-pointer items-center gap-1.5 rounded-lg border border-zinc-200 bg-white px-3 py-1.5 text-sm font-medium text-zinc-700 transition-colors hover:bg-zinc-50 dark:border-zinc-800 dark:bg-zinc-900 dark:text-zinc-200 dark:hover:bg-zinc-800"
              }
            >
              <Upload className="size-4 stroke-[2]" aria-hidden />
              {isRestoring ? "Restoring…" : "Restore"}
              <input
                type="file"
                name="file"
                accept=".zip,application/zip"
                className="hidden"
                disabled={isRestoring}
                onChange={(e) => {
                  if (e.currentTarget.files?.length) {
                    e.currentTarget.form?.requestSubmit();
                  }
                }}
              />
            </label>
          </restoreFetcher.Form>
        </div>
      </div>

      {restoreError ? (
        <div
          className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
          role="alert"
        >
          Restore failed: {restoreError}
        </div>
      ) : null}

      {restoreResult != null ? (
        <div
          className="mt-4 rounded-xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm text-emerald-800 dark:border-emerald-900/50 dark:bg-emerald-950/40 dark:text-emerald-200"
          role="status"
        >
          Restored {restoreResult.imported} recipe
          {restoreResult.imported === 1 ? "" : "s"}
          {restoreResult.failed.length > 0
            ? ` · ${restoreResult.failed.length} failed`
            : ""}
          .
        </div>
      ) : null}

      <Suspense fallback={<RecipeListSkeleton />}>
        <Await resolve={recipesPromise}>
          {(data: RecipesListData) => <RecipesListSection data={data} />}
        </Await>
      </Suspense>
    </div>
  );
}

// Renders the recipe list once the loader promise resolves. Seeds the index
// state machine from the resolved data (so optimistic deletes work) and owns
// the delete handlers + the inline list-error retry.
function RecipesListSection({ data }: { data: RecipesListData }) {
  const { state, dispatch } = useRecipesIndexState();
  const revalidator = useRevalidator();
  const { deletingId, deleteError } = state;

  useEffect(() => {
    if (data.listError != null) {
      dispatch({
        type: RecipesIndexActionType.FETCH_FAILED,
        data: data.listError,
      });
    } else if (data.recipes != null) {
      dispatch({
        type: RecipesIndexActionType.FETCH_SUCCESS,
        data: data.recipes,
      });
    }
  }, [data, dispatch]);

  // Prefer state (carries optimistic delete edits); fall back to the freshly
  // resolved data on the first render before the seeding effect has run.
  const recipes = state.recipes ?? data.recipes;
  const listError = state.listError ?? data.listError;

  function retryList() {
    dispatch({ type: RecipesIndexActionType.FETCH_STARTED });
    void revalidator.revalidate();
  }

  const handleDeleteStart = useCallback(
    (id: string) =>
      dispatch({ type: RecipesIndexActionType.DELETE_STARTED, data: id }),
    [dispatch],
  );

  const handleDeleteSuccess = useCallback(
    (id: string) =>
      dispatch({ type: RecipesIndexActionType.DELETE_SUCCEEDED, data: id }),
    [dispatch],
  );

  const handleDeleteFailure = useCallback(
    (error: string) =>
      dispatch({ type: RecipesIndexActionType.DELETE_FAILED, data: error }),
    [dispatch],
  );

  const handleDeleteErrorDismiss = useCallback(
    () => dispatch({ type: RecipesIndexActionType.DELETE_DISMISS }),
    [dispatch],
  );

  if (listError != null) {
    return (
      <div
        className="mt-8 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-800 dark:border-red-900/50 dark:bg-red-950/40 dark:text-red-200"
        role="alert"
      >
        <p>{listError}</p>
        <button
          type="button"
          className="mt-3 text-sm font-medium text-red-900 underline-offset-2 hover:underline dark:text-red-100"
          onClick={retryList}
        >
          Try again
        </button>
      </div>
    );
  }

  if (recipes == null) {
    return <RecipeListSkeleton />;
  }

  if (recipes.length === 0) {
    return (
      <div className="mt-8 rounded-xl border border-dashed border-zinc-300 bg-zinc-50/80 p-8 text-center dark:border-zinc-700 dark:bg-zinc-900/40">
        <p className="text-sm text-zinc-600 dark:text-zinc-400">
          No recipes yet. Create one to get started.
        </p>
        <Link
          to="/create"
          className="mt-4 inline-flex items-center justify-center rounded-lg bg-zinc-900 px-4 py-2.5 text-sm font-medium text-white shadow-sm transition-colors hover:bg-zinc-800 dark:bg-zinc-100 dark:text-zinc-900 dark:hover:bg-zinc-200"
        >
          Create recipe
        </Link>
      </div>
    );
  }

  return (
    <RecipeList
      recipes={recipes}
      deletingId={deletingId}
      deleteError={deleteError}
      onDeleteStart={handleDeleteStart}
      onDeleteSuccess={handleDeleteSuccess}
      onDeleteFailure={handleDeleteFailure}
      onDeleteErrorDismiss={handleDeleteErrorDismiss}
    />
  );
}

export default function RecipesIndex() {
  return (
    <RecipesIndexProvider>
      <RecipesIndexContent />
    </RecipesIndexProvider>
  );
}
