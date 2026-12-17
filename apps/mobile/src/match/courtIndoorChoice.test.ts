import { act, renderHook } from "@testing-library/react-native";

import {
  COURT_INDOOR_CHOICE_FILE,
  COURT_OUTDOORS,
  loadCourtIndoorChoice,
  saveCourtIndoorChoice,
  useCourtIndoorChoice,
} from "./courtIndoorChoice";
import { INDOOR_CHOICE_FILE, loadIndoorChoice, OUTDOORS } from "./indoorChoice";

// «Indoors» remembered for basketball, tennis and padel, one for each sport
// (TASK-552 part D1b-A), in a file of its own: football's stays as it was.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

beforeEach(() => {
  files.clear();
});

test("outdoors the first time", () => {
  expect(loadCourtIndoorChoice()).toEqual(COURT_OUTDOORS);
});

test("each sport remembers its own, and football's is not touched", () => {
  saveCourtIndoorChoice("tennis", true);
  expect(loadCourtIndoorChoice()).toEqual({
    basketball: false,
    tennis: true,
    padel: false,
  });
  saveCourtIndoorChoice("basketball", true);
  saveCourtIndoorChoice("tennis", false);
  expect(loadCourtIndoorChoice()).toEqual({
    basketball: true,
    tennis: false,
    padel: false,
  });
  expect(loadIndoorChoice()).toEqual(OUTDOORS);
  expect(COURT_INDOOR_CHOICE_FILE).not.toBe(INDOOR_CHOICE_FILE);
});

test("a file that does not read is outdoors", () => {
  files.set(`file:///documents/${COURT_INDOOR_CHOICE_FILE}`, '{"padel":"yes"}');
  expect(loadCourtIndoorChoice()).toEqual(COURT_OUTDOORS);
});

test("the sheet follows a change at once", async () => {
  const { result } = await renderHook(() => useCourtIndoorChoice("padel"));
  expect(result.current).toBe(false);
  await act(async () => {
    saveCourtIndoorChoice("padel", true);
  });
  expect(result.current).toBe(true);
});
