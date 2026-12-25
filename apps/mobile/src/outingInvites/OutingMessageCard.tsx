import type { MessageOutingCard } from "@shaperoute/shared-types";
import { StyleSheet, Text, View } from "react-native";

import { sportName } from "../activities/calendarText";
import { whenLabel } from "../groupRuns/GroupRunsRow";
import { t } from "../i18n";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";

/** «Sunday walk by the lake, Hiking, Sun, Dec 21 · 09:30, You're going»;
 * cancelled, gone or not to be seen: «This outing is no longer available.» */
export function outingCardLabel(card: MessageOutingCard | null): string {
  if (card === null) {
    return t("This outing is no longer available.");
  }
  return [
    card.title,
    sportName(card.activity),
    whenLabel(card.starts_at),
    ...(card.i_am_going ? [t("You're going")] : []),
  ].join(", ");
}

/**
 * An outing proposed with «Invite», in a message (TASK-592 part E4b): its
 * title, its sport and when; the bubble's tap opens its page. Never where it
 * meets: the page says it.
 */
export function OutingMessageCard({ card }: { card: MessageOutingCard | null }) {
  if (card === null) {
    return (
      <View style={styles.card} testID="message-outing">
        <Text style={styles.gone}>{outingCardLabel(null)}</Text>
      </View>
    );
  }
  return (
    <View style={styles.card} testID="message-outing">
      <Text style={styles.title}>{`📍 ${card.title}`}</Text>
      <Text style={styles.line}>{sportName(card.activity)}</Text>
      <Text style={styles.line}>{whenLabel(card.starts_at)}</Text>
      {card.i_am_going && <Text style={styles.line}>{t("You're going")}</Text>}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.xs,
    paddingVertical: space.xs,
    borderRadius: radius.md,
  },
  title: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  line: {
    color: color.text,
    fontSize: fontSize.small,
  },
  gone: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
});
