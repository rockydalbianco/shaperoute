import type { LatLon } from "@shaperoute/shared-types";
import { useState } from "react";
import { StyleSheet, Text } from "react-native";

import { t, tLater } from "../i18n";
import { useCurrentPosition } from "../location/useCurrentPosition";
import { color, fontSize } from "../theme/tokens";
import { clockText, NO_VALUE } from "./flightUnits";
import { eveningOf } from "./sun";

/**
 * Today's sunset and end of civil dusk in «Ready to fly» (TASK-622 part A,
 * the user's answers of 2026-12-18): «Sunset 16:32 · Civil dusk 17:07»,
 * where the phone is, worked out on the phone. Times only: no warning, no
 * colour, no advice. Without a position, no row.
 */

export const SUNSET_AT = tLater("Sunset {time}");
export const CIVIL_DUSK_AT = tLater("Civil dusk {time}");

/** «Sunset 16:32 · Civil dusk 17:07»; «–» for a time there is none of. */
export function sunsetLineText(point: LatLon, nowMs: number): string {
  const { sunsetMs, civilDuskMs } = eveningOf(point, nowMs);
  const time = (ms: number | null) => (ms === null ? NO_VALUE : clockText(ms));
  return `${t(SUNSET_AT, { time: time(sunsetMs) })} · ${t(CIVIL_DUSK_AT, {
    time: time(civilDuskMs),
  })}`;
}

export function SunsetLine({ nowMs }: { nowMs?: number }) {
  // The day from when the page opened: Date.now() is no render's.
  const [openedMs] = useState(() => Date.now());
  const { position } = useCurrentPosition();
  if (position.status !== "ok") {
    return null;
  }
  return (
    <Text style={styles.line} testID="ready-sunset">
      {sunsetLineText(position.point, nowMs ?? openedMs)}
    </Text>
  );
}

const styles = StyleSheet.create({
  line: {
    color: color.text,
    fontSize: fontSize.body,
  },
});
