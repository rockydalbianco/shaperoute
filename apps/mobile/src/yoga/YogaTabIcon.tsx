import { Image, type ImageSourcePropType, StyleSheet } from "react-native";

import { sportIconOf } from "../sportSigns/sportIcons";
import { TAB_ICON_SIZE, useTabIconBright } from "../tabs/TabBar";
import { useTabSign } from "../tabs/tabLook";
import { YOGA } from "./useYogaWeek";

/**
 * The icons of the Yoga mode's tabs (TASK-531 part B3, ADR-0426): «Today»
 * the sport's own line sign, as in the «Outings» mode
 * (`sportmode/SportTabIcon.tsx`); «Practice» the lotus of the sketch the
 * user approved on 2026-12-02, drawn on Lucide's grid. White, coloured by
 * `tintColor`, as the bar's: faint off, full on, full on the phone's real
 * glass (TASK-469).
 */
export const YOGA_TAB_ICONS = {
  practice: {
    off: require("../../assets/ui/tabs/lotus.png"),
    on: require("../../assets/ui/tabs/lotus-active.png"),
  },
} satisfies Record<string, { off: ImageSourcePropType; on: ImageSourcePropType }>;

export type YogaTabIconName = "today" | keyof typeof YOGA_TAB_ICONS;

/** The picture of a tab of the Yoga mode. */
export function yogaTabIconOf(
  name: YogaTabIconName,
  selected: boolean,
): ImageSourcePropType {
  if (name === "today") {
    return sportIconOf(YOGA);
  }
  const icon = YOGA_TAB_ICONS[name];
  return selected ? icon.on : icon.off;
}

/** The icon of a tab of the Yoga mode, for the bar's `face`. */
export function YogaTabIcon({
  name,
  selected,
}: {
  name: YogaTabIconName;
  selected: boolean;
}) {
  // Its colour on screen is its bar's to say: the dark that reads on the
  // yellow capsule of the black-and-yellow look (TASK-666 part F2).
  const sign = useTabSign(selected, useTabIconBright());
  return (
    <Image
      testID={`yoga-tab-${name}-${selected ? "on" : "off"}`}
      source={yogaTabIconOf(name, selected)}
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
