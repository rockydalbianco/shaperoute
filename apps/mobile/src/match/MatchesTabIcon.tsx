import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { color } from "../theme/tokens";
import type { MatchesModeSport } from "./courtSport";

/**
 * The icons of the football and five-a-side mode's tabs (TASK-552 part
 * B4b, ADR-0436): «Today» the sport's own sign, as in the «Outings» mode
 * (sportmode/SportTabIcon); «Matches» the calendar the app has, the page it
 * is like (the season, then the matches). White, coloured by `tintColor`
 * as the bar's: faint off, full on, full on the phone's real glass.
 */
const CALENDAR = {
  off: require("../../assets/ui/tabs/calendar.png"),
  on: require("../../assets/ui/tabs/calendar-active.png"),
} satisfies { off: ImageSourcePropType; on: ImageSourcePropType };

export type MatchesTabIconName = "today" | "matches";

export function matchesTabIconOf(
  sport: MatchesModeSport,
  name: MatchesTabIconName,
  selected: boolean,
): ImageSourcePropType {
  if (name === "today") {
    return sportIconOf(sport);
  }
  return selected ? CALENDAR.on : CALENDAR.off;
}

/** The icon of a tab of the football and five-a-side mode, for the bar's
 * `face`. */
export function MatchesTabIcon({
  sport,
  name,
  selected,
}: {
  sport: MatchesModeSport;
  name: MatchesTabIconName;
  selected: boolean;
}) {
  const bright = useTabIconBright();
  return (
    <Image
      testID={`matches-tab-${name}-${selected ? "on" : "off"}`}
      source={matchesTabIconOf(sport, name, selected)}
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
