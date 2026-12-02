import { GEAR_KINDS, type Gear, type GearKind } from "@shaperoute/shared-types";
import type { ImageSourcePropType } from "react-native";

import { decimal, t, tLater, tPlural } from "../i18n";
import { distanceLabel } from "../units/format";
import type { Units } from "../units/units";

/**
 * The kinds of gear as the app shows them (TASK-486, ADR-0393): a name, a
 * line sign, and what its totals say first. Shoes, a bike, skis and the like
 * go far: kilometres. A helmet, a harness, a sail are worn or used: hours.
 * Every kind counts its activities.
 */

export type GearMeasure = "distance" | "time";

/** `icon`: a white PNG coloured by `tintColor` (TASK-510, the signs of
 * `out/TASK-510/foglio.html`): a sport's own sign where the kind belongs to
 * one, else Lucide's in `assets/ui/gear/` (ISC). */
type KindLook = { name: string; icon: ImageSourcePropType; measure: GearMeasure };

// In English; shown with t() in the app's language (TASK-210).
export const GEAR_LOOKS: Readonly<Record<GearKind, KindLook>> = {
  shoes: {
    name: tLater("Shoes"),
    icon: require("../../assets/ui/sports/sport-shoe.png"),
    measure: "distance",
  },
  bike: {
    name: tLater("Bike"),
    icon: require("../../assets/ui/sports/bike.png"),
    measure: "distance",
  },
  skis: {
    name: tLater("Skis"),
    icon: require("../../assets/ui/sports/skiing.png"),
    measure: "distance",
  },
  ski_boots: {
    name: tLater("Ski boots"),
    icon: require("../../assets/ui/sports/skiing.png"),
    measure: "distance",
  },
  snowboard: {
    name: tLater("Snowboard"),
    icon: require("../../assets/ui/sports/mountain-snow.png"),
    measure: "distance",
  },
  poles: {
    name: tLater("Poles"),
    icon: require("../../assets/ui/sports/xc-skiing.png"),
    measure: "distance",
  },
  boots: {
    name: tLater("Boots"),
    icon: require("../../assets/ui/sports/footprints.png"),
    measure: "distance",
  },
  climbing_shoes: {
    name: tLater("Climbing shoes"),
    icon: require("../../assets/ui/sports/pickaxe.png"),
    measure: "time",
  },
  harness: {
    name: tLater("Harness"),
    icon: require("../../assets/ui/sports/pickaxe.png"),
    measure: "time",
  },
  helmet: {
    name: tLater("Helmet"),
    icon: require("../../assets/ui/gear/hard-hat.png"),
    measure: "time",
  },
  rope: {
    name: tLater("Rope"),
    icon: require("../../assets/ui/gear/cable.png"),
    measure: "time",
  },
  crampons: {
    name: tLater("Crampons"),
    icon: require("../../assets/ui/sports/mountain-snow.png"),
    measure: "time",
  },
  ice_axe: {
    name: tLater("Ice axe"),
    icon: require("../../assets/ui/gear/axe.png"),
    measure: "time",
  },
  snowshoes: {
    name: tLater("Snowshoes"),
    icon: require("../../assets/ui/sports/snowshoe.png"),
    measure: "distance",
  },
  inline_skates: {
    name: tLater("Inline skates"),
    icon: require("../../assets/ui/sports/inline-skate.png"),
    measure: "distance",
  },
  sail: {
    name: tLater("Sail"),
    icon: require("../../assets/ui/gear/sailboat.png"),
    measure: "time",
  },
  board: {
    name: tLater("Board"),
    icon: require("../../assets/ui/sports/waves-horizontal.png"),
    measure: "time",
  },
  paddle: {
    name: tLater("Paddle"),
    icon: require("../../assets/ui/sports/kayak.png"),
    measure: "distance",
  },
  boat: {
    name: tLater("Boat"),
    icon: require("../../assets/ui/sports/kayak.png"),
    measure: "distance",
  },
  wetsuit: {
    name: tLater("Wetsuit"),
    icon: require("../../assets/ui/gear/shirt.png"),
    measure: "time",
  },
  paraglider: {
    name: tLater("Paraglider"),
    icon: require("../../assets/ui/sports/paraglider.png"),
    measure: "time",
  },
  wheelchair: {
    name: tLater("Wheelchair"),
    icon: require("../../assets/ui/sports/accessibility.png"),
    measure: "distance",
  },
  clothing: {
    name: tLater("Clothing"),
    icon: require("../../assets/ui/gear/shirt.png"),
    measure: "time",
  },
  backpack: {
    name: tLater("Backpack"),
    icon: require("../../assets/ui/sports/backpack.png"),
    measure: "distance",
  },
  watch: {
    name: tLater("Watch"),
    icon: require("../../assets/ui/gear/watch.png"),
    measure: "time",
  },
  other: {
    name: tLater("Other"),
    icon: require("../../assets/ui/gear/package.png"),
    measure: "time",
  },
};

/** The look of a kind; one of a newer API is «Other». */
export function lookOf(kind: string): KindLook {
  return (GEAR_KINDS as readonly string[]).includes(kind)
    ? GEAR_LOOKS[kind as GearKind]
    : GEAR_LOOKS.other;
}

/** The name the list shows: the owner's name, or brand and model. */
export function gearTitle(item: Pick<Gear, "name" | "brand" | "model">): string {
  return item.name ?? [item.brand, item.model].filter(Boolean).join(" ");
}

/** "Nike Pegasus 41" under a name of its own, or the kind's name. */
export function gearSubtitle(
  item: Pick<Gear, "kind" | "name" | "brand" | "model">,
): string {
  const kind = t(lookOf(item.kind).name);
  if (item.name === undefined) {
    return kind;
  }
  return `${kind} · ${[item.brand, item.model].filter(Boolean).join(" ")}`;
}

/** "12.5 h", "40 min": the time of an item's activities. */
export function hoursLabel(seconds: number): string {
  if (seconds < 3600) {
    return `${Math.round(seconds / 60)} min`;
  }
  const hours = seconds / 3600;
  const whole = Math.round(hours * 10) % 10 === 0 || hours >= 10;
  return `${whole ? Math.round(hours) : decimal(hours, 1)} h`;
}

/** "412.3 km · 38 activities", "12 h · 2 activities": the totals, the
 * kind's measure first. */
export function totalsLabel(item: Pick<Gear, "kind" | "totals">, units: Units): string {
  const { distance_m, duration_s, activities } = item.totals;
  const first =
    lookOf(item.kind).measure === "distance"
      ? distanceLabel(distance_m, units)
      : hoursLabel(duration_s);
  return `${first} · ${tPlural(activities, "{count} activity", "{count} activities")}`;
}

/** Past the limit its owner gave: only a kind that goes far has one. */
export function pastLimit(item: Pick<Gear, "kind" | "totals" | "limit_m">): boolean {
  return (
    item.limit_m !== undefined &&
    lookOf(item.kind).measure === "distance" &&
    item.totals.distance_m >= item.limit_m
  );
}
