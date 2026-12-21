import type { IndoorCourtMatchSport } from "@shaperoute/shared-types";
import { StyleSheet, Switch, Text, View } from "react-native";

import { t } from "../i18n";
import { color, fontSize, fontWeight, MIN_TAP_SIZE } from "../theme/tokens";
import { saveCourtIndoorChoice, useCourtIndoorChoice } from "./courtIndoorChoice";
import { COURT_MATCHES_ON } from "./courtOn";
import { INDOORS, INDOORS_NOTE } from "./MatchStart";

/**
 * «Indoors» on the sheet before a match of basketball, tennis or padel
 * (TASK-552 part D1b-A), as football's (MatchStart), remembered for each
 * sport (courtIndoorChoice.ts), with the same note. Only while the court
 * matches are on: off, the sheet has no switch and the match is never
 * played indoors. `on` is for the tests.
 */
export function useCourtIndoors(
  sport: IndoorCourtMatchSport,
  on: boolean = COURT_MATCHES_ON,
): boolean {
  const chosen = useCourtIndoorChoice(sport);
  return on && chosen;
}

export function CourtIndoorSwitch({
  sport,
  on = COURT_MATCHES_ON,
}: {
  sport: IndoorCourtMatchSport;
  on?: boolean;
}) {
  const indoors = useCourtIndoors(sport, on);
  if (!on) {
    return null;
  }
  return (
    <>
      <View style={styles.indoors}>
        <Text style={styles.title}>{t(INDOORS)}</Text>
        <Switch
          value={indoors}
          onValueChange={(next) => saveCourtIndoorChoice(sport, next)}
          accessibilityLabel={t(INDOORS)}
          testID="court-indoors"
        />
      </View>
      {indoors && <Text style={styles.note}>{t(INDOORS_NOTE)}</Text>}
    </>
  );
}

const styles = StyleSheet.create({
  indoors: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: MIN_TAP_SIZE,
  },
  title: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
