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
import { BASKET_POSITIONS, type BasketPosition, type BasketSetup } from "./basketState";
import { BASKET_POSITION_LABELS } from "./basketText";
import { CourtIndoorSwitch, useCourtIndoors } from "./CourtIndoorSwitch";
import { Chip, NameField, POSITION_TITLE } from "./MatchStart";

/**
 * Before the first whistle of a basketball match (TASK-552 part D2b, part
 * 0 choice 6), over the recording just started, as football's sheet
 * (MatchStart): the two teams (the names used before come back as choices,
 * the same as football's) and the position of the five. Each may stay
 * empty: «Done» with nothing chosen goes on to the match. «Indoors»
 * (part D1b-A), remembered, plays it without the GPS over the app, while
 * the court matches are on (CourtIndoorSwitch).
 */
type Props = {
  /** `indoors`: «Indoors» was on at «Done». */
  onDone: (setup: BasketSetup, indoors: boolean) => void;
};

export function BasketStart({ onDone }: Props) {
  const [team, setTeam] = useState("");
  const [opponent, setOpponent] = useState("");
  const [position, setPosition] = useState<BasketPosition | null>(null);
  const indoors = useCourtIndoors("basketball");
  return (
    <View style={styles.box} testID="basket-start">
      <NameField side="team" label={t("Your team")} value={team} onChange={setTeam} />
      <NameField
        side="opponent"
        label={t("Opponent")}
        value={opponent}
        onChange={setOpponent}
      />
      <Text style={styles.title}>{t(POSITION_TITLE)}</Text>
      <View style={styles.chips}>
        {BASKET_POSITIONS.map((one) => (
          <Chip
            key={one}
            label={t(BASKET_POSITION_LABELS[one])}
            on={position === one}
            onPress={() => setPosition(position === one ? null : one)}
          />
        ))}
      </View>
      <CourtIndoorSwitch sport="basketball" />
      <Pressable
        style={styles.done}
        accessibilityRole="button"
        onPress={() => onDone({ team, opponent, position }, indoors)}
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
