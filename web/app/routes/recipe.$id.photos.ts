import type { Route } from "./+types/recipe.$id.photos";

/**
 * Action-only resource route for per-photo mutations on the edit page.
 * Photos are managed independently of the recipe text draft (which is saved
 * via PATCH), so these take effect immediately:
 *   intent=feature  photo_id=<id>  -> mark photo featured
 *   intent=delete   photo_id=<id>  -> delete photo
 */
export async function action({ request, params }: Route.ActionArgs) {
  const { id } = params;
  if (id == null || id === "") {
    return { ok: false as const, error: "Missing recipe id." };
  }

  const formData = await request.formData();
  const intent = formData.get("intent");
  const photoId = formData.get("photo_id");
  if (typeof photoId !== "string" || photoId === "") {
    return { ok: false as const, error: "Missing photo id." };
  }

  try {
    if (intent === "feature") {
      const { setFeaturedPhoto } = await import("~/lib/recipes-http.server");
      await setFeaturedPhoto(request, id, photoId);
      return { ok: true as const };
    }
    if (intent === "delete") {
      const { deletePhoto } = await import("~/lib/recipes-http.server");
      await deletePhoto(request, id, photoId);
      return { ok: true as const };
    }
    return { ok: false as const, error: "Unsupported action." };
  } catch (err) {
    return {
      ok: false as const,
      error: err instanceof Error ? err.message : "Something went wrong",
    };
  }
}
