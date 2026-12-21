import { useEffect, useMemo } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { SwitchRow } from "../contest/EnterSwitch";
import { t } from "../i18n";
import { ApresSki } from "../ski/ApresSki";
import {
  isEmpty,
  isShared,
  lastShareOf,
  rate,
  type ShareSenders,
  sendShares,
  shareNotes,
  useDayNotes,
  useNotesVersion,
} from "../ski/dayNotesStore";
import { DayRating } from "../ski/DayRating";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, space } from "../theme/tokens";

type Props = {
  /** The day's key (`activityKey`), as GET /me/ski-days gives it. */
  dayKey: string;
  /** The sport's colour for what is chosen. */
  colour?: string;
  /** «Rating and après-ski» over it: in a day opened from «Days»; at the
   * end of a day the choices above have their own. */
  titled?: boolean;
};

/**
 * The rating and the après-ski of a day (TASK-549 part E, ADR-0433), at its
 * end and in the day opened from «Days», where they can be changed later.
 * Kept on this phone only unless «Share rating and après-ski» is on (part
 * G, off at first), and the line under them says which. Shared, each
 * change goes to the server; a day not saved yet waits, and goes when
 * «Days» opens (SkiDaysPage). In a day opened from «Days», which the
 * server has, a send that did not go says so.
 */
export function SkiDayNotes({ dayKey, colour, titled = false }: Props) {
  const [notes, change] = useDayNotes(dayKey);
  useNotesVersion();
  const { shareSkiNotesOf, unshareSkiNotesOf } = useDrawingsDoor();
  const senders = useMemo<ShareSenders | null>(
    () =>
      shareSkiNotesOf === undefined || unshareSkiNotesOf === undefined
        ? null
        : { share: shareSkiNotesOf, unshare: unshareSkiNotesOf },
    [shareSkiNotesOf, unshareSkiNotesOf],
  );
  const waiting = notes.sharing === "put" || notes.sharing === "delete";
  useEffect(() => {
    if (waiting && senders !== null) {
      void sendShares(senders, new Set([dayKey]));
    }
  }, [dayKey, notes, senders, waiting]);
  const shared = isShared(notes);
  const last = lastShareOf(dayKey);
  const failed = titled && waiting && last !== null && last !== "sent";
  return (
    <View style={styles.box} testID="ski-day-notes">
      {titled && (
        <Text style={styles.title} accessibilityRole="header">
          {t("Rating and après-ski")}
        </Text>
      )}
      <DayRating
        rating={notes.rating}
        onRate={(stars) => change(rate(notes, stars))}
        colour={colour}
      />
      <ApresSki
        notes={notes}
        onApres={(apres) => change({ ...notes, apres })}
        colour={colour}
      />
      <SwitchRow
        label={t("Share rating and après-ski")}
        on={shared}
        onChange={(on) => shareNotes(dayKey, on)}
        disabled={!shared && isEmpty(notes)}
      />
      <Text style={styles.only}>
        {shared
          ? t(
              "Shared: it counts on the evenings leaderboard once the day is published.",
            )
          : t("Only on this phone: nobody else sees it.")}
      </Text>
      {failed && senders !== null && (
        <Pressable
          onPress={() => void sendShares(senders, new Set([dayKey]))}
          accessibilityRole="button"
          accessibilityLiveRegion="polite"
          hitSlop={space.sm}
          testID="ski-day-notes-again"
        >
          <Text style={styles.again}>{t("Could not share. Try again.")}</Text>
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.md,
  },
  title: {
    ...font.label,
    color: color.textMuted,
  },
  only: {
    ...font.small,
    color: color.textMuted,
  },
  again: {
    ...font.small,
    color: color.text,
    textDecorationLine: "underline",
  },
});
