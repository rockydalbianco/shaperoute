import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";
import { PILATES } from "./usePilatesWeek";

/**
 * The icons of the Pilates mode's tabs (TASK-676 part D2, ADR-0492):
 * «Today» the sport's own line sign, as in the other modes; «Sessions» the
 * list the app already has for its tabs, so no new icon. White, coloured
 * by `tintColor`, as the bar's: faint off, full on, full on the phone's
 * real glass (TASK-469).
 */
export const PILATES_TAB_ICONS = {
  sessions: {
    off: require("../../assets/ui/tabs/list.png"),
    on: require("../../assets/ui/tabs/list-active.png"),
  },
} satisfies Record<string, { off: ImageSourcePropType; on: ImageSourcePropType }>;

export type PilatesTabIconName = "today" | keyof typeof PILATES_TAB_ICONS;

/** The picture of a tab of the Pilates mode. */
export function pilatesTabIconOf(
  name: PilatesTabIconName,
  selected: boolean,
): ImageSourcePropType {
  if (name === "today") {
    return sportIconOf(PILATES);
  }
  const icon = PILATES_TAB_ICONS[name];
  return selected ? icon.on : icon.off;
}

/** The icon of a tab of the Pilates mode, for the bar's `face`. */
export function PilatesTabIcon({
  name,
  selected,
}: {
  name: PilatesTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`pilates-tab-${name}-${selected ? "on" : "off"}`}
      source={pilatesTabIconOf(name, selected)}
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
