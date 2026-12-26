import { ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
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
import { Tap } from "../ui/Tap";
import { OWN_TOOLS, saveTool, useOwnedTools } from "./equipment";
import { TOOLS } from "./exercises";
import { startPilatesSession } from "./PilatesSessionHost";
import { sessionsWith } from "./sessions";
import { detailLine } from "./sessionText";
import { SCREEN, sessionName, TOOL_NAMES } from "./texts";

/**
 * «Sessions», the page of the Pilates mode between «Today» and «Explore»
 * (TASK-676 part D2, ADR-0492): the tools one has, ticked here and kept on
 * the phone, and the sessions that can be done with them, those on the mat
 * always. A touch opens the session, which starts only at «Start when
 * ready». No figure here: ten of them would be ten drawings to keep up.
 */
export function PilatesSessions() {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const owned = useOwnedTools();
  const sessions = sessionsWith(owned);
  return (
    <View style={[styles.page, underHeader]} testID="pilates-sessions">
      <ScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t(SCREEN.title)}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Sessions")}
          </Text>
        </View>

        <View style={styles.group}>
          <Text style={styles.heading} accessibilityRole="header">
            {t("What do you have?")}
          </Text>
          <View style={styles.tools}>
            {OWN_TOOLS.map((tool) => {
              const has = owned.includes(tool);
              return (
                <Tap
                  key={tool}
                  style={[styles.tool, has && styles.toolOn]}
                  onPress={() => saveTool(tool, !has)}
                  accessibilityRole="checkbox"
                  accessibilityLabel={t(TOOL_NAMES[tool])}
                  accessibilityState={{ checked: has }}
                  testID={`pilates-tool-${tool}`}
                >
                  <Text style={[styles.toolText, has && styles.toolTextOn]}>
                    {`${has ? "✓ " : ""}${t(TOOL_NAMES[tool])}`}
                  </Text>
                </Tap>
              );
            })}
          </View>
        </View>

        {TOOLS.map((tool) => {
          const some = sessions.filter((session) => session.tool === tool);
          return some.length === 0 ? null : (
            <View key={tool} style={styles.group} testID={`pilates-group-${tool}`}>
              <Text style={styles.heading} accessibilityRole="header">
                {t(TOOL_NAMES[tool])}
              </Text>
              {some.map((session) => (
                <Tap
                  key={session.key}
                  style={styles.card}
                  onPress={() => startPilatesSession(session)}
                  accessibilityRole="button"
                  accessibilityLabel={`${sessionName(session.key)}, ${detailLine(session)}`}
                  testID={`pilates-session-${session.key}`}
                >
                  <Text style={styles.name}>{sessionName(session.key)}</Text>
                  <Text style={styles.muted}>{detailLine(session)}</Text>
                </Tap>
              ))}
            </View>
          );
        })}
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
    gap: space.xl,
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
  group: {
    gap: space.sm,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
    paddingHorizontal: space.xs,
  },
  tools: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  tool: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  toolOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  toolText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  toolTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
  },
  card: {
    minHeight: MIN_TAP_SIZE,
    gap: space.xs,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  name: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.bold,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
