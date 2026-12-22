import { Image, StyleSheet } from "react-native";

import { FLIGHT_ICONS } from "../air/flightIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";

/**
 * The icon of «Spots» in the bar of the mode on the water (TASK-533 part
 * E): the map pin «Takeoffs» has (assets/ui/icons/map-pin.png), no picture
 * of its own. One line, the same on and off; coloured by `tintColor` as the
 * bar's: faint off, full on, full on the phone's real glass (TASK-469).
 */
export function SpotsTabIcon({ selected }: { selected: boolean }) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`spots-tab-icon-${selected ? "on" : "off"}`}
      source={FLIGHT_ICONS.takeoffs}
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
