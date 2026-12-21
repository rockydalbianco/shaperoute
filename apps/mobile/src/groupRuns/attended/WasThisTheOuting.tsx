import type { GroupRunFittingActivity } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { startedLabel } from "../../activities/activityText";
import { sportName } from "../../activities/calendarText";
import { t } from "../../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { distanceLabel } from "../../units/format";

/** The sport, the distance and, only for its owner, when it started. */
export function fittingLabel(activity: GroupRunFittingActivity): string {
  return [
    sportName(activity.activity),
    distanceLabel(activity.distance_m),
    startedLabel(activity.started_at),
  ].join(" · ");
}

type Props = {
  activity: GroupRunFittingActivity;
  groupName: string;
  busy: boolean;
  onYes: () => void;
  onNo: () => void;
};

/**
 * «Was this the outing?» (TASK-612 part B, ADR-0476), at the top of the
 * outing's page for who said «I'm going» or organised it and has an
 * activity that fits, not added and not refused: the activity (only its
 * owner sees it), who will see what, «Yes» and «No». Nothing is linked
 * before «Yes»; «No» does not offer it again.
 */
export function WasThisTheOuting({ activity, groupName, busy, onYes, onNo }: Props) {
  return (
    <View style={styles.card} testID="was-this-the-outing">
      <Text style={styles.title} accessibilityRole="header">
        {t("Was this the outing?")}
      </Text>
      <Text style={styles.activity}>{fittingLabel(activity)}</Text>
      <Text style={styles.who}>
        {t(
          "The members of {group} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace.",
          { group: groupName },
        )}
      </Text>
      <View style={styles.buttons}>
        <Tap
          style={styles.button}
          onPress={onNo}
          disabled={busy}
          accessibilityRole="button"
          testID="attended-no"
        >
          <Text style={styles.buttonText}>{t("No")}</Text>
        </Tap>
        <Tap
          style={[styles.button, styles.primary]}
          onPress={onYes}
          disabled={busy}
          accessibilityRole="button"
          testID="attended-yes"
        >
          <Text style={[styles.buttonText, styles.primaryText]}>{t("Yes")}</Text>
        </Tap>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  activity: {
    color: color.text,
    fontSize: fontSize.body,
  },
  who: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    paddingHorizontal: space.md,
  },
  primary: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.onAccent,
  },
});
