import type { DrawingPhoto, RecipePosted } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { useFollowsDoor } from "./followsDoor";
import { ThumbPhoto } from "./ThumbPhoto";

export const RECIPE_GRID_TILE_TEST_ID = "recipe-grid-tile";

type Props = {
  /** The post's recipe, as `postedRecipeOf` reads it (feed/RecipePost.tsx). */
  recipe: RecipePosted;
  /** Its first photo; none while the post has none. */
  cover?: DrawingPhoto;
  /** The side of the square. */
  size: number;
};

/** The room around the tile's words. */
const PAD = space.sm;

/**
 * What a member's recipe posted shows in a grid of drawings, where a run
 * has its line (TASK-564 part C2, ADR-0442, as a gym plan's PlanGridTile):
 * its cover, the thumbnail read with the account's token, and at its foot
 * «Recipe» and the recipe's name, on the tile's own colour so that they
 * read on any photo. The dark in place of a cover that cannot be read. A
 * screen reader hears the cell's words, not the tile's.
 */
export function RecipeGridTile({ recipe, cover, size }: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  return (
    <View
      style={[styles.tile, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={RECIPE_GRID_TILE_TEST_ID}
    >
      {cover !== undefined && apiUrl !== null && token !== null && (
        <ThumbPhoto
          apiUrl={apiUrl}
          token={token}
          photo={cover}
          style={StyleSheet.absoluteFill}
          accessible={false}
          testID="recipe-grid-cover"
        />
      )}
      <View style={styles.words}>
        <Text style={styles.kind} numberOfLines={1}>
          {t("Recipe")}
        </Text>
        <Text style={styles.name} numberOfLines={2}>
          {recipe.name}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  tile: {
    overflow: "hidden",
    justifyContent: "flex-end",
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  words: {
    padding: PAD,
    backgroundColor: color.surfaceRaised,
  },
  kind: {
    ...font.detail,
    color: color.textMuted,
  },
  name: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
});
