import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { FLIGHT_ICONS } from "../air/flightIcons";
import { SPORT_ICONS } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";

/**
 * The icons of the paragliding mode's tabs (TASK-526 part C, ADR-0421):
 * «Today» the paraglider's line sign of TASK-510, as «Today» of the
 * «Outings» mode; «Takeoffs» the pin of the «Takeoffs» row it takes the
 * place of. Each has one line, the same on and off; white, coloured by
 * `tintColor` as the bar's: faint off, full on, full on the phone's real
 * glass (TASK-469).
 */
export type FlightTabIconName = "today" | "takeoffs";

/** The picture of a tab of the paragliding mode. */
export function flightTabIconOf(name: FlightTabIconName): ImageSourcePropType {
  return name === "today" ? SPORT_ICONS.paragliding : FLIGHT_ICONS.takeoffs;
}

/** The icon of a tab of the paragliding mode, for the bar's `face`. */
export function FlightTabIcon({
  name,
  selected,
}: {
  name: FlightTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`flight-tab-${name}-${selected ? "on" : "off"}`}
      source={flightTabIconOf(name)}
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
