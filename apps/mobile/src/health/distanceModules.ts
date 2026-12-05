import { Platform, TurboModuleRegistry } from "react-native";

import {
  appleDistanceReader,
  type DistanceKitModule,
  type DistanceReader,
} from "./distanceReader";

type AppleLibrary = typeof import("@kingstinct/react-native-healthkit");

/**
 * The reader of the metres walked and run (TASK-552 part B6b), where the
 * build has Apple Health's native code, as heartModules.ts for the heart
 * rate: the iPhone from the 1.0.1. Expo Go and Android have none: null, and
 * nothing is ever asked there; the match keeps its time alone. Health
 * Connect reads after the next native build (READ_DISTANCE, written in the
 * task file).
 */

let shared: DistanceReader | null | undefined;

function appleReader(): DistanceReader | null {
  if (TurboModuleRegistry.get("NitroModules") === null) {
    return null;
  }
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    const library = require("@kingstinct/react-native-healthkit") as AppleLibrary;
    // What MuW uses of it, checked against the library's own types.
    const kit: DistanceKitModule = library;
    return appleDistanceReader(kit);
  } catch {
    return null;
  }
}

/** The phone's reader of the metres walked and run, made the first time;
 * null without the native module. */
export function distanceReader(): DistanceReader | null {
  if (shared === undefined) {
    shared = Platform.OS === "ios" ? appleReader() : null;
  }
  return shared;
}
