import type { RunActivity } from "@shaperoute/shared-types";
import type { ImageSourcePropType } from "react-native";

/**
 * The line sign of each sport (TASK-510, the second round of TASK-444): white
 * PNGs in `assets/ui/sports/`, coloured by `tintColor` with a token, as the
 * bar's icons. Eleven from Lucide (ISC, `assets/ui/sports/LICENSE-lucide.txt`);
 * gravel, MTB, roller, ski, cross-country ski, snowshoes and paraglider drawn
 * for MuW on Lucide's grid, as Lucide has none (the user's choice,
 * 2026-11-28). The sources are in `out/TASK-510/icons/`. The water sports
 * (TASK-533): Lucide's sailboat; windsurf, kitesurf and surfboard drawn the
 * same way, sources in `out/TASK-533/icons/`. Yoga (TASK-531): a seated
 * figure drawn the same way, source in `out/yoga-corsi/icons/`. The field
 * sports (TASK-552): a ball, a goal, a basketball, a flag on its green, a
 * racket and a padel bat, drawn the same way, sources in
 * `out/TASK-552/icons/`. The e-bike (TASK-605): Lucide's bike and a bolt,
 * drawn the same way by `out/TASK-605/icons/draw.py`. Pilates (TASK-676): a
 * V on the mat, the teaser (the user's choice, 2026-12-25), by
 * `out/TASK-676/b/icons/draw.py`.
 *
 * The profiles' `emoji` stays for plain text: the watch, a post's lines,
 * a group's sports.
 */
export const SPORT_ICONS: Record<RunActivity, ImageSourcePropType> = {
  walking: require("../../assets/ui/sports/footprints.png"),
  running: require("../../assets/ui/sports/sport-shoe.png"),
  hiking: require("../../assets/ui/sports/backpack.png"),
  cycling: require("../../assets/ui/sports/bike.png"),
  gravel_biking: require("../../assets/ui/sports/gravel-bike.png"),
  e_biking: require("../../assets/ui/sports/e-bike.png"),
  mountain_biking: require("../../assets/ui/sports/mountain-bike.png"),
  inline_skating: require("../../assets/ui/sports/inline-skate.png"),
  wheelchair: require("../../assets/ui/sports/accessibility.png"),
  paddling: require("../../assets/ui/sports/kayak.png"),
  swimming: require("../../assets/ui/sports/waves-horizontal.png"),
  sailing: require("../../assets/ui/sports/sailboat.png"),
  windsurfing: require("../../assets/ui/sports/windsurf.png"),
  kitesurfing: require("../../assets/ui/sports/kitesurf.png"),
  surfing: require("../../assets/ui/sports/surfboard.png"),
  football: require("../../assets/ui/sports/football.png"),
  futsal: require("../../assets/ui/sports/futsal.png"),
  basketball: require("../../assets/ui/sports/basketball.png"),
  golf: require("../../assets/ui/sports/golf.png"),
  tennis: require("../../assets/ui/sports/tennis.png"),
  padel: require("../../assets/ui/sports/padel.png"),
  skiing: require("../../assets/ui/sports/skiing.png"),
  xc_skiing: require("../../assets/ui/sports/xc-skiing.png"),
  ski_touring: require("../../assets/ui/sports/mountain-snow.png"),
  snowshoeing: require("../../assets/ui/sports/snowshoe.png"),
  alpinism: require("../../assets/ui/sports/pickaxe.png"),
  gym: require("../../assets/ui/sports/dumbbell.png"),
  paragliding: require("../../assets/ui/sports/paraglider.png"),
  stretching: require("../../assets/ui/sports/person-standing.png"),
  yoga: require("../../assets/ui/sports/yoga.png"),
  pilates: require("../../assets/ui/sports/pilates.png"),
};

/** A swim in a pool (TASK-400): the ladder, not the open water's waves. */
export const POOL_ICON: ImageSourcePropType = require("../../assets/ui/sports/waves-ladder.png");

/** The sign of `activity`; a run's for one the app does not know. */
export function sportIconOf(activity: string | undefined): ImageSourcePropType {
  return (
    (SPORT_ICONS as Partial<Record<string, ImageSourcePropType>>)[activity ?? ""] ??
    SPORT_ICONS.running
  );
}
