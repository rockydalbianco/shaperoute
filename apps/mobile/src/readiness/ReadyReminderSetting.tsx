import { useEffect, useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { OpenSettings } from "../permissions/OpenSettings";
import { PUSH_NOT_ALLOWED } from "../settings/notificationFields";
import { MINUTE_STEP, stepped } from "../stretch/MorningStretchSetting";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  phoneReminder,
  type ReadyPhone,
  type ReadyReminder,
  type ReminderStore,
  syncReadyNotice,
  THIS_PHONE,
} from "./morningReady";

type Props = {
  /** Where the setting is kept, and the phone; the tests put their own. */
  store?: ReminderStore;
  phone?: ReadyPhone;
};

/**
 * The morning notification's setting on the page «Ready today?» (TASK-603
 * part B3): on or off, and its time. Turning it on asks the phone for
 * notifications; refused, it stays off and says why, with the way to the
 * phone's Settings. The same line shows when the phone no longer allows
 * them.
 */
export function ReadyReminderSetting({
  store = phoneReminder,
  phone = THIS_PHONE,
}: Props) {
  const [reminder, setReminder] = useState<ReadyReminder>(() => store.load());
  const [refused, setRefused] = useState(false);
  const asking = useRef(false);

  useEffect(() => {
    let live = true;
    void phone.permission().then((answer) => {
      // Asked before, and the phone says no: the switch tells why.
      if (live && answer === "denied" && store.load().asked) setRefused(true);
    });
    return () => {
      live = false;
    };
  }, [phone, store]);

  function keep(change: Partial<ReadyReminder>) {
    const next = { ...store.load(), ...change };
    store.save(next);
    setReminder(next);
    void syncReadyNotice(next, phone);
  }

  async function turn(on: boolean) {
    if (asking.current) return;
    if (on) {
      // The phone first: a switch on with notifications refused would
      // remind of nothing.
      asking.current = true;
      const answer = await phone.ask();
      asking.current = false;
      if (answer !== "granted") {
        setRefused(true);
        keep({ on: false, asked: true });
        return;
      }
    }
    setRefused(false);
    keep({ on, asked: true });
  }

  return (
    <View style={styles.group}>
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => void turn(!reminder.on)}
        accessibilityRole="switch"
        accessibilityLabel={t("Morning reminder")}
        accessibilityState={{ checked: reminder.on }}
        testID="ready-reminder-switch"
      >
        <Text style={styles.rowText}>{t("Morning reminder")}</Text>
        <View style={[styles.track, reminder.on && styles.trackOn]}>
          <View style={[styles.knob, reminder.on && styles.knobOn]} />
        </View>
      </Pressable>
      {refused && (
        <View style={styles.refused}>
          <Text style={styles.problem} accessibilityLiveRegion="polite">
            {t(PUSH_NOT_ALLOWED)}
          </Text>
          <OpenSettings />
        </View>
      )}
      {reminder.on && (
        <View style={styles.time}>
          <Text style={styles.label}>{t("Reminder time")}</Text>
          <Stepper
            name={t("Hour")}
            shown={String(reminder.hour)}
            onLess={() => keep({ hour: (reminder.hour + 23) % 24 })}
            onMore={() => keep({ hour: (reminder.hour + 1) % 24 })}
          />
          <Text style={styles.colon}>:</Text>
          <Stepper
            name={t("Minutes")}
            shown={String(reminder.minute).padStart(2, "0")}
            onLess={() => keep({ minute: stepped(reminder.minute, -MINUTE_STEP) })}
            onMore={() => keep({ minute: stepped(reminder.minute, MINUTE_STEP) })}
          />
        </View>
      )}
    </View>
  );
}

/** A number between «−» and «+». */
function Stepper({
  name,
  shown,
  onLess,
  onMore,
}: {
  name: string;
  shown: string;
  onLess: () => void;
  onMore: () => void;
}) {
  return (
    <View style={styles.stepper}>
      <Tap
        style={styles.step}
        onPress={onLess}
        accessibilityRole="button"
        accessibilityLabel={`${name} −`}
      >
        <Text style={styles.stepText}>−</Text>
      </Tap>
      <Text style={styles.number} accessibilityLabel={`${name}, ${shown}`}>
        {shown}
      </Text>
      <Tap
        style={styles.step}
        onPress={onMore}
        accessibilityRole="button"
        accessibilityLabel={`${name} +`}
      >
        <Text style={styles.stepText}>+</Text>
      </Tap>
    </View>
  );
}

// The switch and the steppers as those of «Morning stretch»
// (`../stretch/MorningStretchSetting`), in a group of the page.
const styles = StyleSheet.create({
  group: {
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.group,
    backgroundColor: color.surface,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  pressed: {
    opacity: 0.6,
  },
  rowText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.medium,
  },
  // Neutral: the yellow belongs to the route (docs/UI.md, «Il tema»).
  track: {
    width: 40,
    height: 24,
    justifyContent: "center",
    paddingHorizontal: 3,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  trackOn: {
    backgroundColor: color.text,
  },
  knob: {
    width: 18,
    height: 18,
    borderRadius: radius.pill,
    backgroundColor: color.textMuted,
  },
  knobOn: {
    alignSelf: "flex-end",
    backgroundColor: color.background,
  },
  refused: {
    gap: space.sm,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  time: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: space.sm,
  },
  label: {
    flexGrow: 1,
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  colon: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  stepper: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  step: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.background,
  },
  stepText: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  number: {
    minWidth: MIN_TAP_SIZE,
    textAlign: "center",
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
});
