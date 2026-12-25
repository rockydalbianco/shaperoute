import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { appBody, saveBody } from "../body/bodyProfile";
import {
  type Read,
  readHeightCm,
  readHeightFeetInches,
  readWeight,
} from "../body/bodyFields";
import { feetInchesOf, weightIn, weightUnit } from "../body/bodyUnits";
import { useBody } from "../body/useBody";
import { useWeighIns, writeWeighIn } from "../body/useWeighIns";
import { gymStyles } from "../gym/gymStyles";
import { decimal, t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import type { LocalDay } from "./localDay";
import { weightStyles as styles } from "./weightParts";

/**
 * «Weight» and «Height» at the top of «Add measurements» (TASK-674 part B,
 * the user's choice 2 of 2026-12-23, «Sì, così»): one source each, no
 * second copy. The weight written here is the day's weigh-in of the weight
 * page (`writeWeighIn`, one a day: written again, it replaces the day's),
 * so the chart and the goal see it, and the body's weight follows as from
 * the diary. The height is the body's only one, in «Settings»: shown, and
 * changed there too; no history month by month. Each box is optional: left
 * as it was, or emptied, nothing changes.
 */

/** A number as a box shows it: «79», «79,6» in the app's language. */
function boxNumber(value: number): string {
  const tenth = Math.round(value * 10) / 10;
  return Number.isInteger(tenth) ? String(tenth) : decimal(tenth, 1);
}

export type MonthBody = {
  /** The weight in kilograms to keep; null when left or emptied. */
  kg: number | null;
  /** The height in centimetres to keep; null when left or emptied. */
  heightCm: number | null;
  /** A box holds a mistake. */
  wrong: boolean;
  weightRead: Read;
  heightRead: Read;
  weightText: string;
  setWeightText: (text: string) => void;
  cmText: string;
  setCmText: (text: string) => void;
  feetText: string;
  setFeetText: (text: string) => void;
  inchesText: string;
  setInchesText: (text: string) => void;
};

/** What a typed box changes: its value when it reads and differs from what
 * the box showed at first; nothing when it is as it was or empty. */
function changedValue(read: Read, typed: string, first: string): number | null {
  return read.kind === "value" && typed.trim() !== first.trim() ? read.value : null;
}

/** The two boxes' state for `today`, filled with the day's weigh-in and the
 * body's height, in `units`. */
export function useMonthBody(today: LocalDay): MonthBody {
  const units = useUnits();
  const weighIns = useWeighIns();
  const body = useBody();
  const [first] = useState(() => {
    const day = weighIns.entries.find((entry) => entry.day === today);
    const height = body.heightCm;
    const feetInches = height === null ? null : feetInchesOf(height);
    return {
      weight: day === undefined ? "" : boxNumber(weightIn(day.kg, units)),
      cm: height === null ? "" : String(Math.round(height)),
      feet: feetInches === null ? "" : String(feetInches.feet),
      inches: feetInches === null ? "" : String(feetInches.inches),
    };
  });
  const [weightText, setWeightText] = useState(first.weight);
  const [cmText, setCmText] = useState(first.cm);
  const [feetText, setFeetText] = useState(first.feet);
  const [inchesText, setInchesText] = useState(first.inches);

  const weightRead = readWeight(weightText, units);
  const imperial = units === "mi";
  const heightRead = imperial
    ? readHeightFeetInches(feetText, inchesText)
    : readHeightCm(cmText);
  const heightCm = imperial
    ? changedValue(
        heightRead,
        `${feetText} ${inchesText}`,
        `${first.feet} ${first.inches}`,
      )
    : changedValue(heightRead, cmText, first.cm);

  return {
    kg: changedValue(weightRead, weightText, first.weight),
    heightCm,
    wrong: weightRead.kind === "wrong" || heightRead.kind === "wrong",
    weightRead,
    heightRead,
    weightText,
    setWeightText,
    cmText,
    setCmText,
    feetText,
    setFeetText,
    inchesText,
    setInchesText,
  };
}

/** Keeps what the two boxes changed: the day's weigh-in, the body's height. */
export function keepMonthBody(today: LocalDay, boxes: MonthBody): void {
  if (boxes.kg !== null) {
    writeWeighIn(today, boxes.kg);
  }
  if (boxes.heightCm !== null) {
    saveBody({ ...appBody(), heightCm: boxes.heightCm });
  }
}

function Box({
  value,
  onChange,
  unit,
  label,
  autoFocus = false,
  onSubmit,
  testID,
}: {
  value: string;
  onChange: (text: string) => void;
  unit: string;
  label: string;
  autoFocus?: boolean;
  onSubmit: () => void;
  testID: string;
}) {
  return (
    <View style={styles.field}>
      <TextInput
        style={[gymStyles.input, styles.input]}
        value={value}
        onChangeText={onChange}
        keyboardType="decimal-pad"
        maxLength={6}
        keyboardAppearance={keyboardTone}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        autoFocus={autoFocus}
        accessibilityLabel={label}
        testID={testID}
      />
      <Text style={styles.muted}>{unit}</Text>
    </View>
  );
}

/** The two boxes, the weight first, each with what it changes beneath. */
export function MonthBodyBoxes({
  boxes,
  units,
  onSubmit,
}: {
  boxes: MonthBody;
  units: Units;
  onSubmit: () => void;
}) {
  return (
    <View>
      <View style={[styles.field, styles.row]}>
        <Text style={styles.text}>{t("Weight")}</Text>
        <Box
          value={boxes.weightText}
          onChange={boxes.setWeightText}
          unit={weightUnit(units)}
          label={t("Weight")}
          autoFocus
          onSubmit={onSubmit}
          testID="month-weight"
        />
      </View>
      <Text style={styles.muted}>{t("Saved as today's weigh-in.")}</Text>
      {boxes.weightRead.kind === "wrong" && (
        <Text style={styles.problem} testID="month-weight-wrong">
          {boxes.weightRead.problem}
        </Text>
      )}
      <View style={[styles.field, styles.row]}>
        <Text style={styles.text}>{t("Height")}</Text>
        {units === "mi" ? (
          <View style={styles.field}>
            <Box
              value={boxes.feetText}
              onChange={boxes.setFeetText}
              unit="ft"
              label={`${t("Height")}, ft`}
              onSubmit={onSubmit}
              testID="month-height-feet"
            />
            <Box
              value={boxes.inchesText}
              onChange={boxes.setInchesText}
              unit="in"
              label={`${t("Height")}, in`}
              onSubmit={onSubmit}
              testID="month-height-inches"
            />
          </View>
        ) : (
          <Box
            value={boxes.cmText}
            onChange={boxes.setCmText}
            unit="cm"
            label={t("Height")}
            onSubmit={onSubmit}
            testID="month-height-cm"
          />
        )}
      </View>
      <Text style={styles.muted}>{t("Your height in Settings changes too.")}</Text>
      {boxes.heightRead.kind === "wrong" && (
        <Text style={styles.problem} testID="month-height-wrong">
          {boxes.heightRead.problem}
        </Text>
      )}
    </View>
  );
}
