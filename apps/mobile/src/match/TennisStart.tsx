import type { CourtFormat } from "@shaperoute/shared-types";
import { useState } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { CourtIndoorSwitch, useCourtIndoors } from "./CourtIndoorSwitch";
import { Chip, NameField } from "./MatchStart";
import { loadTennisChoices } from "./tennisChoices";
import {
  PADEL_SIDES,
  type PadelSide,
  TENNIS_FORMATS,
  type TennisSetup,
  type TennisSport,
} from "./tennisState";
import { FORMAT_TEXT, SIDE_TEXT } from "./tennisText";

/**
 * Before a match of tennis or padel (TASK-552 part H2b, part 0 choice 1
 * bis), over the recording just started, as basketball's sheet
 * (BasketStart): tennis «Singles» or «Doubles», padel the side, each
 * offered as chosen the last time (tennisChoices.ts), then the two names
 * (those used before come back, the same as football's). Each may stay
 * empty: «Done» with nothing chosen begins the first set. «Indoors»
 * (part D1b-A), remembered for each sport, plays it without the GPS over
 * the app, while the court matches are on (CourtIndoorSwitch).
 */
type Props = {
  sport: TennisSport;
  /** `indoors`: «Indoors» was on at «Done». */
  onDone: (setup: TennisSetup, indoors: boolean) => void;
};

export function TennisStart({ sport, onDone }: Props) {
  const [chosen] = useState(loadTennisChoices);
  const [format, setFormat] = useState<CourtFormat | null>(chosen.format);
  const [side, setSide] = useState<PadelSide | null>(chosen.side);
  const [team, setTeam] = useState("");
  const [opponent, setOpponent] = useState("");
  const indoors = useCourtIndoors(sport);
  return (
    <View style={styles.box} testID="tennis-start">
      <View style={styles.chips}>
        {sport === "tennis"
          ? TENNIS_FORMATS.map((one) => (
              <Chip
                key={one}
                label={t(FORMAT_TEXT[one])}
                on={format === one}
                onPress={() => setFormat(format === one ? null : one)}
              />
            ))
          : PADEL_SIDES.map((one) => (
              <Chip
                key={one}
                label={t(SIDE_TEXT[one])}
                on={side === one}
                onPress={() => setSide(side === one ? null : one)}
              />
            ))}
      </View>
      <NameField side="team" label={t("Your team")} value={team} onChange={setTeam} />
      <NameField
        side="opponent"
        label={t("Opponent")}
        value={opponent}
        onChange={setOpponent}
      />
      <CourtIndoorSwitch sport={sport} />
      <Pressable
        style={styles.done}
        accessibilityRole="button"
        onPress={() =>
          onDone(
            {
              format: sport === "tennis" ? format : null,
              side: sport === "padel" ? side : null,
              team,
              opponent,
            },
            indoors,
          )
        }
      >
        <Text style={styles.doneText}>{t("Done")}</Text>
      </Pressable>
    </View>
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
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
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
