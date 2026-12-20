import type { MatchFormat, MatchPosition, MatchSport } from "@shaperoute/shared-types";
import { useState } from "react";
import { Pressable, StyleSheet, Switch, Text, TextInput, View } from "react-native";

import { t, tLater } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { saveIndoor, useIndoorChoice } from "./indoorChoice";
import { namesOf, type NameSide } from "./matchNames";
import { type MatchSetup, positionsOf } from "./matchState";

/**
 * Before the whistle (TASK-552 part B3, part 0 choice 6), over the
 * recording just started: the format of a football match, the two teams
 * (the names used before come back as choices) and the position. Each may
 * stay empty: «Done» with nothing chosen goes on to the match.
 *
 * «Indoors» (part B6b, the user's choice «SI INTERRUTTORE»), remembered for
 * the next match of the sport: on, the match goes on without the GPS, its
 * distance estimated from the steps Health counted.
 */

export const INDOORS = tLater("Indoors");
export const INDOORS_NOTE = tLater(
  "Indoors the GPS cannot reach you: distance is estimated from your steps and there is no pitch map.",
);

export const FORMAT_LABELS: Record<MatchFormat, string> = {
  eleven: tLater("11-a-side"),
  seven: tLater("7-a-side"),
};

/** «Position» alone is a place on the map («Posizione»): this is a
 * player's. */
export const POSITION_TITLE = tLater("Position@@match");

export const POSITION_LABELS: Record<MatchPosition, string> = {
  goalkeeper: tLater("Goalkeeper"),
  defender: tLater("Defender"),
  midfielder: tLater("Midfielder"),
  forward: tLater("Forward"),
  winger: tLater("Winger"),
  pivot: tLater("Pivot"),
  universal: tLater("Universal"),
};

type Props = {
  sport: MatchSport;
  /** `indoors`: «Indoors» was on at «Done». */
  onDone: (setup: MatchSetup, indoors: boolean) => void;
};

export function MatchStart({ sport, onDone }: Props) {
  const indoors = useIndoorChoice(sport);
  const [format, setFormat] = useState<MatchFormat | null>(null);
  const [team, setTeam] = useState("");
  const [opponent, setOpponent] = useState("");
  const [position, setPosition] = useState<MatchPosition | null>(null);
  return (
    <View style={styles.box} testID="match-start">
      {sport === "football" && (
        <View style={styles.chips}>
          {(["eleven", "seven"] as const).map((one) => (
            <Chip
              key={one}
              label={t(FORMAT_LABELS[one])}
              on={format === one}
              onPress={() => setFormat(format === one ? null : one)}
            />
          ))}
        </View>
      )}
      <NameField side="team" label={t("Your team")} value={team} onChange={setTeam} />
      <NameField
        side="opponent"
        label={t("Opponent")}
        value={opponent}
        onChange={setOpponent}
      />
      <Text style={styles.title}>{t(POSITION_TITLE)}</Text>
      <View style={styles.chips}>
        {positionsOf(sport).map((one) => (
          <Chip
            key={one}
            label={t(POSITION_LABELS[one])}
            on={position === one}
            onPress={() => setPosition(position === one ? null : one)}
          />
        ))}
      </View>
      <View style={styles.indoors}>
        <Text style={styles.title}>{t(INDOORS)}</Text>
        <Switch
          value={indoors}
          onValueChange={(on) => saveIndoor(sport, on)}
          accessibilityLabel={t(INDOORS)}
          testID="match-indoors"
        />
      </View>
      {indoors && <Text style={styles.note}>{t(INDOORS_NOTE)}</Text>}
      <Pressable
        style={styles.done}
        accessibilityRole="button"
        onPress={() => onDone({ format, team, opponent, position }, indoors)}
      >
        <Text style={styles.doneText}>{t("Done")}</Text>
      </Pressable>
    </View>
  );
}

export function NameField({
  side,
  label,
  value,
  onChange,
}: {
  side: NameSide;
  label: string;
  value: string;
  onChange: (name: string) => void;
}) {
  // Read once: the names of before, not those typed now.
  const [used] = useState(() => namesOf(side));
  return (
    <View style={styles.field}>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={onChange}
        placeholder={label}
        placeholderTextColor={color.textMuted}
        accessibilityLabel={label}
        maxLength={60}
        autoCorrect={false}
        returnKeyType="done"
      />
      {used.length > 0 && (
        <View style={styles.chips}>
          {used.map((name) => (
            <Chip
              key={name}
              label={name}
              on={value === name}
              onPress={() => onChange(name)}
            />
          ))}
        </View>
      )}
    </View>
  );
}

export function Chip({
  label,
  on,
  onPress,
}: {
  label: string;
  on: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={[styles.chip, on && styles.chipOn]}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityState={{ selected: on }}
    >
      <Text style={[styles.chipText, on && styles.chipTextOn]}>{label}</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  field: {
    gap: space.xs,
  },
  input: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
    color: color.text,
    fontSize: fontSize.input,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
  },
  indoors: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: MIN_TAP_SIZE,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surface,
  },
  chipOn: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  chipTextOn: {
    color: color.onAccent,
    fontWeight: fontWeight.semibold,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: color.accent,
  },
  doneText: {
    color: color.onAccent,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
