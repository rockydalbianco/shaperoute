import { useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { OpenSettings } from "../../permissions/OpenSettings";
import type { ImageSource } from "../../route/pickImage";
import { pickPhotos } from "../../social/composer/pickPhotos";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { MY_RECIPE, type MyRecipe } from "./myRecipes";
import { recipePhotoUri } from "./myRecipesStore";
import { withCover, withNewPhotos, withoutPhoto } from "./useMyRecipes";

type Props = {
  recipe: MyRecipe;
  /** The recipe with other photos: kept at once. */
  onChange: (recipe: MyRecipe) => void;
  /** The fake picker of the tests. */
  pick?: typeof pickPhotos;
};

/**
 * The photos of a recipe the user writes (TASK-564 part B, the user's
 * choice 3): from one to four, the first is the cover. They are chosen
 * from the library or taken now, made small and written again as a post's
 * photos are (pickPhotos.ts: a JPEG of at most 1080 px, none of the shot's
 * own data), and kept as files of this phone beside the recipe
 * (myRecipesStore.ts). A recipe is saved without one; the cover is asked
 * only to publish it (part C1).
 */
export function PhotosStep({ recipe, onChange, pick = pickPhotos }: Props) {
  const [choosing, setChoosing] = useState(false);
  const [picking, setPicking] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [denied, setDenied] = useState(false);
  const room = MY_RECIPE.photosMax - recipe.photos.length;

  async function choose(source: ImageSource) {
    setChoosing(false);
    setPicking(true);
    setProblem(null);
    setDenied(false);
    const picked = await pick(source, room);
    setPicking(false);
    switch (picked.kind) {
      case "picked": {
        const added = withNewPhotos(
          recipe,
          picked.photos.map((photo) => photo.base64),
        );
        if (added.recipe.photos.length > recipe.photos.length) {
          onChange(added.recipe);
        }
        if (!added.kept) {
          setProblem(t("This photo could not be kept on the phone. Try again."));
        } else if (picked.tooLarge) {
          setProblem(t("This picture is too large. Choose a smaller one."));
        }
        return;
      }
      case "cancelled":
        return;
      case "denied":
        setDenied(true);
        setProblem(
          t(
            "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
          ),
        );
        return;
      case "too_large":
        setProblem(t("This picture is too large. Choose a smaller one."));
        return;
      case "pick_failed":
        setProblem(t("Could not open the picture. Try again."));
    }
  }

  return (
    <View style={styles.step} testID="wizard-photos">
      <Text style={styles.small}>
        {t("From 1 to 4 photos. The first is the cover.")}
      </Text>
      <Text style={styles.small}>
        {t("You need at least one photo to publish the recipe.")}
      </Text>
      {recipe.photos.map((name, index) => {
        const uri = recipePhotoUri(name);
        return (
          <View key={name} style={styles.photo} testID={`wizard-photo-${index}`}>
            {uri !== null && (
              <Image
                style={styles.picture}
                source={{ uri }}
                resizeMode="cover"
                accessibilityIgnoresInvertColors
                accessibilityLabel={t("Photo")}
              />
            )}
            <View style={styles.beside}>
              {index === 0 ? (
                <Text style={styles.cover} testID="wizard-photo-cover">
                  {t("Cover")}
                </Text>
              ) : (
                <Tap
                  style={styles.link}
                  onPress={() => onChange(withCover(recipe, name))}
                  accessibilityRole="button"
                  testID={`wizard-photo-${index}-cover`}
                >
                  <Text style={styles.linkText}>{t("Use as cover")}</Text>
                </Tap>
              )}
              <Tap
                style={styles.link}
                onPress={() => onChange(withoutPhoto(recipe, name))}
                accessibilityRole="button"
                testID={`wizard-photo-${index}-remove`}
              >
                <Text style={styles.linkText}>{t("Remove photo")}</Text>
              </Tap>
            </View>
          </View>
        );
      })}
      {room > 0 && !choosing && (
        <Tap
          style={[gymStyles.button, styles.wide, picking && gymStyles.disabled]}
          onPress={() => setChoosing(true)}
          disabled={picking}
          accessibilityRole="button"
          accessibilityState={{ disabled: picking }}
          testID="wizard-add-photo"
        >
          <Text style={gymStyles.buttonText}>
            {picking ? t("Opening…") : t("Add photo")}
          </Text>
        </Tap>
      )}
      {choosing && (
        <View style={styles.chips}>
          <Tap
            style={gymStyles.chip}
            onPress={() => void choose("library")}
            accessibilityRole="button"
            testID="wizard-photo-library"
          >
            <Text style={gymStyles.chipText}>{t("Choose a picture")}</Text>
          </Tap>
          <Tap
            style={gymStyles.chip}
            onPress={() => void choose("camera")}
            accessibilityRole="button"
            testID="wizard-photo-camera"
          >
            <Text style={gymStyles.chipText}>{t("Take a photo")}</Text>
          </Tap>
          <Tap
            style={gymStyles.chip}
            onPress={() => setChoosing(false)}
            accessibilityRole="button"
          >
            <Text style={gymStyles.chipText}>{t("Cancel")}</Text>
          </Tap>
        </View>
      )}
      {problem !== null && (
        <>
          <Text
            style={styles.problem}
            accessibilityRole="alert"
            testID="wizard-photo-problem"
          >
            {problem}
          </Text>
          {denied && <OpenSettings />}
        </>
      )}
    </View>
  );
}

/** The side of a photo in the step, in points. */
const SIDE = 96;

const styles = StyleSheet.create({
  step: {
    gap: space.sm,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  photo: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  picture: {
    width: SIDE,
    height: SIDE,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  beside: {
    flex: 1,
  },
  cover: {
    ...font.body,
    minHeight: MIN_TAP_SIZE,
    textAlignVertical: "center",
    color: color.text,
  },
  // One button as wide as the step, no taller than a button.
  wide: {
    flex: 0,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.body,
    color: color.text,
    textDecorationLine: "underline",
  },
  problem: {
    ...font.small,
    color: color.error,
  },
});
