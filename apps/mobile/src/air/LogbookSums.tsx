import { StyleSheet, Text, View } from "react-native";

import { t, tPlural } from "../i18n";
import { color, fontSize, fontWeight } from "../theme/tokens";
import { minutesText } from "../units/duration";
import { distanceLabel } from "../units/format";
import type { Units } from "../units/units";
import type { Sums } from "./logbook";
import type { BeforeMuw } from "./logbookBefore";
import type { LogbookView } from "./useLogbook";

/** The words and the column of the logbook's sums (TASK-617), shared by the
 * card and the page. */

/** «12 flights», «1 flight». */
export function flightsText(count: number): string {
  return tPlural(count, "{count} flight", "{count} flights");
}

/** «18 h 40 min», «25 min»; «0 h 00 min» for no time at all. */
export function hoursText(seconds: number): string {
  return seconds < 30
    ? t("{hours} h {minutes} min", { hours: 0, minutes: "00" })
    : minutesText(seconds);
}

/** «12 flights · 18 h 40 min · 240.5 km». */
export function sumsLine(sums: Sums, units: Units): string {
  return [
    flightsText(sums.flights),
    hoursText(sums.durationS),
    distanceLabel(sums.distanceM, units),
  ].join(" · ");
}

/** «Partial: your first 5000 activities only», or null. Only past
 * MAX_PAGES pages, so never for one activity: one text for both forms. */
export function partialLine(view: Pick<LogbookView, "partialOf">): string | null {
  return view.partialOf === null
    ? null
    : tPlural(
        view.partialOf,
        "Partial: your first {count} activities only",
        "Partial: your first {count} activities only",
      );
}

/** «incl. 340 flights · 212 h 00 min before MuW» under «In total»
 * (TASK-645, the user's answer 2 of 2026-12-22): what the pilot wrote is
 * always said, never mixed in silently. */
export function beforeLine(before: BeforeMuw): string {
  return tPlural(
    before.flights,
    "incl. {count} flight · {hours} before MuW",
    "incl. {count} flights · {hours} before MuW",
    { hours: hoursText(before.durationS) },
  );
}

/** «340 flights · 212 h 00 min»: what the pilot wrote, in the page's
 * «Before MuW». */
export function beforeSumsLine(before: BeforeMuw): string {
  return `${flightsText(before.flights)} · ${hoursText(before.durationS)}`;
}

/** One of the two columns: «This year», «In total». */
export function SumsColumn({
  title,
  sums,
  units,
  testID,
}: {
  title: string;
  sums: Sums;
  units: Units;
  testID: string;
}) {
  return (
    <View style={styles.column} testID={testID}>
      <Text style={styles.muted}>{title}</Text>
      <Text style={styles.big}>{flightsText(sums.flights)}</Text>
      <Text style={styles.line}>{hoursText(sums.durationS)}</Text>
      <Text style={styles.line}>{distanceLabel(sums.distanceM, units)}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  column: {
    flex: 1,
    gap: 2,
  },
  big: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  line: {
    color: color.text,
    fontSize: fontSize.small,
    fontVariant: ["tabular-nums"],
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
