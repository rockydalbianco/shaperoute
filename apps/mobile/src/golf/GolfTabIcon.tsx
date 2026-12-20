import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { color } from "../theme/tokens";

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
  const bright = useTabIconBright();
  const source =
    name === "today" ? sportIconOf("golf") : selected ? CALENDAR.on : CALENDAR.off;
  return (
    <Image
      testID={`golf-tab-${name}-${selected ? "on" : "off"}`}
      source={source}
      style={[
        styles.icon,
        { tintColor: selected || bright ? color.text : color.textFaint },
      ]}
    />
  );
}

const styles = StyleSheet.create({
  icon: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
  },
});
