/**
 * Shared recipe types (safe for client bundles).
 * All HTTP calls to the recipes service live in `recipes-http.server.ts` (Node only).
 */
export type Recipe = {
  id: string;
  name: string;
  description: string;
  category: string;
  image: string;
  photos?: RecipePhoto[];
  ingredients: string[];
  instructions: string[];
  created_at: string;
  updated_at: string;
};

export type RecipePhoto = {
  id?: string;
  // Image bytes are served by the cacheable `/images/:id` endpoint, so
  // list/detail responses carry only the id and omit the base64 payload.
  // Still optional here for legacy/export payloads that include it.
  image_base64?: string;
  featured: boolean;
};

export type CreateRecipeBody = {
  name: string;
  description: string;
  category: string;
  image: string;
  ingredients: string[];
  instructions: string[];
};

export type RecipePatchBody = Partial<CreateRecipeBody>;

/**
 * A search hit: full recipe plus a cosine-similarity score in [0,1],
 * higher = closer match. Mirrors the backend's types.RecipeMatch
 * (Recipe fields are flattened in the JSON, so this type embeds Recipe).
 */
export type RecipeMatch = Recipe & {
  score: number;
};
