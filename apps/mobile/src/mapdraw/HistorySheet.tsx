import { useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { useGlassSheet } from "../ui/SheetGlass";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";
import type { HistoryRow, HistoryState, StepTool } from "./history";

const HISTORY_ICON = require("../../assets/ui/icons/history.png");
const ICON_SIZE = 20;
/** The list takes at most this share of the screen; it scrolls past it. */
const LIST_SHARE = 0.45;

// Translated where shown, with t(): the tools as the switch names them.
const NAMES: Record<StepTool, string> = {
  draw: tLater("Draw"),
  line: tLater("Line"),
  erase: tLater("Erase"),
  move: tLater("Move"),
  turn: tLater("Turn@@history"),
  start: tLater("Start point@@history"),
  shape: tLater("Shape"),
  picture: tLater("Picture@@history"),
  photo: tLater("Photo"),
  delete: tLater("Delete piece"),
  clear: tLater("Clear all"),
  edit: tLater("Edit the drawing"),
};
const BEGINNING = tLater("Beginning@@history");

/** A row's name: the tool of its step, or the beginning. */
export function rowName(row: HistoryRow): string {
  return t(row.tool === null ? BEGINNING : NAMES[row.tool]);
}

/**
 * «History» of «Draw on the map» (TASK-347 part E5): a round pill by
 * «Undo» and «Redo», faint with no step yet, opens a sheet of the steps,
 * the newest on top, each with its tool and number — the one the map is at
 * marked, those «Redo» would put again faint. A tap on another goes back
 * (or forward) to it and closes the sheet; «Redo» goes forward again.
 */
export function HistoryButton({ history }: { history: HistoryState }) {
  const [open, setOpen] = useState(false);
  const enabled = history.rows.length > 1;
  const close = () => setOpen(false);
  return (
    <>
      <Tap
        style={[styles.pill, !enabled && styles.off]}
        onPress={() => setOpen(true)}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityLabel={t("History@@draw")}
        accessibilityState={{ disabled: !enabled }}
        testID="map-history"
      >
        <Image source={HISTORY_ICON} style={styles.icon} />
      </Tap>
      <SheetModal visible={open} onRequestClose={close} dim>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
        />
        <HistorySheet
          rows={history.rows}
          onGoTo={(at) => {
            close();
            history.goTo(at);
          }}
          onClose={close}
        />
      </SheetModal>
    </>
  );
}

/** The sheet itself: the title, what a tap does, the steps and «Close». */
export function HistorySheet({
  rows,
  onGoTo,
  onClose,
}: {
  rows: HistoryRow[];
  onGoTo: (at: number) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const { height } = useWindowDimensions();
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.sm }]}
      testID="map-history-sheet"
    >
      {glassBack}
      <Text style={styles.title} accessibilityRole="header">
        {t("History@@draw")}
      </Text>
      <Text style={styles.note}>
        {t("Tap a step to go back to it. Redo takes you forward again.")}
      </Text>
      <ScrollView style={{ maxHeight: height * LIST_SHARE }}>
        {[...rows].reverse().map((row) => (
          <Row key={row.at} row={row} onPress={() => onGoTo(row.at)} />
        ))}
      </ScrollView>
      <Tap
        style={styles.close}
        onPress={onClose}
        accessibilityRole="button"
        testID="map-history-close"
      >
        <Text style={styles.closeText}>{t("Close")}</Text>
      </Tap>
    </View>
  );
}

/** A step: its number and its tool; the one the map is at marked and not
 * to tap, those to redo faint. */
function Row({ row, onPress }: { row: HistoryRow; onPress: () => void }) {
  const name = rowName(row);
  return (
    <Tap
      style={[styles.row, row.here && styles.here]}
      onPress={onPress}
      disabled={row.here}
      accessibilityRole="button"
      accessibilityLabel={row.at === 0 ? name : `${row.at}. ${name}`}
      accessibilityState={{ selected: row.here }}
      testID={`map-history-row-${row.at}`}
    >
      <Text style={[styles.number, !row.done && styles.faint]}>
        {row.at === 0 ? "" : row.at}
      </Text>
      <Text
        style={[styles.name, row.here && styles.nameHere, !row.done && styles.faint]}
        numberOfLines={1}
      >
        {name}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  // As «Undo» and «Redo» (DrawOnMap.tsx), round.
  pill: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  icon: {
    width: ICON_SIZE,
    height: ICON_SIZE,
    tintColor: color.text,
  },
  off: {
    opacity: 0.4,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.sm,
    padding: space.lg,
  },
  title: {
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  row: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
  },
  here: {
    backgroundColor: color.surfaceRaised,
  },
  number: {
    minWidth: space.xl,
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    textAlign: "right",
  },
  name: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  nameHere: {
    fontWeight: fontWeight.bold,
  },
  faint: {
    opacity: 0.4,
  },
  close: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  closeText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
});
