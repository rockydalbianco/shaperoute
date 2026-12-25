import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { StretchWeek } from "../stretch/StretchWeek";
import { useOpenedDay } from "../stretch/useOpenedDay";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
  tracking,
} from "../theme/tokens";
import { PillButton } from "../ui/PillButton";
import { lastSessionLine } from "../yoga/useYogaWeek";
import { useOwnedTools } from "./equipment";
import { startPilatesSession } from "./PilatesSessionHost";
import { detailLine } from "./sessionText";
import { suggestedSession } from "./suggested";
import { SCREEN, sessionName } from "./texts";
import { usePilatesWeek } from "./usePilatesWeek";

type Props = {
  /** The moment the page is asked for; now, unless a test says. */
  now?: Date;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * «Today», the first page of the Pilates mode (TASK-676 part D2, ADR-0492),
 * as yoga's: this week from Monday, a session for today with «Start», and
 * the last one done. Signed out, the session alone: the rest comes from
 * one's own activities.
 */
export function PilatesToday({ now, fetchFn }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const opened = useOpenedDay(now);
  const week = usePilatesWeek(opened, fetchFn);
  const session = suggestedSession(opened, useOwnedTools());
  const name = sessionName(session.key) ?? "";
  const last = week?.lastSession ?? null;
  return (
    <View style={[styles.page, underHeader]} testID="pilates-today">
      <ScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t(SCREEN.title)}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Today")}
          </Text>
        </View>
        {week !== null && (
          <StretchWeek
            week={week}
            today={(opened.getDay() + 6) % 7}
            tint={color.accent}
          />
        )}

        <View style={styles.card} testID="pilates-suggested">
          <View
            style={styles.words}
            accessible
            accessibilityLabel={`${t("Suggested")}: ${name}, ${detailLine(session)}`}
          >
            <Text style={styles.over}>{t("Suggested")}</Text>
            <Text style={styles.name}>{name}</Text>
            <Text style={styles.muted}>{detailLine(session)}</Text>
          </View>
          <PillButton
            kind="primary"
            label={t("Start")}
            accessibilityLabel={`${t("Start")}, ${name}`}
            onPress={() => startPilatesSession(session)}
            testID="pilates-suggested-start"
          />
        </View>

        {last !== null && (
          <View style={styles.last} testID="pilates-last">
            <Text style={styles.lastTitle} accessibilityRole="header">
              {t("Last session")}
            </Text>
            <View style={styles.card}>
              <Text style={styles.name}>{lastSessionLine(last, opened)}</Text>
            </View>
          </View>
        )}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: color.background,
  },
  content: {
    gap: space.lg,
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  names: {
    gap: space.xs / 2,
  },
  sport: {
    color: color.textMuted,
    fontSize: fontSize.small,
    letterSpacing: tracking.label / 3,
    textTransform: "uppercase",
  },
  title: {
    ...font.title,
    color: color.text,
  },
  card: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  over: {
    color: color.textMuted,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.bold,
    letterSpacing: tracking.label / 2,
    textTransform: "uppercase",
  },
  name: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  last: {
    gap: space.sm,
  },
  lastTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    paddingHorizontal: space.xs,
  },
});
