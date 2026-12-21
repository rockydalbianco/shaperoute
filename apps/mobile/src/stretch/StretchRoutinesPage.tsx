import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { useHeaderScroll, useUnderHeader } from "../tabs/headerScroll";
import { useTabBarRoom } from "../tabs/tabBarRoom";
import { color, font, fontSize, space, tracking } from "../theme/tokens";
import { TourScrollView } from "../tour/TourScrollView";
import { StretchHome } from "./StretchHome";

/**
 * «Routines», the page of the Stretching mode between «Today» and
 * «Explore» (TASK-526 part B, ADR-0421; the user's choices of 2026-11-29
 * and 2026-12-05): the second half of the stretching home — the shortcuts
 * to the groups, every category by group (body, moments, sports,
 * intimacy, more), then the four courses that are stretching too. The
 * page scrolls in a `TourScrollView`, so a shortcut brings its group to
 * the top as it does in «Draw», and a second touch on the tab goes back
 * to the top.
 */
export function StretchRoutinesPage() {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  return (
    <View style={[styles.page, underHeader]} testID="stretch-routines-page">
      <TourScrollView
        {...headerScroll}
        contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      >
        <View style={styles.names}>
          <Text style={styles.sport}>{t("Stretching")}</Text>
          <Text style={styles.title} accessibilityRole="header">
            {t("Routines")}
          </Text>
        </View>
        <StretchHome part="routines" />
      </TourScrollView>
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
});
