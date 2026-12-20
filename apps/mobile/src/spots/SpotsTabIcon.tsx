import { Image, StyleSheet } from "react-native";

import { FLIGHT_ICONS } from "../air/flightIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { color } from "../theme/tokens";

/**
 * The icon of «Spots» in the bar of the mode on the water (TASK-533 part
 * E): the map pin «Takeoffs» has (assets/ui/icons/map-pin.png), no picture
 * of its own. One line, the same on and off; coloured by `tintColor` as the
 * bar's: faint off, full on, full on the phone's real glass (TASK-469).
 */
export function SpotsTabIcon({ selected }: { selected: boolean }) {
  const bright = useTabIconBright();
  return (
    <Image
      testID={`spots-tab-icon-${selected ? "on" : "off"}`}
      source={FLIGHT_ICONS.takeoffs}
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
