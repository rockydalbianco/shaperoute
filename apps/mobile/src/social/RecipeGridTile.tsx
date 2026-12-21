import type { DrawingPhoto, RecipePosted } from "@shaperoute/shared-types";
import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { useDrawingsDoor } from "./drawingsDoor";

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
 *
 * The cover is read through the drawings' door, as the grid's page is: a
 * member's profile has it too, while the follows' door is «Profile»'s
 * only. If the thumbnail cannot be read, the photo itself is asked for
 * once (as ThumbPhoto does).
 */
export function RecipeGridTile({ recipe, cover, size }: Props) {
  const { photoSource, thumbSource } = useDrawingsDoor();
  // The photo the thumbnail failed for: a new photo tries its thumbnail.
  const [failed, setFailed] = useState<string | null>(null);
  const url = cover?.url;
  const whole = url !== undefined && failed === url;
  const source =
    cover === undefined
      ? null
      : whole
        ? photoSource(cover)
        : (thumbSource?.(cover) ?? photoSource(cover));
  return (
    <View
      style={[styles.tile, { width: size, height: size }]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID={RECIPE_GRID_TILE_TEST_ID}
    >
      {source !== null && (
        <Image
          source={source}
          style={StyleSheet.absoluteFill}
          resizeMode="cover"
          accessible={false}
          accessibilityIgnoresInvertColors
          onError={whole || url === undefined ? undefined : () => setFailed(url)}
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
