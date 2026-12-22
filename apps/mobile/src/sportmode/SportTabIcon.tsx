import type { OutingActivity } from "@shaperoute/shared-types";
import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";

/**
 * The icons of the «Outings» mode's tabs (TASK-526 part A, ADR-0421):
 * «Today» the sport's own line sign of TASK-510 (cross-country skier,
 * snowy mountain, ice axe), one line on the tab on screen too, as the signs
 * have one; «Outings» the calendar of the ski mode's «Days», the page it is
 * like (the season, then the days out). White, coloured by `tintColor`, as
 * the bar's: faint off, full on, full on the phone's real glass
 * (TASK-469).
 */
export const OUTINGS_TAB_ICONS = {
  outings: {
    off: require("../../assets/ui/tabs/calendar.png"),
    on: require("../../assets/ui/tabs/calendar-active.png"),
  },
} satisfies Record<string, { off: ImageSourcePropType; on: ImageSourcePropType }>;

export type SportTabIconName = "today" | keyof typeof OUTINGS_TAB_ICONS;

/** The picture of a tab of `activity`'s mode. */
export function sportTabIconOf(
  activity: OutingActivity,
  name: SportTabIconName,
  selected: boolean,
): ImageSourcePropType {
  if (name === "today") {
    return sportIconOf(activity);
  }
  const icon = OUTINGS_TAB_ICONS[name];
  return selected ? icon.on : icon.off;
}

/** The icon of a tab of the «Outings» mode, for the bar's `face`. */
export function SportTabIcon({
  activity,
  name,
  selected,
}: {
  activity: OutingActivity;
  name: SportTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`sport-tab-${name}-${selected ? "on" : "off"}`}
      source={sportTabIconOf(activity, name, selected)}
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
