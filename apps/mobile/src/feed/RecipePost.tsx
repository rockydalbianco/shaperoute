import {
  type CommunityRecipe,
  type DrawingAuthor,
  type DrawingPhoto,
  RECIPE_SOURCE,
  type RecipePosted,
} from "@shaperoute/shared-types";
import { useState } from "react";
import { Image, type ImageSourcePropType, StyleSheet, Text, View } from "react-native";

import { isRecipePosted } from "../api/recipePosts";
import { gymStyles } from "../gym/gymStyles";
import { t, tPlural } from "../i18n";
import { postedNumbers } from "../nutrition/userRecipes/postedRecipe";
import type { RecipeDoor } from "../nutrition/userRecipes/publishRecipe";
import { groupName } from "../nutrition/userRecipes/RecipeWizard";
import { UserRecipeSheet } from "../nutrition/userRecipes/UserRecipeSheet";
import { USER_RECIPES_ON } from "../nutrition/userRecipes/userRecipesOn";
import { color, font, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";

/** How tall the cover is for its width: a dish is photographed lying. */
const COVER_RATIO = 3 / 4;

/** How tall the cover of a tile `width` wide is. */
export function recipeCoverHeight(width: number): number {
  return Math.round(width * COVER_RATIO);
}

/** What any post says of the recipe it may carry. The shared type of a
 * post's `source` names only a run's. */
type MaybeRecipe = { source?: string | null; recipe?: unknown };

/** What a post of the Feed or of a link gives of itself; one of a
 * profile's grid has no author, it is the profile's. */
type PostOfRecipe = MaybeRecipe & {
  id: string;
  started_at: string;
  /** Null only for its owner, on a post nobody else sees yet. */
  published_at?: string | null;
  author: DrawingAuthor;
  photos?: DrawingPhoto[];
};

/**
 * The recipe a post carries (TASK-564 part C2, ADR-0442). Null for any
 * other post, for a recipe this version cannot read, and while the users'
 * recipes are off (userRecipesOn.ts): then the app does not ask for them
 * either.
 */
export function postedRecipeOf(post: MaybeRecipe): RecipePosted | null {
  const recipe = USER_RECIPES_ON && post.source === RECIPE_SOURCE ? post.recipe : null;
  return isRecipePosted(recipe) ? recipe : null;
}

/**
 * The same, as the page of a recipe opens it (UserRecipeSheet): the post's
 * id, its author, the recipe and its photos, the cover first.
 */
export function recipeOfPost(post: PostOfRecipe): CommunityRecipe | null {
  const recipe = postedRecipeOf(post);
  if (recipe === null) {
    return null;
  }
  return {
    id: post.id,
    published_at: post.published_at ?? post.started_at,
    author: post.author,
    recipe,
    photos: post.photos ?? [],
  };
}

/**
 * «420 kcal per serving (est.) · 4 servings · 30 min»: what a serving
 * holds, counted by this phone from its table on the list's ingredients
 * (never a number of the server's), how many it is for, and how long it
 * takes, preparation and cooking together. A recipe with no ingredient of
 * the list says no calories; one that says no time, none.
 */
export function recipePostLine(recipe: RecipePosted): string {
  const numbers = postedNumbers(recipe);
  const minutes = (recipe.prep_min ?? 0) + (recipe.cook_min ?? 0);
  return [
    ...(numbers === null
      ? []
      : [t("{kcal} kcal per serving (est.)", { kcal: String(numbers.kcal) })]),
    tPlural(recipe.servings, "1 serving", "{count} servings"),
    ...(minutes > 0 ? [t("{minutes} min", { minutes: String(minutes) })] : []),
  ].join(" · ");
}

type TileProps = {
  recipe: RecipePosted;
  /** Its cover as an `Image` reads it, with the account's token; null
   * while it cannot be read: the dark in its place. */
  cover: ImageSourcePropType | null;
  width: number;
  /** Opens the recipe whole; without it the tile is not a button. */
  onOpen?: () => void;
};

/**
 * A member's recipe posted, in the Feed (TASK-564 part C2, ADR-0442, the
 * user's «Sì, approvo» of 2026-12-05): its cover as wide as the post, then
 * «Recipe», its name, its group and its numbers. Who wrote it is the head
 * of the post, as of any other; that MuW did not check it is said on the
 * page a tap opens.
 */
export function RecipePostTile({ recipe, cover, width, onOpen }: TileProps) {
  const group = groupName(recipe.group);
  const line = recipePostLine(recipe);
  const label = [t("Recipe"), recipe.name, group, line].join(". ");
  const body = (
    <>
      {cover === null ? (
        <View
          style={[styles.cover, { width, height: recipeCoverHeight(width) }]}
          testID="recipe-tile-no-cover"
        />
      ) : (
        <Image
          style={[styles.cover, { width, height: recipeCoverHeight(width) }]}
          source={cover}
          resizeMode="cover"
          accessible={false}
          accessibilityIgnoresInvertColors
          testID="recipe-tile-cover"
        />
      )}
      <View style={styles.words}>
        <Text style={styles.kind}>{t("Recipe").toUpperCase()}</Text>
        <Text style={styles.title} numberOfLines={2}>
          {recipe.name}
        </Text>
        <Text style={gymStyles.muted}>{group}</Text>
        <Text style={gymStyles.muted} testID="recipe-tile-line">
          {line}
        </Text>
      </View>
    </>
  );
  return onOpen === undefined ? (
    <View
      style={[styles.tile, { width }]}
      accessible
      accessibilityLabel={label}
      testID="recipe-tile"
    >
      {body}
    </View>
  ) : (
    <Tap
      style={[styles.tile, { width }]}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={label}
      testID="recipe-tile"
    >
      {body}
    </Tap>
  );
}

type Props = {
  recipe: CommunityRecipe;
  cover: ImageSourcePropType | null;
  width: number;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * The post of a recipe (TASK-564 part C2): its tile, and the recipe whole
 * when tapped, on the page of part C1, which knows by itself whether the
 * reader wrote it. The page is made at the first tap, and kept: a card of
 * the Feed does not carry one it never opens.
 */
export function RecipePost({ recipe, cover, width, door }: Props) {
  const [open, setOpen] = useState(false);
  const [opened, setOpened] = useState(false);
  return (
    <>
      <RecipePostTile
        recipe={recipe.recipe}
        cover={cover}
        width={width}
        onOpen={() => {
          setOpened(true);
          setOpen(true);
        }}
      />
      {opened && (
        <UserRecipeSheet
          visible={open}
          recipe={recipe}
          door={door}
          onClose={() => setOpen(false)}
        />
      )}
    </>
  );
}

const styles = StyleSheet.create({
  tile: {
    overflow: "hidden",
    borderRadius: radius.card,
    backgroundColor: color.surfaceRaised,
  },
  cover: {
    backgroundColor: color.surface,
  },
  words: {
    gap: space.xs,
    padding: space.lg,
  },
  kind: {
    ...font.label,
    color: color.textMuted,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
});
