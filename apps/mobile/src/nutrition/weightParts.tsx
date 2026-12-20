import { StyleSheet, Text, View } from "react-native";

import { appLanguage } from "../i18n/language";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { type LocalDay, startOf } from "./localDay";

/**
 * What the weight page (TASK-489 part K1) and the pages of the body
 * measurements (TASK-624 part B) share: the day in words for a screen
 * reader, the row of choices, and the styles.
 */

/** The day of a weigh-in in words, for a screen reader (TASK-541):
 * «Wednesday 4 September», with its year when it is of another year; the
 * row itself shows «4 Sep». */
export function wordDay(day: LocalDay, today: LocalDay): string {
  const date = startOf(day);
  if (date === null) {
    return "";
  }
  const words: Intl.DateTimeFormatOptions = {
    weekday: "long",
    day: "numeric",
    month: "long",
  };
  if (day.slice(0, 4) !== today.slice(0, 4)) {
    words.year = "numeric";
  }
  return date.toLocaleDateString(appLanguage(), words);
}

export function Choices({
  options,
  on,
  onChoose,
  testID,
}: {
  options: readonly { key: string; label: string }[];
  on: string;
  onChoose: (key: string) => void;
  testID: string;
}) {
  return (
    <View style={weightStyles.choices} accessibilityRole="radiogroup">
      {options.map((option) => {
        const chosen = option.key === on;
        return (
          <Tap
            key={option.key}
            style={[weightStyles.choice, chosen && weightStyles.choiceOn]}
            onPress={() => onChoose(option.key)}
            accessibilityRole="radio"
            accessibilityState={{ checked: chosen }}
            testID={`${testID}-${option.key}`}
          >
            <Text style={chosen ? weightStyles.text : weightStyles.muted}>
              {option.label}
            </Text>
          </Tap>
        );
      })}
    </View>
  );
}

export const weightStyles = StyleSheet.create({
  scroll: {
    flexShrink: 1,
  },
  body: {
    gap: space.sm,
    paddingBottom: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  section: {
    ...font.cardTitle,
    color: color.text,
    marginTop: space.md,
  },
  chart: {
    marginTop: space.md,
  },
  hero: {
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  big: {
    ...font.title,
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
  more: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    ...font.body,
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  problem: {
    ...font.small,
    color: color.error,
  },
  choices: {
    flexDirection: "row",
    padding: 2,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  choice: {
    flex: 1,
    minHeight: MIN_TAP_SIZE - space.sm,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
  },
  choiceOn: {
    backgroundColor: color.surfaceRaised,
  },
  tiles: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: space.xs / 2,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  card: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  wide: {
    flex: 0,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    borderTopWidth: 1,
    borderTopColor: color.border,
  },
  back: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  field: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  input: {
    width: 120,
  },
});
