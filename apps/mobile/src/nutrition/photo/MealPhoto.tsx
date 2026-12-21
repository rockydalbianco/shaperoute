import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { color, font, radius, space } from "../../theme/tokens";
import { CloseButton } from "../../ui/CloseButton";
import { Tap } from "../../ui/Tap";
import { NutritionSheet } from "../AddFoodSheet";
import { mealPhotoUri } from "./mealPhotos";
import { photoLook, photoStyles } from "./photoStyles";

/** The side of the little photo beside a meal, in points. */
export const MEAL_PHOTO_SIDE = 56;

type Props = {
  /** The photo's file (mealPhotos.ts). */
  name: string;
  /** «Remove photo», under the photo opened. Left out, the little photo is
   * a picture only: it cannot be opened. */
  onRemove?: () => void;
};

/**
 * The photo of a meal (TASK-489 part M, ADR-0397 note 10): small beside
 * the meal; a touch opens it large, with «Remove photo». It is a file of
 * this phone and goes nowhere from here. A photo the phone no longer has
 * draws nothing.
 */
export function MealPhoto({ name, onRemove }: Props) {
  const [open, setOpen] = useState(false);
  const uri = mealPhotoUri(name);
  if (uri === null) {
    return null;
  }
  if (onRemove === undefined) {
    return (
      <Image
        style={styles.small}
        source={{ uri }}
        resizeMode="cover"
        accessibilityIgnoresInvertColors
        accessibilityLabel={t("Photo of this meal")}
        testID={`meal-photo-${name}`}
      />
    );
  }
  return (
    <>
      <Tap
        onPress={() => setOpen(true)}
        accessibilityRole="imagebutton"
        accessibilityLabel={t("Photo of this meal")}
        testID={`meal-photo-${name}`}
      >
        <Image
          style={styles.small}
          source={{ uri }}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
        />
      </Tap>
      <NutritionSheet
        visible={open}
        onClose={() => setOpen(false)}
        testID="meal-photo-open"
      >
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {t("Photo of this meal")}
          </Text>
          <CloseButton onPress={() => setOpen(false)} testID="meal-photo-close" />
        </View>
        <Image
          style={styles.large}
          source={{ uri }}
          resizeMode="contain"
          accessibilityIgnoresInvertColors
        />
        <Tap
          style={[gymStyles.button, photoStyles.danger, styles.remove]}
          onPress={() => {
            setOpen(false);
            onRemove();
          }}
          accessibilityRole="button"
          testID="meal-photo-remove"
        >
          <Text style={[gymStyles.buttonText, photoStyles.dangerText]}>
            {t("Remove photo")}
          </Text>
        </Tap>
      </NutritionSheet>
    </>
  );
}

const styles = StyleSheet.create({
  small: {
    width: MEAL_PHOTO_SIDE,
    height: MEAL_PHOTO_SIDE,
    borderRadius: radius.md,
    // The feature's green round the photo: it is what the list came from.
    borderWidth: 2,
    borderColor: photoLook.colour,
    backgroundColor: color.surfaceRaised,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    ...font.heading,
    flexShrink: 1,
    color: color.text,
  },
  large: {
    width: "100%",
    aspectRatio: 1,
    marginTop: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  // One button under the photo: as wide as the sheet, no taller than a button.
  remove: {
    flex: 0,
    marginTop: space.sm,
  },
});
