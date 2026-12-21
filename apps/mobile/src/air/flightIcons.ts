import type { ImageSourcePropType } from "react-native";

/**
 * The signs in the squares of the flight's rows (TASK-523 part G4,
 * ADR-0417): Lucide (ISC, `assets/ui/icons/LICENSE-lucide.txt`), white PNGs
 * already in the app, tinted by `EndSquare`. The approved sketch drew a
 * crosshair, a clock and a gauge, which the app does not have; these are
 * the nearest it has, named to the user with the photos.
 */
export const FLIGHT_ICONS = {
  /** «Max altitude». */
  highest: require("../../assets/ui/icons/mountain.png"),
  /** «Longest flight». */
  longest: require("../../assets/ui/icons/history.png"),
  /** «Farthest flight». */
  farthest: require("../../assets/ui/icons/ruler.png"),
  /** «Top speed». */
  fastest: require("../../assets/ui/icons/wind.png"),
  /** «Takeoffs». */
  takeoffs: require("../../assets/ui/icons/map-pin.png"),
  /** «Flight analysis»: its charts. */
  analysis: require("../../assets/ui/icons/spline.png"),
} satisfies Record<string, ImageSourcePropType>;
