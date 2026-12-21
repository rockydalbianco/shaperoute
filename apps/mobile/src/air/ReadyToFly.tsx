import { StyleSheet, Text, View } from "react-native";

import { EndSquare } from "../activities/EndHero";
import { SwitchRow } from "../contest/EnterSwitch";
import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { HeroCard } from "../ui/HeroCard";
import { setLiveAtStart, useLiveAtStart } from "./liveAtStart";
import { PreflightRow } from "./PreflightRow";
import { PREFLIGHT_ON } from "./preflightSwitch";
import { SunsetLine } from "./SunsetLine";
import { SUNSET_ON } from "./sunsetSwitch";
import { GPS_READY_M, type GpsState, gpsLine } from "./useGpsAccuracy";
import { WindCard } from "./WindCard";

type Props = {
  gps: GpsState;
  /** Somebody is signed in: a live link can be made. */
  signedIn: boolean;
};

/**
 * «Ready to fly» under «Record your flight» (TASK-305 part R5b): how good
 * the GPS is now, and «Share live at start», always in sight before the
 * start as the user chose (ADR-0352 «precisazione»). Without an account no
 * switch: a link needs one.
 *
 * In the indigo of the air (TASK-523 part G4, ADR-0417): «Ready to fly»
 * in a hero card with the paraglider's square, the dot of a ready GPS in
 * the indigo; «Share live at start» under it, as it was.
 */
export function ReadyToFly({ gps, signedIn }: Props) {
  const live = useLiveAtStart();
  const line = gpsLine(gps);
  const ready = gps.kind === "fix" && gps.accuracyM <= GPS_READY_M;
  // TASK-628: with the pre-flight check the card is always there.
  if (line === null && !signedIn && !PREFLIGHT_ON) {
    return null;
  }
  return (
    <View style={styles.box} testID="ready-to-fly">
      <HeroCard colour={color.sport.air} testID="ready-to-fly-hero">
        <View style={styles.head}>
          <EndSquare
            colour={color.sport.air}
            activity="paragliding"
            testID="ready-to-fly-square"
          />
          <Text style={styles.title} accessibilityRole="header">
            {t("Ready to fly")}
          </Text>
        </View>
        {line !== null && (
          <View style={styles.gps}>
            <View
              style={[styles.dot, ready && styles.dotReady]}
              importantForAccessibility="no"
              testID="ready-gps-dot"
            />
            <Text style={styles.line} testID="ready-gps">
              {line}
            </Text>
          </View>
        )}
        {/* TASK-622 A: today's sunset and end of civil dusk, where the phone
            is; the position is read only while the row shows. */}
        {SUNSET_ON && gps.kind === "fix" ? <SunsetLine /> : null}
        {/* Part H: the wind aloft, where the phone is. */}
        {gps.kind === "fix" ? <WindCard /> : null}
        {/* TASK-628 A: the pilot's own pre-flight check, last before the
            start; never a warning. */}
        {PREFLIGHT_ON ? <PreflightRow /> : null}
      </HeroCard>
      {signedIn && (
        <>
          <SwitchRow
            label={t("Share live at start")}
            on={live}
            onChange={(on) => setLiveAtStart(on)}
          />
          <Text style={styles.muted}>
            {t(
              "When the countdown ends, MuW makes the link and opens the share sheet.",
            )}
          </Text>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  gps: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // Not the colour alone: the words say ready or weak.
  dot: {
    width: 10,
    height: 10,
    borderRadius: radius.pill,
    backgroundColor: color.textFaint,
  },
  // Ready in the air's indigo (TASK-523 G4), no longer the route's yellow.
  dotReady: {
    backgroundColor: color.sport.air,
  },
  line: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
