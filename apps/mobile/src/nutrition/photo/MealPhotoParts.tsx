import { useEffect } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { color, font, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import type { LocalDay } from "../localDay";
import type { Meal } from "../plan";
import { MealPhoto } from "./MealPhoto";
import { forgetMealPhoto, useMealPhotos } from "./mealPhotoStore";
import {
  dropPhotoReading,
  usePhotoReading,
  watchPhotoReading,
} from "./photoReadingStore";
import type { PhotoReading } from "./photoReadings";
import { photoLook, photoStyles } from "./photoStyles";

type Props = {
  day: LocalDay;
  meal: Meal;
  /** «Check the list»: the list to correct opens. */
  onCheck: () => void;
  /** «Search for a food»: «Add food» opens on its search. */
  onSearch: () => void;
  /** «Try again»: «Add food» opens on «Add from a photo». */
  onRetry: () => void;
};

/** What the line of a reading says, and which of its buttons it has. */
type Line = {
  text: string;
  small?: string;
  check?: boolean;
  again?: boolean;
  search?: boolean;
  /** Still being read: the spinner turns beside the words. */
  busy?: boolean;
  /** It went wrong, or found nothing: the warning's veil. */
  wrong?: boolean;
};

function lineOf(reading: PhotoReading): Line {
  if (reading.state === "waiting") {
    return {
      busy: true,
      text: t("Reading your photo…"),
      small: t(
        "This usually takes a minute or two. You can keep using MuW: the list will be here when it's ready.",
      ),
    };
  }
  if (reading.state === "ready") {
    return (reading.items ?? []).length > 0
      ? { text: t("Your photo has been read."), check: true }
      : {
          text: t("No food found in this photo. Search for it instead."),
          search: true,
          wrong: true,
        };
  }
  return {
    text:
      reading.state === "lost"
        ? t(
            "This list expired before you opened it. Try again, or search for the food.",
          )
        : t("The photo could not be read. Try again, or search for the food."),
    again: true,
    search: true,
    wrong: true,
  };
}

/**
 * What «Add from a photo» leaves in a meal's card (TASK-489 part M): the
 * line of the photo being read, which turns into «Your photo has been
 * read.» with «Check the list» (the user's choice of 2026-12-03 on the
 * wait), and the photos whose list went to the diary, small beside the
 * meal. The line is a panel in the feature's green (photoStyles.ts), in
 * the warning's veil when the reading went wrong; its main button is the
 * yellow one.
 *
 * While the photo is read there is no «Cancel»: the server has no way to
 * stop a reading. A reading that ended badly leaves with either of its
 * buttons, and its photo with it; one that is ready leaves when its list
 * goes to the diary, or with «Remove photo».
 */
export function MealPhotoParts({ day, meal, onCheck, onSearch, onRetry }: Props) {
  const reading = usePhotoReading();
  const kept = useMealPhotos(day, meal);
  // The server is asked from the first look at a meal on: once is enough.
  useEffect(() => watchPhotoReading(), []);
  const here =
    reading !== null && reading.day === day && reading.meal === meal ? reading : null;
  const beside = kept.filter((name) => name !== here?.photo);
  if (here === null && beside.length === 0) {
    return null;
  }
  const line = here === null ? null : lineOf(here);
  return (
    <View style={styles.parts} testID={`meal-${meal}-photo`}>
      {here !== null && line !== null && (
        <View
          style={[photoStyles.panel, line.wrong && photoStyles.panelWarn]}
          testID="photo-reading"
        >
          <View style={styles.row}>
            <MealPhoto
              name={here.photo}
              onRemove={
                here.state === "waiting" ? undefined : () => dropPhotoReading(false)
              }
            />
            <View style={styles.words}>
              <View style={styles.saying}>
                {line.busy && <ActivityIndicator color={photoLook.colour} />}
                <Text
                  style={[styles.text, styles.grow]}
                  accessibilityLiveRegion="polite"
                  testID="photo-reading-text"
                >
                  {line.text}
                </Text>
              </View>
              {line.small !== undefined && (
                <Text style={styles.small}>{line.small}</Text>
              )}
            </View>
          </View>
          {(line.check || line.again || line.search) && (
            <View style={gymStyles.row}>
              {line.search && (
                <Tap
                  style={[
                    gymStyles.button,
                    line.again ? photoStyles.soft : gymStyles.primary,
                  ]}
                  onPress={() => {
                    dropPhotoReading(false);
                    onSearch();
                  }}
                  accessibilityRole="button"
                  testID="photo-reading-search"
                >
                  <Text
                    style={[
                      gymStyles.buttonText,
                      line.again ? photoStyles.softText : gymStyles.primaryText,
                    ]}
                  >
                    {t("Search for a food")}
                  </Text>
                </Tap>
              )}
              {line.again && (
                <Tap
                  style={[gymStyles.button, gymStyles.primary]}
                  onPress={() => {
                    dropPhotoReading(false);
                    onRetry();
                  }}
                  accessibilityRole="button"
                  testID="photo-reading-again"
                >
                  <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                    {t("Try again")}
                  </Text>
                </Tap>
              )}
              {line.check && (
                <Tap
                  style={[gymStyles.button, gymStyles.primary]}
                  onPress={onCheck}
                  accessibilityRole="button"
                  testID="photo-reading-check"
                >
                  <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
                    {t("Check the list")}
                  </Text>
                </Tap>
              )}
            </View>
          )}
        </View>
      )}
      {beside.length > 0 && (
        <View style={styles.photos}>
          {beside.map((name) => (
            <MealPhoto key={name} name={name} onRemove={() => forgetMealPhoto(name)} />
          ))}
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  parts: {
    gap: space.sm,
    paddingBottom: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  saying: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  grow: {
    flex: 1,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  photos: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
});
