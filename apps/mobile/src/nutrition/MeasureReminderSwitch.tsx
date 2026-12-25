import { useRef, useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import {
  type MeasurePhone,
  measureMonthSwitchedOn,
  THIS_PHONE,
  turnMeasureMonth,
  useMeasureMonth,
} from "../body/measureReminder";
import { t } from "../i18n";
import { OpenSettings } from "../permissions/OpenSettings";
import { PUSH_NOT_ALLOWED } from "../settings/notificationFields";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";

type Props = {
  /** The phone; the tests put their own. */
  phone?: MeasurePhone;
};

/**
 * «Remind me every month» in the section of the measurements (TASK-674
 * part A, the user's choice 1): a notification on the 1st of each month,
 * off until turned on. Turning it on asks the phone for notifications;
 * refused, it stays off and says why, with the way to the phone's
 * Settings. Nothing while the part is off.
 */
export function MeasureReminderSwitch({ phone = THIS_PHONE }: Props) {
  const setting = useMeasureMonth();
  const [refused, setRefused] = useState(false);
  const asking = useRef(false);

  if (!measureMonthSwitchedOn()) {
    return null;
  }

  async function turn(on: boolean) {
    if (asking.current) return;
    asking.current = true;
    const outcome = await turnMeasureMonth(on, phone);
    asking.current = false;
    setRefused(outcome === "refused");
  }

  return (
    <View style={styles.group} testID="measure-reminder">
      <Pressable
        style={({ pressed }) => [styles.row, pressed && styles.pressed]}
        onPress={() => void turn(!setting.on)}
        accessibilityRole="switch"
        accessibilityLabel={t("Remind me every month")}
        accessibilityHint={t("A notification on the 1st of each month.")}
        accessibilityState={{ checked: setting.on }}
        testID="measure-reminder-switch"
      >
        <View style={styles.words}>
          <Text style={styles.text}>{t("Remind me every month")}</Text>
          <Text style={styles.muted}>
            {t("A notification on the 1st of each month.")}
          </Text>
        </View>
        <View style={[styles.track, setting.on && styles.trackOn]}>
          <View style={[styles.knob, setting.on && styles.knobOn]} />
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
    </View>
  );
}

// The switch as that of «Morning reminder» (readiness/ReadyReminderSetting).
const styles = StyleSheet.create({
  group: {
    gap: space.sm,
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
  words: {
    flex: 1,
    gap: space.xs,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  muted: {
    ...font.small,
    color: color.textMuted,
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
    ...font.body,
    color: color.error,
  },
});
