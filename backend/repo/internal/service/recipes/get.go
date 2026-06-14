package recipes

import (
	"context"

	types "juancavallotti.com/recipe-types"
)

func (s *Service) GetRecipes(ctx context.Context) ([]types.Recipe, error) {
	return s.store.GetRecipes(ctx)
}

func (s *Service) GetRecipe(ctx context.Context, id string) (types.Recipe, error) {
	if err := ValidateRecipeID(id); err != nil {
		return types.Recipe{}, err
	}
	return s.store.GetRecipe(ctx, id)
}

// GetRecipesWithPhotos returns all recipes with photo base64 embedded
// (used by the backup export path).
func (s *Service) GetRecipesWithPhotos(ctx context.Context) ([]types.Recipe, error) {
	return s.store.GetRecipesWithPhotos(ctx)
}

// GetRecipeWithPhotos returns one recipe with photo base64 embedded.
func (s *Service) GetRecipeWithPhotos(ctx context.Context, id string) (types.Recipe, error) {
	if err := ValidateRecipeID(id); err != nil {
		return types.Recipe{}, err
	}
	return s.store.GetRecipeWithPhotos(ctx, id)
}

// GetImageBase64 returns the stored base64 payload for a single image by
// id. Backs the cacheable image-serving endpoint.
func (s *Service) GetImageBase64(ctx context.Context, imageID string) (string, error) {
	return s.store.GetImageBase64(ctx, imageID)
}
