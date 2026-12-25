import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";
import { STRETCHING } from "./useStretchWeek";

/**
 * The icons of the Stretching mode's tabs (TASK-526 part B, ADR-0421):
 * «Today» the sport's own line sign, as in the other modes; «Routines» the
 * list the app already has for its tabs, so no new icon. White, coloured
 * by `tintColor`, as the bar's: faint off, full on, full on the phone's
 * real glass (TASK-469).
 */
export const STRETCH_TAB_ICONS = {
  routines: {
    off: require("../../assets/ui/tabs/list.png"),
    on: require("../../assets/ui/tabs/list-active.png"),
  },
} satisfies Record<string, { off: ImageSourcePropType; on: ImageSourcePropType }>;

export type StretchTabIconName = "today" | keyof typeof STRETCH_TAB_ICONS;

/** The picture of a tab of the Stretching mode. */
export function stretchTabIconOf(
  name: StretchTabIconName,
  selected: boolean,
): ImageSourcePropType {
  if (name === "today") {
    return sportIconOf(STRETCHING);
  }
  const icon = STRETCH_TAB_ICONS[name];
  return selected ? icon.on : icon.off;
}

/** The icon of a tab of the Stretching mode, for the bar's `face`. */
export function StretchTabIcon({
  name,
  selected,
}: {
  name: StretchTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`stretch-tab-${name}-${selected ? "on" : "off"}`}
      source={stretchTabIconOf(name, selected)}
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
