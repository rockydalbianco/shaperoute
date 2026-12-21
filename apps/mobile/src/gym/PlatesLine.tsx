import { useState } from "react";
import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { readNumber } from "../body/bodyUnits";
import { decimal, t } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import type { Units } from "../units/units";
import { platesOn, rememberSetup, type UnitSetup, useBarSetup } from "./barSetup";
import { BARS, type Load, loadOf, PLATES, plateUnit } from "./plates";

/** A plate or a bar as written: «20», «2.5», «1.25», with the language's comma. */
export function plateText(value: number): string {
  if (Number.isInteger(value)) {
    return String(value);
  }
  return decimal(value, Number.isInteger(value * 10) ? 1 : 2);
}

/** What the line says for `load` (texts approved on 2026-12-18). */
export function loadText(load: Load): string {
  const about = load.exact ? "" : "≈ ";
  if (load.kind === "bar") {
    return `${about}${t("Just the bar")}`;
  }
  return `${about}${t("Per side: {plates}", {
    plates: load.plates.map(plateText).join(" + "),
  })}`;
}

/**
 * The line under the weight of a barbell exercise (TASK-623 part A):
 * «Per side: 20 + 10 + 2.5», on the bar and the plates of the user's gym;
 * touching it opens «Bar and plates». Nothing when there is nothing to
 * load: no weight yet, or under the bar.
 */
export function PlatesLine({ text, units }: { text: string; units: Units }) {
  const setup = useBarSetup();
  const [open, setOpen] = useState(false);
  const unit = plateUnit(units);
  const mine = setup[unit];
  const total = readNumber(text);
  const load = total === null ? null : loadOf(total, mine.bar, platesOn(mine, unit));
  if (load === null) {
    return null;
  }
  const line = loadText(load);
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.line, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={line}
        accessibilityHint={t("Change bar and plates")}
        testID="set-plates"
      >
        <Text style={styles.lineText}>{line}</Text>
      </Pressable>
      <BarSheet
        visible={open}
        unit={unit}
        setup={mine}
        onChange={(next) => rememberSetup(unit, next)}
        onClose={() => setOpen(false)}
      />
    </>
  );
}

/**
 * «Bar and plates»: the bar (20 / 15 / 10 kg, 45 / 35 / 25 lb) and the
 * plates the gym has, each on or off; kept at once, for every exercise.
 */
export function BarSheet({
  visible,
  unit,
  setup,
  onChange,
  onClose,
}: {
  visible: boolean;
  unit: "kg" | "lb";
  setup: UnitSetup;
  onChange: (setup: UnitSetup) => void;
  onClose: () => void;
}) {
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  const flip = (plate: number) =>
    onChange({
      ...setup,
      off: setup.off.includes(plate)
        ? setup.off.filter((p) => p !== plate)
        : [...setup.off, plate],
    });
  return (
    <SheetModal visible={visible} onRequestClose={onClose} dim testID="bar-sheet">
      <View style={styles.backdrop}>
        <Pressable
          style={styles.outside}
          onPress={onClose}
          accessibilityRole="button"
          accessibilityLabel={t("Close")}
          testID="bar-sheet-outside"
        />
        <View
          style={[
            styles.sheet,
            glassSheet,
            { paddingBottom: insets.bottom + space.lg },
          ]}
        >
          {glassBack}
          <View style={styles.handle} />
          <ScrollView contentContainerStyle={styles.content}>
            <Text style={styles.title} accessibilityRole="header">
              {t("Bar and plates")}
            </Text>
            <Text style={styles.name}>{t("Bar")}</Text>
            <View style={styles.chips} accessibilityRole="radiogroup">
              {BARS[unit].map((bar) => (
                <Chip
                  key={bar}
                  label={`${plateText(bar)} ${unit}`}
                  on={setup.bar === bar}
                  role="radio"
                  onPress={() => onChange({ ...setup, bar })}
                  testID={`bar-${bar}`}
                />
              ))}
            </View>
            <Text style={styles.name}>{t("Plates you have")}</Text>
            <View style={styles.chips}>
              {PLATES[unit].map((plate) => (
                <Chip
                  key={plate}
                  label={`${plateText(plate)} ${unit}`}
                  on={!setup.off.includes(plate)}
                  role="checkbox"
                  onPress={() => flip(plate)}
                  testID={`plate-${plate}`}
                />
              ))}
            </View>
            <Pressable
              style={({ pressed }) => [styles.close, pressed && styles.pressed]}
              onPress={onClose}
              accessibilityRole="button"
              testID="bar-sheet-close"
            >
              <Text style={styles.closeText}>{t("Close")}</Text>
            </Pressable>
          </ScrollView>
        </View>
      </View>
    </SheetModal>
  );
}

/** A choice in the sheet: yellow when on. */
function Chip({
  label,
  on,
  role,
  onPress,
  testID,
}: {
  label: string;
  on: boolean;
  role: "radio" | "checkbox";
  onPress: () => void;
  testID: string;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        styles.chip,
        on && styles.chipOn,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole={role}
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
      testID={testID}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  lineText: {
    ...font.small,
    color: color.textMuted,
  },
  pressed: {
    opacity: 0.6,
  },
  backdrop: {
    flex: 1,
    justifyContent: "flex-end",
  },
  outside: {
    flex: 1,
  },
  sheet: {
    maxHeight: "80%",
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  handle: {
    alignSelf: "center",
    width: 40,
    height: 5,
    borderRadius: 3,
    backgroundColor: color.border,
  },
  content: {
    gap: space.md,
    paddingTop: space.md,
  },
  title: {
    ...font.title,
    color: color.text,
  },
  name: {
    ...font.small,
    color: color.textMuted,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  chipOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  chipText: {
    ...font.body,
    color: color.text,
  },
  chipTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.semibold,
  },
  close: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  closeText: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
