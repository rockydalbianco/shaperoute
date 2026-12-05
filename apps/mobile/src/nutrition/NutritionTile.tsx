import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { NutritionWindow } from "./NutritionWindow";

type Props = {
  /** The width of a tile of the sport panel, in points. */
  size: number;
};

/**
 * «Nutrition» in the sport panel (TASK-489 part B, ADR-0397, the user's
 * choice: «a family of its own, at the bottom»): one tile under the title
 * «Food», after the sports. It is not a sport: touching it opens the page
 * above the panel and the sport chosen stays the one it was. Closed, the
 * panel is there again.
 *
 * `settings/SportButton.tsx` shows it only with `NUTRITION_ON`.
 */
export function NutritionFamily({ size }: Props) {
  const [open, setOpen] = useState(false);
  return (
    <View style={styles.family} testID="sport-family-food">
      <Text style={styles.familyTitle} accessibilityRole="header">
        {t("Food@@nutrition")}
      </Text>
      <Tap
        style={[styles.tile, { width: size, minHeight: Math.round(size * 0.78) }]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("Nutrition")}
        testID="nutrition-tile"
      >
        <Image
          source={FOOD_SIGN}
          style={styles.tileSign}
          tintColor={color.text}
          accessibilityIgnoresInvertColors
          testID="nutrition-tile-sign"
        />
        {/* One word, long in some languages («Alimentazione»): on one
            line, a little smaller rather than broken in two. */}
        <Text
          style={styles.tileName}
          numberOfLines={1}
          adjustsFontSizeToFit
          minimumFontScale={TILE_NAME_MIN_SCALE}
        >
          {t("Nutrition")}
        </Text>
      </Tap>
      <NutritionWindow open={open} onClose={() => setOpen(false)} />
    </View>
  );
}

/** A line sign as the sports beside it (TASK-540, U7): Lucide «utensils». */
const FOOD_SIGN = require("../../assets/ui/icons/utensils.png");

/** The side of the sign, as the sports' own (settings/SportMenu.tsx). */
const TILE_SIGN = 28;

/** How small the tile's name may get before it is cut. */
export const TILE_NAME_MIN_SCALE = 0.75;

// The family and the tile look as the ones of settings/SportButton.tsx.
const styles = StyleSheet.create({
  family: {
    gap: space.sm,
  },
  familyTitle: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  tile: {
    alignItems: "center",
    justifyContent: "center",
    gap: space.xs,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  tileSign: {
    width: TILE_SIGN,
    height: TILE_SIGN,
  },
  // As the names of the sports beside it (settings/SportMenu.tsx).
  tileName: {
    alignSelf: "stretch",
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.medium,
    textAlign: "center",
  },
});
