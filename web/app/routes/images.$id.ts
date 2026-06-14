import type { LoaderFunctionArgs } from "react-router";

/**
 * Serves a recipe image's bytes by id, proxied from the recipes service.
 *
 * Browsers only ever talk to this Node server (prod Caddy exposes no `/api`),
 * so `<img src="/images/:id">` is reached here and we stream the upstream
 * bytes back, forwarding the upstream cache headers. Responses are immutable
 * and long-cached, so each image is fetched once and then served from the
 * browser cache.
 */
export async function loader({ request, params }: LoaderFunctionArgs) {
  const id = params.id;
  if (id == null || id === "") {
    return new Response("Not found", { status: 404 });
  }

  const { fetchImage } = await import("~/lib/recipes-http.server");
  const upstream = await fetchImage(request, id);

  const headers = new Headers();
  const contentType = upstream.headers.get("Content-Type");
  if (contentType != null) headers.set("Content-Type", contentType);
  headers.set(
    "Cache-Control",
    upstream.headers.get("Cache-Control") ??
      "public, max-age=31536000, immutable",
  );
  const etag = upstream.headers.get("ETag");
  if (etag != null) headers.set("ETag", etag);

  return new Response(upstream.body, {
    status: upstream.status,
    headers,
  });
}
