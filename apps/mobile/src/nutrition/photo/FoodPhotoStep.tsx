import { useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { color, font, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import type { LocalDay } from "../localDay";
import type { Meal } from "../plan";
import { canSendPhotos, sendMealPhoto } from "./photoReadingStore";
import { pickFoodPhoto } from "./pickFoodPhoto";

type Props = {
  day: LocalDay;
  meal: Meal;
  /** «Log in»: where the app has the account. Left out, the words alone. */
  onLogIn?: () => void;
  /** The server took the photo: the sheet closes, the meal shows the wait. */
  onSent: () => void;
  /** Back to the search: «Cancel», or «Search for a food». */
  onSearch: () => void;
  // The tests give their own.
  signedIn?: boolean;
  pick?: typeof pickFoodPhoto;
  send?: typeof sendMealPhoto;
};

/**
 * - "start": the words on where the photo goes, and «Choose a photo»;
 * - "busy": the photo is being made small and sent;
 * - "day_limit": the account's photos of the day are used up;
 * - "failed": no network, a server that is off or busy, a photo too heavy.
 */
type At = "start" | "busy" | "day_limit" | "failed";

/**
 * «Add from a photo» (TASK-489 part M, ADR-0397 note 10): a step of «Add
 * food». It says where the photo goes before anything is chosen, takes one
 * photo from the library and sends it. The reading takes minutes, so the
 * step does not wait for it: with the server's yes the sheet closes and
 * the meal's card shows the wait (the user's choice of 2026-12-03).
 *
 * Only with an account: the server counts the photos of a day by it.
 */
export function FoodPhotoStep({
  day,
  meal,
  onLogIn,
  onSent,
  onSearch,
  signedIn = canSendPhotos(),
  pick = pickFoodPhoto,
  send = sendMealPhoto,
}: Props) {
  const [at, setAt] = useState<At>("start");

  async function choose() {
    setAt("busy");
    const picked = await pick();
    if (picked.kind === "cancelled") {
      setAt("start");
      return;
    }
    if (picked.kind !== "picked") {
      setAt("failed");
      return;
    }
    const refusal = await send(day, meal, picked.photo);
    if (refusal === null) {
      onSent();
    } else {
      setAt(refusal === "day_limit" ? "day_limit" : "failed");
    }
  }

  if (!signedIn) {
    return (
      <View style={styles.step} testID="food-photo-step">
        <Text style={styles.title} accessibilityRole="header">
          {t("Add from a photo")}
        </Text>
        <Text style={styles.text} testID="food-photo-log-in-text">
          {t("Log in to add food from a photo.")}
        </Text>
        <View style={gymStyles.row}>
          <Tap style={gymStyles.button} onPress={onSearch} accessibilityRole="button">
            <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
          </Tap>
          {onLogIn !== undefined && (
            <Tap
              style={gymStyles.button}
              onPress={onLogIn}
              accessibilityRole="button"
              testID="food-photo-log-in"
            >
              <Text style={gymStyles.buttonText}>{t("Log in")}</Text>
            </Tap>
          )}
        </View>
      </View>
    );
  }

  if (at === "day_limit" || at === "failed") {
    return (
      <View style={styles.step} testID="food-photo-step">
        <Text style={styles.title} accessibilityRole="header">
          {t("Add from a photo")}
        </Text>
        <Text style={styles.text} testID="food-photo-problem">
          {at === "day_limit"
            ? t("You've used today's 10 photos. Search for the food instead.")
            : t("The photo could not be read. Try again, or search for the food.")}
        </Text>
        <View style={gymStyles.row}>
          <Tap
            style={gymStyles.button}
            onPress={onSearch}
            accessibilityRole="button"
            testID="food-photo-search"
          >
            <Text style={gymStyles.buttonText}>{t("Search for a food")}</Text>
          </Tap>
          {at === "failed" && (
            <Tap
              style={gymStyles.button}
              onPress={() => setAt("start")}
              accessibilityRole="button"
              testID="food-photo-again"
            >
              <Text style={gymStyles.buttonText}>{t("Try again")}</Text>
            </Tap>
          )}
        </View>
      </View>
    );
  }

  const busy = at === "busy";
  return (
    <View style={styles.step} testID="food-photo-step">
      <Text style={styles.title} accessibilityRole="header">
        {t("Add from a photo")}
      </Text>
      <Text style={styles.text}>
        {t(
          "Choose a photo of your meal. It goes to MuW's server, where a model suggests the foods and grams in it; the server deletes it right after. The photo stays on your phone, next to the meal.",
        )}
      </Text>
      {busy && (
        <Text
          style={styles.muted}
          accessibilityLiveRegion="polite"
          testID="food-photo-busy"
        >
          {t("Reading your photo…")}
        </Text>
      )}
      <View style={gymStyles.row}>
        <Tap
          style={[gymStyles.button, busy && gymStyles.disabled]}
          onPress={onSearch}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
        >
          <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
        </Tap>
        <Tap
          style={[gymStyles.button, gymStyles.primary, busy && gymStyles.disabled]}
          onPress={() => void choose()}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
          testID="food-photo-choose"
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("Choose a photo")}
          </Text>
        </Tap>
      </View>
      <Text style={styles.muted}>{t("10 photos a day.")}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexShrink: 1,
    gap: space.sm,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
  },
});
