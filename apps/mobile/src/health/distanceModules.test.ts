import { TurboModuleRegistry } from "react-native";

import { distanceReader } from "./distanceModules";

// Without Apple Health's native code (Expo Go, Android, the tests) there is
// no reader of metres, and the library is never loaded: the match indoors
// keeps its time alone (TASK-552 part B6b, «Sì, solo il tempo»).

jest.mock("@kingstinct/react-native-healthkit", () => {
  throw new Error("the health library must not be loaded without its module");
});

test("without the native module there is no reader, and nothing is loaded", () => {
  expect(TurboModuleRegistry.get("NitroModules")).toBeNull();
  expect(distanceReader()).toBeNull();
  expect(distanceReader()).toBeNull();
});
