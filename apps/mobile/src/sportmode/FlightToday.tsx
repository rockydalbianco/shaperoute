import { ScrollView, StyleSheet, Text } from "react-native";

import { FlightPage } from "../air/FlightPage";
import type { WatchAccuracy } from "../air/useGpsAccuracy";
import { t } from "../i18n";
import { SportIcon } from "../sportSigns/SportIcon";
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
} from "../theme/tokens";
import { Tap } from "../ui/Tap";

type Props = {
  /** «Record your flight»: the recording the app always had. */
  onRecord: () => void;
  /** For the tests: the API asked with this, and the GPS read with this. */
  fetchFn?: typeof fetch;
  watch?: WatchAccuracy;
};

/**
 * «Today», the first page of the paragliding mode (TASK-526 part C,
 * ADR-0421, the sketch the user approved on 2026-11-29): «Record your
 * flight», then the flight page that «Draw» shows under it (TASK-305 part
 * R5b) with «Last flight» and without the «Takeoffs» row, which is a tab
 * here: «Ready to fly», «Last flight», «Your flights», «Your best flights».
 * The button in the face of «Record your outing» of the «Outings» mode.
 */
export function FlightToday({ onRecord, fetchFn, watch }: Props) {
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  return (
    <ScrollView
      {...headerScroll}
      // A touch on a button with the keyboard up (the pre-flight check's
      // sheet, TASK-628) reaches the button instead of only closing the
      // keyboard; a touch elsewhere still closes it.
      keyboardShouldPersistTaps="handled"
      style={[styles.page, underHeader]}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      testID="flight-today"
    >
      <Text style={styles.title} accessibilityRole="header">
        {t("Today")}
      </Text>
      <Tap
        style={styles.record}
        onPress={onRecord}
        accessibilityRole="button"
        accessibilityLabel={t("Record your flight")}
        testID="flight-record"
      >
        <SportIcon
          activity="paragliding"
          size={fontSize.heading}
          tint={color.onAccent}
        />
        <Text style={styles.recordText}>{t("Record your flight")}</Text>
      </Tap>
      <FlightPage fetchFn={fetchFn} watch={watch} last takeoffs={false} />
    </ScrollView>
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
  title: {
    ...font.title,
    color: color.text,
  },
  // The only big control of the page, so in the brand's yellow, as «Record
  // your outing» of the «Outings» mode and «Record your day» of the ski
  // mode (ADR-0357).
  record: {
    minHeight: MIN_TAP_SIZE + space.xl,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  recordText: {
    color: color.onAccent,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
});
