import { useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { color, font, radius, space } from "../../theme/tokens";
import { IconSquare } from "../../ui/IconSquare";
import { Tap } from "../../ui/Tap";
import type { LocalDay } from "../localDay";
import type { Meal } from "../plan";
import { canSendPhotos, sendMealPhoto } from "./photoReadingStore";
import { PHOTO_SIGN, photoLook, photoStyles } from "./photoStyles";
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

  // The same head in every state: the camera on the feature's veil, and
  // the name of what this is.
  const head = (
    <View style={styles.head}>
      <IconSquare colour={photoLook.colour} size={PHOTO_SIGN}>
        <Text style={photoStyles.signLarge}>📷</Text>
      </IconSquare>
      <Text style={[styles.title, styles.grow]} accessibilityRole="header">
        {t("Add from a photo")}
      </Text>
    </View>
  );

  if (!signedIn) {
    return (
      <View style={styles.step} testID="food-photo-step">
        {head}
        <Text style={styles.text} testID="food-photo-log-in-text">
          {t("Log in to add food from a photo.")}
        </Text>
        <View style={gymStyles.row}>
          <Tap
            style={[gymStyles.button, photoStyles.soft]}
            onPress={onSearch}
            accessibilityRole="button"
          >
            <Text style={[gymStyles.buttonText, photoStyles.softText]}>
              {t("Cancel")}
            </Text>
          </Tap>
          {onLogIn !== undefined && (
            <Tap
              style={[gymStyles.button, gymStyles.primary]}
              onPress={onLogIn}
              accessibilityRole="button"
              testID="food-photo-log-in"
            >
              <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                {t("Log in")}
              </Text>
            </Tap>
          )}
        </View>
      </View>
    );
  }

  if (at === "day_limit" || at === "failed") {
    return (
      <View style={styles.step} testID="food-photo-step">
        {head}
        <View style={[photoStyles.panel, photoStyles.panelWarn]}>
          <Text style={styles.text} testID="food-photo-problem">
            {at === "day_limit"
              ? t("You've used today's 10 photos. Search for the food instead.")
              : t("The photo could not be read. Try again, or search for the food.")}
          </Text>
        </View>
        <View style={gymStyles.row}>
          <Tap
            style={[
              gymStyles.button,
              at === "failed" ? photoStyles.soft : gymStyles.primary,
            ]}
            onPress={onSearch}
            accessibilityRole="button"
            testID="food-photo-search"
          >
            <Text
              style={[
                gymStyles.buttonText,
                at === "failed" ? photoStyles.softText : gymStyles.primaryText,
              ]}
            >
              {t("Search for a food")}
            </Text>
          </Tap>
          {at === "failed" && (
            <Tap
              style={[gymStyles.button, gymStyles.primary]}
              onPress={() => setAt("start")}
              accessibilityRole="button"
              testID="food-photo-again"
            >
              <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                {t("Try again")}
              </Text>
            </Tap>
          )}
        </View>
      </View>
    );
  }

  const busy = at === "busy";
  return (
    <View style={styles.step} testID="food-photo-step">
      {head}
      <Text style={styles.text}>
        {t(
          "Choose a photo of your meal. It goes to MuW's server, where a model suggests the foods and grams in it; the server deletes it right after. The photo stays on your phone, next to the meal.",
        )}
      </Text>
      {busy && (
        <View style={styles.busy}>
          <ActivityIndicator color={photoLook.colour} />
          <Text
            style={styles.muted}
            accessibilityLiveRegion="polite"
            testID="food-photo-busy"
          >
            {t("Reading your photo…")}
          </Text>
        </View>
      )}
      <View style={gymStyles.row}>
        <Tap
          style={[gymStyles.button, photoStyles.soft, busy && gymStyles.disabled]}
          onPress={onSearch}
          disabled={busy}
          accessibilityRole="button"
          accessibilityState={{ disabled: busy }}
        >
          <Text style={[gymStyles.buttonText, photoStyles.softText]}>
            {t("Cancel")}
          </Text>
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
      <View style={styles.limit}>
        <Text style={styles.limitText}>{t("10 photos a day.")}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  step: {
    flexShrink: 1,
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  grow: {
    flex: 1,
  },
  busy: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // The day's limit: a small label in the feature's colour, not a button.
  limit: {
    alignSelf: "flex-start",
    paddingHorizontal: space.md,
    paddingVertical: space.xs,
    borderRadius: radius.pill,
    backgroundColor: photoLook.veil,
  },
  limitText: {
    ...font.small,
    color: photoLook.ink,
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
