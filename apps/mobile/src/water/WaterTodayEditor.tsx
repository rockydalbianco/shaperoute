import type { ReactNode } from "react";
import { Pressable, StyleSheet, Switch, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { t } from "../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Hairline } from "../ui/Hairline";
import { useGlassSheet } from "../ui/SheetGlass";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";
import { tileColour, tileName, TileSign } from "./WaterLastOuting";
import { countsWaves, type WaterSport } from "./waterSport";
import {
  chooseTile,
  defaultWaterLayout,
  moveCard,
  showCard,
  tileChoices,
  type WaterCard,
  type WaterLayout,
} from "./waterTodayLayout";

/**
 * «Customize» of «Today» on the water (TASK-533 part C3; the user's «Sì,
 * così» of 2026-12-05, «personalizzabile come la sezione volo»): each card
 * shown or hidden and moved up or down, and the number of a tile of «Last
 * outing», chosen with a long press on it. Every change holds at once and
 * is kept on the phone (`waterTodayLayout.ts`).
 */

/** A card's name, as it heads the card. */
export function cardName(card: WaterCard, sport: WaterSport, year: number): string {
  switch (card) {
    case "wind":
      return t("Wind");
    case "season":
      return t("Season {years}", { years: String(year) });
    case "last":
      return t("Last outing");
    case "months":
      return t("Hours in the water by month");
    case "perOuting":
      return countsWaves(sport) ? t("Waves per outing") : t("Top speed per outing");
    case "bests":
      return t("Your best");
  }
}

/** The sheet above the phone's bottom edge, in the glass look, as the
 * other sheets of the app (messages/AttachButton). */
function Sheet({ children, testID }: { children: ReactNode; testID?: string }) {
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.lg }]}
      testID={testID}
    >
      {glassBack}
      {children}
    </View>
  );
}

function Backdrop({ onPress, testID }: { onPress: () => void; testID: string }) {
  return (
    <Pressable
      style={styles.backdrop}
      onPress={onPress}
      accessible={false}
      importantForAccessibility="no"
      testID={testID}
    />
  );
}

type EditorProps = {
  visible: boolean;
  layout: WaterLayout;
  year: number;
  onChange: (layout: WaterLayout) => void;
  onClose: () => void;
};

export function WaterTodayEditor({
  visible,
  layout,
  year,
  onChange,
  onClose,
}: EditorProps) {
  const last = layout.cards.length - 1;
  return (
    <SheetModal visible={visible} onRequestClose={onClose} dim>
      <Backdrop onPress={onClose} testID="water-editor-backdrop" />
      <Sheet testID="water-editor">
        <View style={styles.head}>
          <Text style={styles.title} accessibilityRole="header">
            {t("Customize")}
          </Text>
          <Tap
            style={styles.done}
            onPress={onClose}
            accessibilityRole="button"
            testID="water-editor-done"
          >
            <Text style={styles.doneText}>{t("Done")}</Text>
          </Tap>
        </View>
        <View style={styles.group}>
          {layout.cards.map((entry, i) => {
            const name = cardName(entry.card, layout.sport, year);
            return (
              <View key={entry.card}>
                {i > 0 && <Hairline />}
                <View style={styles.row}>
                  <Switch
                    value={entry.shown}
                    onValueChange={(shown) =>
                      onChange(showCard(layout, entry.card, shown))
                    }
                    accessibilityLabel={name}
                    testID={`water-editor-show-${entry.card}`}
                  />
                  <Text
                    style={[styles.rowLabel, !entry.shown && styles.hidden]}
                    numberOfLines={2}
                  >
                    {name}
                  </Text>
                  <Arrow
                    label={`${t("Move up")}: ${name}`}
                    sign="↑"
                    disabled={i === 0}
                    onPress={() => onChange(moveCard(layout, entry.card, -1))}
                    testID={`water-editor-up-${entry.card}`}
                  />
                  <Arrow
                    label={`${t("Move down")}: ${name}`}
                    sign="↓"
                    disabled={i === last}
                    onPress={() => onChange(moveCard(layout, entry.card, 1))}
                    testID={`water-editor-down-${entry.card}`}
                  />
                </View>
              </View>
            );
          })}
        </View>
        <Text style={styles.note}>
          {t("Long press a tile of «Last outing» to choose its number.")}
        </Text>
        <Tap
          style={styles.reset}
          onPress={() => onChange(defaultWaterLayout(layout.sport))}
          accessibilityRole="button"
          testID="water-editor-reset"
        >
          <Text style={styles.resetText}>{t("Restore defaults")}</Text>
        </Tap>
      </Sheet>
    </SheetModal>
  );
}

function Arrow({
  label,
  sign,
  disabled,
  onPress,
  testID,
}: {
  label: string;
  sign: string;
  disabled: boolean;
  onPress: () => void;
  testID: string;
}) {
  return (
    <Tap
      style={styles.arrow}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      {/* On the sign: the press's own opacity is laid over the control's. */}
      <Text style={[styles.arrowText, disabled && styles.arrowOff]}>{sign}</Text>
    </Tap>
  );
}

type ChooserProps = {
  /** The tile being changed; null with the sheet closed. */
  index: number | null;
  layout: WaterLayout;
  onChange: (layout: WaterLayout) => void;
  onClose: () => void;
};

/** The numbers a tile can show, the one it shows marked; one chosen, the
 * sheet closes. */
export function TileChooser({ index, layout, onChange, onClose }: ChooserProps) {
  const current = index === null ? null : layout.tiles[index];
  return (
    <SheetModal visible={index !== null} onRequestClose={onClose} dim>
      <Backdrop onPress={onClose} testID="water-tile-chooser-backdrop" />
      <Sheet testID="water-tile-chooser">
        <Text style={styles.title} accessibilityRole="header">
          {t("Choose another number")}
        </Text>
        <View style={styles.group}>
          {tileChoices(layout.sport).map((tile, i) => {
            const chosen = tile === current;
            return (
              <View key={tile}>
                {i > 0 && <Hairline />}
                <Tap
                  style={styles.row}
                  onPress={() => {
                    if (index !== null) {
                      onChange(chooseTile(layout, index, tile));
                    }
                    onClose();
                  }}
                  accessibilityRole="button"
                  accessibilityState={{ selected: chosen }}
                  testID={`water-tile-choice-${tile}`}
                >
                  <TileSign
                    tile={tile}
                    tint={tileColour(tile)}
                    size={fontSize.heading}
                  />
                  <Text style={[styles.rowLabel, chosen && styles.chosen]}>
                    {tileName(tile)}
                  </Text>
                  {chosen && (
                    <Text style={styles.check} importantForAccessibility="no">
                      ✓
                    </Text>
                  )}
                </Tap>
              </View>
            );
          })}
        </View>
      </Sheet>
    </SheetModal>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.md,
    padding: space.lg,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
  },
  doneText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  group: {
    paddingHorizontal: space.md,
    borderRadius: radius.group,
    backgroundColor: color.surfaceRaised,
  },
  row: {
    minHeight: MIN_TAP_SIZE + space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  rowLabel: {
    ...font.body,
    flex: 1,
    color: color.text,
  },
  hidden: {
    color: color.textMuted,
  },
  chosen: {
    fontWeight: fontWeight.semibold,
  },
  check: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  arrow: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  arrowOff: {
    opacity: 0.3,
  },
  arrowText: {
    color: color.text,
    fontSize: fontSize.heading,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  reset: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  resetText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
