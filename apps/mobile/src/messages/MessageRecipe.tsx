import {
  type CommunityRecipe,
  type DrawingDetail,
  type MessagePostCard,
  RECIPE_SOURCE,
} from "@shaperoute/shared-types";
import { useEffect, useState } from "react";

import { fetchDrawing } from "../api/drawings";
import { isCommunityRecipe, networkOrSession } from "../api/recipePosts";
import { t } from "../i18n";
import type { RecipeDoor } from "../nutrition/userRecipes/publishRecipe";
import { USER_RECIPES_ON } from "../nutrition/userRecipes/userRecipesOn";
import { UserRecipeSheet } from "../nutrition/userRecipes/UserRecipeSheet";
import { POST_GONE } from "./messagePost";

/** Whether the card of a post in a message opens the page of a recipe
 * (TASK-564 part D): a recipe a member published, while the users' recipes
 * are on (userRecipesOn.ts). Any other post opens on the map, as ever. */
export function opensRecipe(card: Pick<MessagePostCard, "source">): boolean {
  return USER_RECIPES_ON && card.source === RECIPE_SOURCE;
}

/** The post of a recipe as its page takes it: what «Community recipes»
 * lists, made from GET /drawings/{id}; null for any other post, and for a
 * recipe that waits for its first photo. */
export function recipeOfDrawing(drawing: DrawingDetail): CommunityRecipe | null {
  const recipe = {
    id: drawing.id,
    published_at: drawing.published_at,
    author: drawing.author,
    recipe: drawing.recipe,
    photos: drawing.photos ?? [],
  };
  return isCommunityRecipe(recipe) ? recipe : null;
}

type Props = {
  /** The post of the card touched; the message carries nothing else. */
  postId: string;
  apiUrl: string;
  token: string;
  apiKey?: string | null;
  fetchFn?: typeof fetch;
  onClose: () => void;
  /** The recipe could not be opened: why, for the page to say. */
  onProblem: (words: string) => void;
  /** The tests give their own to the page of the recipe. */
  door?: RecipeDoor;
};

/**
 * A recipe opened from its card in a message (TASK-564 part D, ADR-0442):
 * the card has its name and its cover only, so the post is read whole (GET
 * /drawings/{id}, with the reader's permissions as at every reading) and
 * shown on the page of a recipe (UserRecipeSheet), where it is cooked,
 * saved, reported. A recipe gone since the page of the messages was read
 * says «This post is no longer available.» and opens nothing.
 */
export function MessageRecipe({
  postId,
  apiUrl,
  token,
  apiKey,
  fetchFn,
  onClose,
  onProblem,
  door,
}: Props) {
  const [recipe, setRecipe] = useState<CommunityRecipe | null>(null);

  useEffect(() => {
    let live = true;
    void fetchDrawing(apiUrl, token, postId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        const found = outcome.kind === "ok" ? recipeOfDrawing(outcome.value) : null;
        if (found !== null) {
          setRecipe(found);
          return;
        }
        onProblem(networkOrSession(outcome) ?? t(POST_GONE));
        onClose();
      },
    );
    return () => {
      live = false;
    };
    // Asked once for the card touched: the callbacks are the page's own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, apiUrl, fetchFn, postId, token]);

  return (
    <UserRecipeSheet
      visible={recipe !== null}
      recipe={recipe}
      onClose={onClose}
      onBlocked={onClose}
      door={door}
    />
  );
}
