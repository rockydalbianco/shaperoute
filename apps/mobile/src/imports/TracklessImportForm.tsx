import { type ReactNode, useState } from "react";
import { Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { SwitchRow } from "../contest/EnterSwitch";
import type { HeartSummary } from "../health/heartSamples";
import { t } from "../i18n";
import { POOL_LENGTHS_M } from "../pool/poolChoice";
import { metresLabel } from "../pool/PoolDraw";
import { parsePoolLength } from "../pool/poolSwim";
import { profileOf } from "../sports";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import {
  pickSport,
  sportsFor,
  type TracklessPick,
  tracklessRequest,
  type TracklessRequest,
  type TracklessSport,
} from "./healthTrackless";
import { TracklessFacts } from "./TracklessFacts";

type Props = {
  pick: TracklessPick;
  /** The app or the watch that wrote it; null for none. */
  sourceName: string | null;
  /** Its active energy in kilocalories; null for none. */
  kcal: number | null;
  /** The pool Health has for a swim; null for none: the form asks. */
  healthPoolLengthM: number | null;
  /** The heart rate read from Health; null for none. */
  heart: HeartSummary | null;
  nowMs: number;
  /** While the workout is being sent. */
  busy?: boolean;
  /** The last sending failed. */
  failed?: boolean;
  onAdd: (request: TracklessRequest) => void;
  /** Told the sport each time it is chosen (part A2): the post says it. */
  onSport?: (sport: TracklessSport) => void;
  /** What stands between the choices and «Add»: the form of the post. */
  children?: ReactNode;
};

/**
 * The form of a workout of Apple Health with no route (TASK-672 part A, the
 * user's choices 2 and 7): the tile of its facts in place of a map, the
 * sport (the only thing of it that can be changed), the length of the pool
 * for a swim Health has no pool of, and «Show heart rate» when Health has
 * one. Its times are Health's.
 *
 * It sends nothing: `onAdd` is given what to send.
 */
export function TracklessImportForm({
  pick,
  sourceName,
  kcal,
  healthPoolLengthM,
  heart,
  nowMs,
  busy = false,
  failed = false,
  onAdd,
  onSport,
  children,
}: Props) {
  const sports = sportsFor(pick, nowMs);
  const [sport, setSport] = useState<TracklessSport | null>(
    () => sports.find((one) => one === pickSport(pick)) ?? sports[0] ?? null,
  );
  const [pool, setPool] = useState<number | null>(null);
  const [other, setOther] = useState(false);
  const [text, setText] = useState("");
  const [showHeart, setShowHeart] = useState(true);

  if (sport === null) {
    return null;
  }
  const asksPool = sport === "swimming" && healthPoolLengthM === null;
  const written = parsePoolLength(text);
  const poolLengthM = healthPoolLengthM ?? (other ? written : pool);
  const built = tracklessRequest(pick, { sport, poolLengthM, heart, showHeart });
  const ready = built.ok && !busy;

  return (
    <View style={styles.form} testID="trackless-form">
      <TracklessFacts
        workout={{
          sport,
          sourceName,
          startMs: pick.startMs,
          endMs: pick.endMs,
          metres: pick.metres,
          kcal,
        }}
      />
      {sports.length > 1 && (
        <View style={styles.block}>
          <Text style={styles.label}>{t("Sport")}</Text>
          <View style={styles.row} accessibilityRole="radiogroup">
            {sports.map((one) => {
              const on = one === sport;
              return (
                <Pressable
                  key={one}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => {
                    setSport(one);
                    onSport?.(one);
                  }}
                  disabled={busy}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: busy }}
                  testID={`trackless-sport-${one}`}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>
                    {t(profileOf(one).name)}
                  </Text>
                </Pressable>
              );
            })}
          </View>
        </View>
      )}
      {asksPool && (
        <View style={styles.block}>
          <Text style={styles.label}>{t("Pool length")}</Text>
          <View style={styles.row} accessibilityRole="radiogroup">
            {POOL_LENGTHS_M.map((metres) => {
              const on = !other && pool === metres;
              return (
                <Pressable
                  key={metres}
                  style={[styles.chip, on && styles.chipOn]}
                  onPress={() => {
                    setOther(false);
                    setPool(metres);
                  }}
                  disabled={busy}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on, disabled: busy }}
                  testID={`trackless-pool-${metres}`}
                >
                  <Text style={[styles.chipText, on && styles.chipTextOn]}>
                    {metresLabel(metres)}
                  </Text>
                </Pressable>
              );
            })}
            <Pressable
              style={[styles.chip, other && styles.chipOn]}
              onPress={() => setOther(true)}
              disabled={busy}
              accessibilityRole="radio"
              accessibilityState={{ checked: other, disabled: busy }}
              testID="trackless-pool-other"
            >
              <Text style={[styles.chipText, other && styles.chipTextOn]}>
                {t("Other")}
              </Text>
            </Pressable>
          </View>
          {other && (
            <TextInput
              style={[
                styles.input,
                text !== "" && (written === null || !built.ok) && styles.invalid,
              ]}
              value={text}
              onChangeText={setText}
              editable={!busy}
              placeholder={t("Length in meters")}
              placeholderTextColor={color.textMuted}
              accessibilityLabel={t("Length in meters")}
              keyboardType="decimal-pad"
              maxLength={6}
              testID="trackless-pool-metres"
            />
          )}
        </View>
      )}
      {heart !== null && (
        <SwitchRow
          label={t("Show heart rate")}
          on={showHeart}
          onChange={setShowHeart}
          disabled={busy}
        />
      )}
      {children}
      {failed && !busy && (
        <Text style={styles.problem} accessibilityRole="alert">
          {t("Something went wrong.")}
        </Text>
      )}
      <Pressable
        style={[styles.add, !ready && styles.addOff]}
        onPress={() => {
          if (built.ok) {
            onAdd(built.request);
          }
        }}
        disabled={!ready}
        accessibilityRole="button"
        accessibilityState={{ disabled: !ready, busy }}
        testID="trackless-add"
      >
        <Text style={styles.addText}>
          {busy ? t("Saving…") : failed ? t("Try again") : t("Add")}
        </Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  form: {
    gap: space.md,
  },
  block: {
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    flexGrow: 1,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  chipOn: {
    borderColor: color.text,
    backgroundColor: color.text,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  chipTextOn: {
    color: color.background,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    color: color.text,
    fontSize: fontSize.body,
  },
  invalid: {
    borderColor: color.error,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.small,
  },
  add: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.text,
  },
  addOff: {
    opacity: 0.4,
  },
  addText: {
    color: color.background,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
