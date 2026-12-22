import { useCallback, useEffect, useState } from "react";
import { Alert, Platform, StyleSheet, Switch, Text, View } from "react-native";

import { useKeptPlans } from "../gym/plans";
import { t, tPlural } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { appUnits } from "../units/units";
import { readDone } from "./calendarData";
import { type DoneItem, pastCount } from "./calendarEvents";
import { PHONE_CALENDAR_ON } from "./calendarOn";
import { type CalendarKeeper, PHONE_KEEPER } from "./calendarStore";
import {
  addPastActivities,
  removeCalendar,
  syncCalendar,
  turnCalendarOff,
  turnCalendarOn,
} from "./calendarSync";
import { calendarAvailable, PHONE_CALENDAR, type PhoneCalendar } from "./phoneCalendar";

export type CalendarEntryProps = {
  /** PHONE_CALENDAR_ON; the tests turn it on. */
  enabled?: boolean;
  /** Whether the app was built with expo-calendar. */
  available?: boolean;
  phone?: PhoneCalendar;
  keeper?: CalendarKeeper;
  /** The activities done; the tests put their own. Null: not read. */
  read?: (sinceMs: number, history: boolean) => Promise<DoneItem[] | null>;
  now?: () => Date;
};

/**
 * «Calendar» in «Apps and devices» (TASK-635, ADR-0482; texts approved by
 * the user on 2026-12-21): the switch that writes the days of the plans and
 * the activities done into MuW's own calendar of the phone, the whole
 * history on request, and the way to take everything away. Nothing shows
 * with the switch of the feature off, or in an app built without
 * expo-calendar; the phone is asked for the calendar only when the person
 * turns «Add to calendar» on.
 */
export function CalendarEntry({
  enabled = PHONE_CALENDAR_ON,
  available = calendarAvailable(),
  phone = PHONE_CALENDAR,
  keeper = PHONE_KEEPER,
  read,
  now = () => new Date(),
}: CalendarEntryProps) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const plans = useKeptPlans();
  const [kept, setKept] = useState(() => keeper.load());
  const [busy, setBusy] = useState(false);
  const [refused, setRefused] = useState(false);
  const [added, setAdded] = useState<number | null>(null);

  const readItems = useCallback(
    (sinceMs: number, history: boolean): Promise<DoneItem[] | null> => {
      if (read !== undefined) {
        return read(sinceMs, history);
      }
      if (apiUrl === null || token === null) {
        return Promise.resolve(null);
      }
      return readDone({ baseUrl: apiUrl, token, units: appUnits(), sinceMs, history });
    },
    [apiUrl, read, token],
  );

  /** Writes what is wanted now; a reading that did not come writes nothing. */
  const write = useCallback(async (): Promise<void> => {
    const store = keeper.load();
    if (!store.on) {
      return;
    }
    const items = await readItems(store.sinceMs, store.history);
    if (items !== null) {
      await syncCalendar({ plans, items, now: now() }, phone, keeper);
    }
  }, [keeper, now, phone, plans, readItems]);

  // In step again whenever the page shows and whenever the plans change.
  useEffect(() => {
    if (!enabled || !available) {
      return;
    }
    let live = true;
    const show = () => {
      if (live) {
        setKept(keeper.load());
      }
    };
    void write().then(show, show);
    return () => {
      live = false;
    };
  }, [available, enabled, keeper, write]);

  if (!enabled || !available) {
    return null;
  }

  async function work(job: () => Promise<void>): Promise<void> {
    if (busy) {
      return;
    }
    setBusy(true);
    try {
      await job();
    } catch {
      // The phone refused: what is kept says where things stand.
    } finally {
      setKept(keeper.load());
      setBusy(false);
    }
  }

  function turn(on: boolean): void {
    setAdded(null);
    void work(async () => {
      if (!on) {
        await turnCalendarOff(keeper);
        return;
      }
      const access = await turnCalendarOn(now(), phone, keeper);
      setRefused(access !== "granted");
      if (access === "granted") {
        await write();
      }
    });
  }

  function askPast(): void {
    void work(async () => {
      const items = await readItems(kept.sinceMs, true);
      if (items === null) {
        return;
      }
      const n = pastCount(items, kept.sinceMs);
      Alert.alert(
        tPlural(
          n,
          "Add {count} activity to the calendar?",
          "Add {count} activities to the calendar?",
        ),
        undefined,
        [
          { text: t("Cancel"), style: "cancel" },
          {
            text: t("Add"),
            onPress: () =>
              void work(async () => {
                await addPastActivities(keeper);
                await write();
                setAdded(n);
              }),
          },
        ],
      );
    });
  }

  function askRemove(): void {
    Alert.alert(
      t("Remove the «MuW» calendar and all its events? Your activities stay in MuW."),
      undefined,
      [
        { text: t("Cancel"), style: "cancel" },
        {
          text: t("Remove"),
          style: "destructive",
          onPress: () => {
            setAdded(null);
            void work(() => removeCalendar(phone, keeper));
          },
        },
      ],
    );
  }

  return (
    <View style={styles.entry} testID="apps-devices-calendar">
      <Text style={styles.name} accessibilityRole="header">
        {t("Calendar")}
      </Text>
      <Text style={styles.words}>
        {t("Your plans and activities in your phone's calendar")}
      </Text>
      <View style={styles.menu}>
        <View style={styles.row}>
          <Text style={styles.rowText}>{t("Add to calendar")}</Text>
          <Switch
            value={kept.on}
            onValueChange={turn}
            disabled={busy}
            accessibilityLabel={t("Add to calendar")}
            testID="calendar-switch"
          />
        </View>
        {kept.on && !kept.history && (
          <Tap
            style={[styles.row, styles.line]}
            onPress={askPast}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={styles.rowText}>{t("Add past activities too")}</Text>
          </Tap>
        )}
        {kept.calendarId !== null && (
          <Tap
            style={[styles.row, styles.line]}
            onPress={askRemove}
            disabled={busy}
            accessibilityRole="button"
          >
            <Text style={styles.rowText}>
              {t("Remove everything from the calendar")}
            </Text>
          </Tap>
        )}
      </View>
      {added !== null && (
        <Text style={styles.note}>
          {tPlural(added, "{count} activity added", "{count} activities added")}
        </Text>
      )}
      {refused && <Text style={styles.note}>{refusedText(Platform.OS)}</Text>}
      <Text style={styles.note}>
        {t(
          "MuW creates a calendar called «MuW» and writes only there. It doesn't touch your other calendars.",
        )}
      </Text>
    </View>
  );
}

// As the entries of `settings/AppsDevicesPage.tsx`, where this one goes.
/**
 * Where to let MuW into the calendar after a «no»: each phone has its own
 * way through the settings.
 */
export function refusedText(os: string): string {
  return os === "android"
    ? t(
        "MuW can't write to the calendar. Allow it in Settings › Apps › MuW › Permissions › Calendar.",
      )
    : t("MuW can't write to the calendar. Allow it in Settings › MuW › Calendars.");
}

const styles = StyleSheet.create({
  entry: {
    gap: space.sm,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  words: {
    color: color.text,
    fontSize: fontSize.body,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  menu: {
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: space.md,
    gap: space.md,
  },
  line: {
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: color.border,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.medium,
  },
});
