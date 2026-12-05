import type { GearKind } from "@shaperoute/shared-types";

/**
 * What the boxes «Brand» and «Model» show while empty, for the kind of gear
 * chosen (TASK-540, O26): before, every kind showed «Nike» and «Pegasus 41»,
 * a running shoe on a rope or a paraglider. Names of makers, written as they
 * are in every language: nothing to translate. «Other» shows none.
 */
export const GEAR_EXAMPLES: Readonly<
  Record<GearKind, { brand: string; model: string }>
> = {
  shoes: { brand: "Nike", model: "Pegasus 41" },
  bike: { brand: "Bianchi", model: "Oltre" },
  skis: { brand: "Atomic", model: "Redster" },
  ski_boots: { brand: "Lange", model: "RS 130" },
  snowboard: { brand: "Burton", model: "Custom" },
  poles: { brand: "Leki", model: "Micro Vario" },
  boots: { brand: "La Sportiva", model: "Nepal Cube" },
  climbing_shoes: { brand: "Scarpa", model: "Instinct VS" },
  harness: { brand: "Petzl", model: "Sitta" },
  helmet: { brand: "Petzl", model: "Meteor" },
  rope: { brand: "Beal", model: "Opera 8.5" },
  crampons: { brand: "Grivel", model: "G12" },
  ice_axe: { brand: "Petzl", model: "Summit Evo" },
  snowshoes: { brand: "TSL", model: "Symbioz" },
  inline_skates: { brand: "Rollerblade", model: "Twister" },
  sail: { brand: "Duotone", model: "Super_Hero" },
  board: { brand: "Starboard", model: "iGo" },
  paddle: { brand: "Werner", model: "Cyprus" },
  boat: { brand: "Prijon", model: "Kodiak" },
  wetsuit: { brand: "O'Neill", model: "Hyperfreak" },
  paraglider: { brand: "Ozone", model: "Rush 6" },
  wheelchair: { brand: "Küschall", model: "Champion" },
  clothing: { brand: "Patagonia", model: "R1" },
  backpack: { brand: "Osprey", model: "Talon 22" },
  watch: { brand: "Garmin", model: "Forerunner 265" },
  other: { brand: "", model: "" },
};
