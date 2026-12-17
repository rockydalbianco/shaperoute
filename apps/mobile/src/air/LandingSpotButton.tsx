import { useMemo } from "react";
import { Pressable, Share, StyleSheet, Text } from "react-native";

import { EndSquare } from "../activities/EndHero";
import { t } from "../i18n";
import type { Track } from "../navigation/trackRecorder";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { landingSpotMessage, landingSpotOf } from "./landingSpot";

/**
 * «Send my landing spot» (TASK-615, the user's choices of 2026-12-16): on a
 * flight's end, at the top of its rows, over «Flight analysis», in the
 * indigo of the flight. One tap opens the phone's share sheet with the
 * message ready, the link to the spot on Google Maps and the coordinates in
 * clear; the pilot chooses who gets it. With no point in the track there is
 * no row. An error of the share sheet says nothing, as «Share live».
 * Without signal in the valley the messaging app keeps the message until
 * there is some: the phone says so, not MuW.
 */

type ShareSheet = (message: string) => void;

const shareSheet: ShareSheet = (message) => {
  void Share.share({ message }).catch(() => undefined);
};

const MAP_PIN = require("../../assets/ui/icons/map-pin.png");

type Props = {
  track: Track;
  /** The square's colour: the flight's indigo. */
  colour: string;
  /** For the tests: the phone's share sheet. */
  share?: ShareSheet;
};

export function LandingSpotButton({ track, colour, share = shareSheet }: Props) {
  const spot = useMemo(() => landingSpotOf(track), [track]);
  if (spot === null) {
    return null;
  }
  return (
    <Pressable
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => share(landingSpotMessage(spot))}
      accessibilityRole="button"
      accessibilityLabel={t("Send my landing spot")}
      testID="landing-spot-send"
    >
      <EndSquare colour={colour} source={MAP_PIN} testID="landing-spot-square" />
      <Text style={styles.rowText}>{t("Send my landing spot")}</Text>
      <Text style={styles.arrow} importantForAccessibility="no">
        ›
      </Text>
    </Pressable>
  );
}

// As «Flight analysis» under it: a row with its square.
const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    backgroundColor: color.surfaceRaised,
  },
  pressed: {
    opacity: 0.85,
  },
  rowText: {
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
