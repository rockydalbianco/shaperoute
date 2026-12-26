import type { ImageSourcePropType } from "react-native";

import type { Meal } from "../plan";

/**
 * The line signs of the new «Nutrition» (TASK-694), white and coloured by
 * `tintColor` with a token, as the app's others (`sportSigns/lineIcons.ts`).
 * `utensils`, `moon`, `scale`, `check`, `zap`, `pencil` and `camera` are
 * Lucide's (ISC, `assets/ui/icons/LICENSE-lucide.txt`); `cup`, `apple`,
 * `drop`, `plus` and `barcode` are MuW's own, drawn for the board the user
 * approved on the same 24-unit grid, with the same line 2 thick and round
 * ends.
 */
export const MEAL_ICONS: Readonly<Record<Meal, ImageSourcePropType>> = {
  breakfast: require("../../../assets/ui/icons/cup.png"),
  lunch: require("../../../assets/ui/icons/utensils.png"),
  dinner: require("../../../assets/ui/icons/moon.png"),
  snacks: require("../../../assets/ui/icons/apple.png"),
};

/** The other signs of the page. */
export const DAY_ICONS = {
  /** «+»: a food, a glass, a weigh-in. */
  add: require("../../../assets/ui/icons/plus.png"),
  /** «✓»: the food is in the meal. */
  added: require("../../../assets/ui/icons/check.png"),
  water: require("../../../assets/ui/icons/drop.png"),
  /** As «Body» in «Settings». */
  weight: require("../../../assets/ui/icons/scale.png"),
  /** The other ways of «Add food»: «Quick add», «Barcode», «My food», a
   * photo. */
  quick: require("../../../assets/ui/icons/zap.png"),
  barcode: require("../../../assets/ui/icons/barcode.png"),
  own: require("../../../assets/ui/icons/pencil.png"),
  photo: require("../../../assets/ui/icons/camera.png"),
} satisfies Record<string, ImageSourcePropType>;
