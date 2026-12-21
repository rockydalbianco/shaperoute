import type { StyleProp, TextStyle } from "react-native";
import { StyleSheet, View } from "react-native";

import { sportName } from "../activities/calendarText";
import { SportLine } from "../sportSigns/SportIcon";
import { space } from "../theme/tokens";
import { sportsLabel } from "./groupText";

type Props = {
  sports: readonly string[];
  /** The words' style; its colour, a token, tints the signs too. */
  textStyle: StyleProp<TextStyle>;
  tint: string;
  size: number;
  /** In the middle, as the group's page; at the left in a list. */
  centred?: boolean;
  /** One line only, as a card: what does not fit is cut. */
  oneLine?: boolean;
};

/**
 * The sports of a group, each with its line sign before its name
 * (TASK-510), in place of «🥾 Hiking · 🚶 Walking». VoiceOver reads the
 * names once, «Hiking · Walking»; the signs are not read.
 */
export function GroupSports({
  sports,
  textStyle,
  tint,
  size,
  centred,
  oneLine,
}: Props) {
  return (
    <View
      style={[
        styles.row,
        centred && styles.centred,
        oneLine === true && styles.oneLine,
      ]}
      accessible
      accessibilityLabel={sportsLabel(sports)}
      testID="group-sports"
    >
      {sports.map((sport) => (
        <SportLine
          key={sport}
          activity={sport}
          size={size}
          tint={tint}
          textStyle={textStyle}
          numberOfLines={1}
        >
          {sportName(sport)}
        </SportLine>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    columnGap: space.md,
    rowGap: space.xs,
  },
  centred: {
    justifyContent: "center",
  },
  oneLine: {
    flexWrap: "nowrap",
    overflow: "hidden",
  },
});
