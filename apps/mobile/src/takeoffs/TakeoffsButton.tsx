import { useState } from "react";
import { Pressable, StyleSheet, Text } from "react-native";

import { EndSquare } from "../activities/EndHero";
import { FLIGHT_ICONS } from "../air/flightIcons";
import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { TakeoffsMap } from "./TakeoffsMap";
import { TAKEOFFS_ON } from "./takeoffsOn";

/**
 * «Takeoffs» under «Ready to fly» (TASK-493 part C): opens the map of
 * takeoffs over the whole screen. Nothing while TAKEOFFS_ON is off. Its own
 * file, so the flight page (TASK-479's) only places it. A row with its
 * square in the indigo of the air and «›» (TASK-523 part G4, ADR-0417).
 */
export function TakeoffsButton({
  fetchFn,
  on = TAKEOFFS_ON,
}: {
  fetchFn?: typeof fetch;
  /** For the tests: the switch as if it were on. */
  on?: boolean;
}) {
  const [open, setOpen] = useState(false);
  if (!on) {
    return null;
  }
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.button, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("Takeoffs")}
        testID="takeoffs-button"
      >
        <EndSquare
          colour={color.sport.air}
          source={FLIGHT_ICONS.takeoffs}
          testID="takeoffs-button-square"
        />
        <Text style={styles.text}>{t("Takeoffs")}</Text>
        <Text style={styles.arrow} importantForAccessibility="no">
          ›
        </Text>
      </Pressable>
      <TakeoffsMap visible={open} onClose={() => setOpen(false)} fetchFn={fetchFn} />
    </>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  pressed: {
    opacity: 0.85,
  },
  text: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  arrow: {
    color: color.textMuted,
    fontSize: fontSize.heading,
  },
});
