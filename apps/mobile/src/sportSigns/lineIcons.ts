import type { ImageSourcePropType } from "react-native";

/**
 * The interface's line signs in place of emoji (TASK-510 part B): Lucide
 * (ISC, `assets/ui/icons/LICENSE-lucide.txt`), white and coloured by
 * `tintColor` with a token, as the bar's icons.
 */
export const LINE_ICONS = {
  /** «New plan», «Plans». */
  plan: require("../../assets/ui/icons/clipboard-list.png"),
  /** «Gym calendar». */
  calendar: require("../../assets/ui/icons/calendar.png"),
  /** «Find an exercise». */
  search: require("../../assets/ui/icons/search.png"),
  /** «Favorites». */
  heart: require("../../assets/ui/icons/heart.png"),
  /** «Profile picture». */
  camera: require("../../assets/ui/icons/camera.png"),
  /** A badge still to earn. */
  lock: require("../../assets/ui/icons/lock.png"),
} satisfies Record<string, ImageSourcePropType>;
