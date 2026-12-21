import type { ActivityCalendar, CalendarActivity } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { dayLabel } from "../activities/activityText";
import { fetchActivityCalendar } from "../api/activityCalendar";
import { phoneTimeZone } from "../api/gymCalendar";
import { t } from "../i18n";
import { clockLabel } from "../navigation/freeRun";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { runDistanceLabel } from "../units/format";
import type { Units } from "../units/units";

/**
 * «Last flight» on «Today» of the paragliding mode (TASK-526 part C,
 * ADR-0421): read from the calendar of the flights that the flight page
 * already asks for (GET /me/activity-calendar?sport=paragliding), nothing
 * new on the server. This month's latest flight; with none this month, the
 * latest of the most recent month with flights among the twelve of `trend`,
 * with one request more.
 */

/** The latest flight of a month of the calendar; null without one. The
 * days and each day's flights come the first first. */
export function latestFlightOf(calendar: ActivityCalendar): CalendarActivity | null {
  const day = calendar.days[calendar.days.length - 1];
  return day?.activities[day.activities.length - 1] ?? null;
}

/**
 * The month to ask when `calendar` has no flight: the most recent month
 * before it with flights, among the twelve of `trend`; null when it has a
 * flight, or no month has one.
 */
export function monthToAsk(calendar: ActivityCalendar): string | null {
  if (latestFlightOf(calendar) !== null) {
    return null;
  }
  for (let i = calendar.trend.length - 1; i >= 0; i--) {
    const month = calendar.trend[i];
    if (month.month < calendar.month && month.count > 0) {
      return month.month;
    }
  }
  return null;
}

/**
 * The last flight, from this month's calendar of the flights (null while it
 * has not come). Null until it is known, and when there is none.
 */
export function useLastFlight(
  month: ActivityCalendar | null,
  fetchFn?: typeof fetch,
): CalendarActivity | null {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  // The latest flight of the month asked, kept with the month it is of: a
  // newer month asked leaves the old answer unused.
  const [earlier, setEarlier] = useState<{
    month: string;
    flight: CalendarActivity | null;
  } | null>(null);
  const ask = month === null ? null : monthToAsk(month);

  useEffect(() => {
    if (ask === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchActivityCalendar(apiUrl, token, phoneTimeZone(), ask, "paragliding", {
      fetchFn,
    }).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setEarlier({ month: ask, flight: latestFlightOf(outcome.value) });
      }
    });
    return () => {
      live = false;
    };
  }, [ask, apiUrl, token, fetchFn]);

  if (month === null) {
    return null;
  }
  if (ask === null) {
    return latestFlightOf(month);
  }
  return earlier?.month === ask ? earlier.flight : null;
}

/** «1:12:00 · 34.00 km · Monte Cucco»: the time, the distance, and the
 * flight's name or place when it has one. */
export function lastFlightLine(flight: CalendarActivity, units: Units): string {
  const parts = [
    clockLabel(flight.duration_s * 1000),
    runDistanceLabel(flight.distance_m, units),
  ];
  const name = flight.title ?? flight.place;
  if (name !== null && name.trim() !== "") {
    parts.push(name);
  }
  return parts.join(" · ");
}

type Props = {
  /** This month's flights, as the flight page asked them; null until they
   * come. */
  month: ActivityCalendar | null;
  units: Units;
  /** Opens the flight. */
  onOpen: (id: string) => void;
  /** For the tests: the API asked with this. */
  fetchFn?: typeof fetch;
};

/**
 * «Last flight» on «Today» of the paragliding mode (TASK-526 part C, the
 * sketch the user approved on 2026-11-29): its day, then its time, its
 * distance and its place; a touch opens it. In the face of «Your flights»
 * under it. Nothing before the first flight. The highest point of the
 * sketch is not here: the calendar does not give it.
 */
export function LastFlight({ month, units, onOpen, fetchFn }: Props) {
  const flight = useLastFlight(month, fetchFn);
  if (flight === null) {
    return null;
  }
  const title = t("Last flight");
  const day = dayLabel(flight.started_at);
  const line = lastFlightLine(flight, units);
  return (
    <Pressable
      style={({ pressed }) => [styles.box, pressed && styles.pressed]}
      onPress={() => onOpen(flight.id)}
      accessibilityRole="button"
      accessibilityLabel={`${title}, ${day}, ${line}`}
      testID="last-flight"
    >
      <View style={styles.head}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.muted}>{day}</Text>
      </View>
      <View style={styles.foot}>
        <Text style={styles.line} testID="last-flight-line">
          {line}
        </Text>
        <Text style={styles.muted} importantForAccessibility="no">
          ›
        </Text>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
    minHeight: MIN_TAP_SIZE,
  },
  pressed: {
    opacity: 0.85,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  line: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
