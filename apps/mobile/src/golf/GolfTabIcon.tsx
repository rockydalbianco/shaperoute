import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";

/**
 * The icons of the golf mode's tabs (TASK-552 part C4), as the matches'
 * (match/MatchesTabIcon): «Today» golf's own sign, «Rounds» the calendar.
 */
const CALENDAR = {
  off: require("../../assets/ui/tabs/calendar.png"),
  on: require("../../assets/ui/tabs/calendar-active.png"),
} satisfies { off: ImageSourcePropType; on: ImageSourcePropType };

export type GolfTabIconName = "today" | "rounds";

export function GolfTabIcon({
  name,
  selected,
}: {
  name: GolfTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  const source =
    name === "today" ? sportIconOf("golf") : selected ? CALENDAR.on : CALENDAR.off;
  return (
    <Image
      testID={`golf-tab-${name}-${selected ? "on" : "off"}`}
      source={source}
      style={[styles.icon, { tintColor: sign }]}
    />
  );
}

const styles = StyleSheet.create({
  icon: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
  },
});
