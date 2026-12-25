import { useState } from "react";
import { Text, TextInput, View } from "react-native";

import { readNumber } from "../body/bodyUnits";
import { lengthCmOf, lengthLabel, lengthUnit } from "../body/lengthUnits";
import {
  MEASURE_CM,
  type MeasureEntry,
  MEASURES,
  type Measure,
  measureCmOf,
} from "../body/measurements";
import { measureMonthSwitchedOn } from "../body/measureReminder";
import { removeMeasure, useMeasurements, writeMeasures } from "../body/useMeasurements";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { keyboardTone } from "../theme/keyboardTone";
import { Tap } from "../ui/Tap";
import type { Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import type { LocalDay } from "./localDay";
import { measureName } from "./measureText";
import { keepMonthBody, MonthBodyBoxes, useMonthBody } from "./MonthBodyBoxes";
import { weightStyles as styles } from "./weightParts";
import { shortDay } from "./weightText";

/** What a box holds: empty, a measurement in centimetres, or a mistake. */
type Typed = { cm: number | null; wrong: boolean };

/** A box of `measure` as typed in `units`. */
export function typedMeasure(measure: Measure, text: string, units: Units): Typed {
  if (text.trim() === "") {
    return { cm: null, wrong: false };
  }
  const value = readNumber(text);
  const cm = value === null ? null : measureCmOf(measure, lengthCmOf(value, units));
  return { cm, wrong: cm === null };
}

function rangeText(measure: Measure, units: Units): string {
  return t("Write a measurement between {min} and {max}.", {
    min: lengthLabel(MEASURE_CM[measure].min, units),
    max: lengthLabel(MEASURE_CM[measure].max, units),
  });
}

function Field({
  measure,
  text,
  onChange,
  wrong,
  autoFocus,
  onSubmit,
}: {
  measure: Measure;
  text: string;
  onChange: (text: string) => void;
  wrong: boolean;
  autoFocus: boolean;
  onSubmit: () => void;
}) {
  const units = useUnits();
  return (
    <View>
      <View style={[styles.field, styles.row]}>
        <Text style={styles.text}>{measureName(measure)}</Text>
        <View style={styles.field}>
          <TextInput
            style={[gymStyles.input, styles.input]}
            value={text}
            onChangeText={onChange}
            keyboardType="decimal-pad"
            maxLength={5}
            keyboardAppearance={keyboardTone}
            returnKeyType="done"
            onSubmitEditing={onSubmit}
            autoFocus={autoFocus}
            accessibilityLabel={measureName(measure)}
            testID={`measure-input-${measure}`}
          />
          <Text style={styles.muted}>{lengthUnit(units)}</Text>
        </View>
      </View>
      {wrong && (
        <Text style={styles.problem} testID={`measure-wrong-${measure}`}>
          {rangeText(measure, units)}
        </Text>
      )}
    </View>
  );
}

/**
 * «Add measurements» (TASK-624 part B, the user's choice 3): the five boxes
 * at once for today, each left empty is not written. Save waits until at
 * least one is written and none is a mistake. With the measurements once a
 * month on (TASK-674 part B), «Weight» and «Height» come first
 * (MonthBodyBoxes.tsx): the day's weigh-in and the body's height.
 */
export function AddMeasurementsForm({
  today,
  onDone,
}: {
  today: LocalDay;
  onDone: () => void;
}) {
  const units = useUnits();
  const [texts, setTexts] = useState<Partial<Record<Measure, string>>>({});
  const monthly = measureMonthSwitchedOn();
  const body = useMonthBody(today);
  const bodyChanged = monthly && (body.kg !== null || body.heightCm !== null);
  const bodyWrong = monthly && body.wrong;
  const typed = MEASURES.map((measure) => ({
    measure,
    ...typedMeasure(measure, texts[measure] ?? "", units),
  }));
  const values: Partial<Record<Measure, number>> = {};
  for (const { measure, cm } of typed) {
    if (cm !== null) {
      values[measure] = cm;
    }
  }
  const anyMeasure = typed.some(({ cm }) => cm !== null);
  const ready =
    (anyMeasure || bodyChanged) && !typed.some(({ wrong }) => wrong) && !bodyWrong;

  function save() {
    if (ready) {
      if (anyMeasure) {
        writeMeasures(today, values);
      }
      if (monthly) {
        keepMonthBody(today, body);
      }
      onDone();
    }
  }

  return (
    <View style={styles.body} testID="measurements-form">
      <Text style={styles.title} accessibilityRole="header">
        {t("Add measurements")}
      </Text>
      <Text style={styles.muted}>{t("Write only the ones you want.")}</Text>
      {monthly && <MonthBodyBoxes boxes={body} units={units} onSubmit={save} />}
      {typed.map(({ measure, wrong }, index) => (
        <Field
          key={measure}
          measure={measure}
          text={texts[measure] ?? ""}
          onChange={(text) => setTexts({ ...texts, [measure]: text })}
          wrong={wrong}
          autoFocus={index === 0 && !monthly}
          onSubmit={save}
        />
      ))}
      <Tap
        style={[gymStyles.button, styles.wide, !ready && gymStyles.disabled]}
        onPress={save}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready }}
        testID="measurements-form-save"
      >
        <Text style={gymStyles.buttonText}>{t("Save")}</Text>
      </Tap>
    </View>
  );
}

/** One measurement of one day, to change or to take away. */
export function MeasureEntryForm({
  measure,
  entry,
  today,
  onDone,
}: {
  measure: Measure;
  entry: MeasureEntry;
  today: LocalDay;
  onDone: () => void;
}) {
  const units = useUnits();
  const [text, setText] = useState("");
  const [asking, setAsking] = useState(false);
  const { cm, wrong } = typedMeasure(measure, text, units);

  function save() {
    if (cm !== null) {
      writeMeasures(entry.day, { [measure]: cm });
      onDone();
    }
  }

  return (
    <View style={styles.body} testID="measure-entry-form">
      <Text style={styles.title} accessibilityRole="header">
        {t("Edit")}
      </Text>
      <Text style={styles.muted}>
        {`${shortDay(entry.day, today)} · ${lengthLabel(entry.cm, units)}`}
      </Text>
      <Field
        measure={measure}
        text={text}
        onChange={setText}
        wrong={wrong}
        autoFocus
        onSubmit={save}
      />
      <Tap
        style={[gymStyles.button, styles.wide, cm === null && gymStyles.disabled]}
        onPress={save}
        disabled={cm === null}
        accessibilityRole="button"
        accessibilityState={{ disabled: cm === null }}
        testID="measure-entry-save"
      >
        <Text style={gymStyles.buttonText}>{t("Save")}</Text>
      </Tap>
      {!asking ? (
        <Tap
          style={styles.back}
          onPress={() => setAsking(true)}
          accessibilityRole="button"
          testID="measure-entry-delete"
        >
          <Text style={[styles.text, gymStyles.danger]}>{t("Delete")}</Text>
        </Tap>
      ) : (
        <View style={styles.card} testID="measure-entry-confirm">
          <Text style={styles.text}>{t("Delete this measurement?")}</Text>
          <View style={gymStyles.row}>
            <Tap
              style={gymStyles.button}
              onPress={() => setAsking(false)}
              accessibilityRole="button"
            >
              <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
            </Tap>
            <Tap
              style={gymStyles.button}
              onPress={() => {
                removeMeasure(measure, entry.day);
                onDone();
              }}
              accessibilityRole="button"
              testID="measure-entry-delete-yes"
            >
              <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                {t("Delete")}
              </Text>
            </Tap>
          </View>
        </View>
      )}
    </View>
  );
}

/** The entry of `measure` on `day`, to change; back to the page when it is
 * gone (taken away). */
export function MeasureEntryView({
  measure,
  day,
  today,
  onDone,
}: {
  measure: Measure;
  day: LocalDay;
  today: LocalDay;
  onDone: () => void;
}) {
  const measurements = useMeasurements();
  const entry = measurements[measure].find((item) => item.day === day) ?? null;
  return entry === null ? null : (
    <MeasureEntryForm measure={measure} entry={entry} today={today} onDone={onDone} />
  );
}
