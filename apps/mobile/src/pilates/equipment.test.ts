import { setCurrentOwner } from "../account/currentOwner";
import {
  forgetReadTools,
  OWN_TOOLS,
  ownedTools,
  PILATES_EQUIPMENT_FILE,
  saveTool,
  toolsFrom,
} from "./equipment";
import { sessionsWith } from "./sessions";

// TASK-676 part C1: the tools one has, kept only on this phone.

jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetReadTools();
});

test("the mat is not asked for: everybody has the sessions on it", () => {
  expect(OWN_TOOLS).toEqual(["ring", "ball", "band", "reformer"]);
  expect(ownedTools()).toEqual([]);
  expect(sessionsWith(ownedTools())).toHaveLength(5);
});

test("a file that does not read gives no tool, an unknown one is left out", () => {
  expect(toolsFrom(null)).toEqual([]);
  expect(toolsFrom({ ring: true })).toEqual([]);
  expect(toolsFrom(["reformer", "chair", "mat", 4, "ring", "ring"])).toEqual([
    "ring",
    "reformer",
  ]);
});

test("a tool is kept, read again after the app closes, and can be taken off", () => {
  expect(saveTool("reformer", true)).toBe(true);
  saveTool("ring", true);
  forgetReadTools();
  expect(ownedTools()).toEqual(["ring", "reformer"]);
  saveTool("reformer", false);
  forgetReadTools();
  expect(ownedTools()).toEqual(["ring"]);
  expect([...files.keys()].some((path) => path.includes(PILATES_EQUIPMENT_FILE))).toBe(
    true,
  );
});

test("another account on the same phone has its own", () => {
  setCurrentOwner(1);
  saveTool("band", true);
  setCurrentOwner(2);
  expect(ownedTools()).toEqual([]);
  setCurrentOwner(1);
  expect(ownedTools()).toEqual(["band"]);
});
