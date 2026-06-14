package recipes

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math/big"
	"strings"

	"github.com/google/uuid"
	types "juancavallotti.com/recipe-types"
)

// GetRecipes returns all recipes with slim photo metadata (id + featured,
// no base64). Image bytes are served separately by the cacheable
// /images/:id endpoint so list responses stay small.
func (s *Store) GetRecipes(ctx context.Context) ([]types.Recipe, error) {
	return s.getRecipes(ctx, false)
}

// GetRecipesWithPhotos returns all recipes with photo base64 embedded.
// Used by the backup export path, which needs the raw image bytes.
func (s *Store) GetRecipesWithPhotos(ctx context.Context) ([]types.Recipe, error) {
	return s.getRecipes(ctx, true)
}

func (s *Store) getRecipes(ctx context.Context, withBase64 bool) ([]types.Recipe, error) {
	if s.db == nil {
		return nil, errNilDB
	}
	if err := ctx.Err(); err != nil {
		return nil, err
	}
	rows, err := s.db.QueryContext(ctx, `
SELECT id::text, name, description, category, image, created_at, updated_at
FROM recipes
ORDER BY created_at DESC`)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	out := make([]types.Recipe, 0)
	ids := make([]string, 0)
	for rows.Next() {
		var r types.Recipe
		if err := rows.Scan(&r.ID, &r.Name, &r.Description, &r.Category, &r.Image, &r.CreatedAt, &r.UpdatedAt); err != nil {
			return nil, err
		}
		r.Ingredients = []string{}
		r.Instructions = []string{}
		r.Photos = []types.Photo{}
		out = append(out, r)
		ids = append(ids, r.ID)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}

	loadPhotos := s.loadPhotoMetaForRecipes
	if withBase64 {
		loadPhotos = s.loadPhotosForRecipes
	}
	photosByRecipeID, err := loadPhotos(ctx, ids)
	if err != nil {
		return nil, err
	}
	for i := range out {
		if photos, ok := photosByRecipeID[out[i].ID]; ok {
			out[i].Photos = photos
		}
	}
	return out, nil
}

// GetRecipe returns one recipe with slim photo metadata (id + featured,
// no base64).
func (s *Store) GetRecipe(ctx context.Context, id string) (types.Recipe, error) {
	return s.getRecipe(ctx, id, false)
}

// GetRecipeWithPhotos returns one recipe with photo base64 embedded. Used
// by the backup export path.
func (s *Store) GetRecipeWithPhotos(ctx context.Context, id string) (types.Recipe, error) {
	return s.getRecipe(ctx, id, true)
}

func (s *Store) getRecipe(ctx context.Context, id string, withBase64 bool) (types.Recipe, error) {
	if s.db == nil {
		return types.Recipe{}, errNilDB
	}
	if err := ctx.Err(); err != nil {
		return types.Recipe{}, err
	}
	id = strings.TrimSpace(id)
	if _, err := uuid.Parse(id); err != nil {
		return types.Recipe{}, ErrInvalidID
	}

	var r types.Recipe
	err := s.db.QueryRowContext(ctx, `
SELECT id::text, name, description, category, image, created_at, updated_at
FROM recipes WHERE id = $1::uuid`, id).Scan(
		&r.ID, &r.Name, &r.Description, &r.Category, &r.Image, &r.CreatedAt, &r.UpdatedAt)
	if errors.Is(err, sql.ErrNoRows) {
		return types.Recipe{}, ErrRecipeNotFound
	}
	if err != nil {
		return types.Recipe{}, err
	}

	ingRows, err := s.db.QueryContext(ctx, `
SELECT ri.quantity::text, ri.unit, i.name
FROM recipes_ingredients ri
JOIN ingredients i ON i.id = ri.ingredient_id
WHERE ri.recipe_id = $1::uuid
ORDER BY ri.id`, id)
	if err != nil {
		return types.Recipe{}, err
	}
	defer ingRows.Close()

	r.Ingredients = []string{}
	for ingRows.Next() {
		var qtyStr, unit, name string
		if err := ingRows.Scan(&qtyStr, &unit, &name); err != nil {
			return types.Recipe{}, err
		}
		q := new(big.Rat)
		if _, ok := q.SetString(qtyStr); !ok {
			return types.Recipe{}, fmt.Errorf("invalid quantity in database: %q", qtyStr)
		}
		line := FormatIngredientLine(ParsedIngredient{Quantity: q, Unit: unit, Name: name})
		r.Ingredients = append(r.Ingredients, line)
	}
	if err := ingRows.Err(); err != nil {
		return types.Recipe{}, err
	}

	stepRows, err := s.db.QueryContext(ctx, `
SELECT instruction FROM steps WHERE recipe_id = $1::uuid ORDER BY sort_order`, id)
	if err != nil {
		return types.Recipe{}, err
	}
	defer stepRows.Close()

	r.Instructions = []string{}
	for stepRows.Next() {
		var inst string
		if err := stepRows.Scan(&inst); err != nil {
			return types.Recipe{}, err
		}
		r.Instructions = append(r.Instructions, inst)
	}
	if err := stepRows.Err(); err != nil {
		return types.Recipe{}, err
	}

	if withBase64 {
		r.Photos, err = s.loadRecipePhotos(ctx, id)
	} else {
		r.Photos, err = s.loadRecipePhotoMeta(ctx, id)
	}
	if err != nil {
		return types.Recipe{}, err
	}

	return r, nil
}
