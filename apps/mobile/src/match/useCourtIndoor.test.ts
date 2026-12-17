import { act, renderHook } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { basketTap, basketWhistle, newBasket, withBasketSetup } from "./basketState";
import { loadCourtIndoor } from "./courtIndoorStore";
import { newTennis } from "./tennisState";
import {
  changeCourtIndoor,
  endCourtIndoorMatch,
  forgetHeldCourtIndoor,
  resumeCourtIndoorMatch,
  startCourtIndoor,
  stopCourtIndoor,
  useCourtIndoor,
} from "./useCourtIndoor";

// The match of basketball, tennis or padel indoors under way, one for the
// app (TASK-552 part D1b-A).

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");

const T0 = Date.UTC(2026, 11, 4, 19, 0);
const MIN = 60_000;
const SET = withBasketSetup(newBasket(T0), {
  team: "Bar Sport",
  opponent: null,
  position: null,
});

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  forgetHeldCourtIndoor();
});

test("started once, kept in its file, ended", () => {
  expect(startCourtIndoor(SET, T0 + MIN)).toBe(true);
  expect(startCourtIndoor(newTennis("tennis", T0), T0 + MIN)).toBe(false);
  const kept = loadCourtIndoor();
  expect(kept?.match).toEqual(SET);
  expect(kept?.key.length).toBeGreaterThan(0);
  endCourtIndoorMatch();
  expect(loadCourtIndoor()).toBeNull();
});

test("taps, «Stop» and «Keep going»", () => {
  startCourtIndoor(SET, T0);
  changeCourtIndoor((match) =>
    match.sport === "basketball" ? basketWhistle(match, T0 + MIN) : match,
  );
  changeCourtIndoor((match) =>
    match.sport === "basketball" ? basketTap(match, "three", T0 + 2 * MIN) : match,
  );
  expect(stopCourtIndoor(T0 + 10 * MIN)).toBe(true);
  const ended = loadCourtIndoor()?.match;
  expect(ended?.endedMs).toBe(T0 + 10 * MIN);
  expect(ended?.sport === "basketball" && ended.scoreUs).toBe(3);
  resumeCourtIndoorMatch();
  const back = loadCourtIndoor()?.match;
  expect(back?.endedMs).toBeNull();
  expect(back?.sport === "basketball" && back.quarters[0].toMs).toBeNull();
});

test("a change of sport is not taken", () => {
  startCourtIndoor(SET, T0);
  changeCourtIndoor(() => newTennis("padel", T0));
  expect(loadCourtIndoor()?.match.sport).toBe("basketball");
});

test("without one nothing changes", () => {
  expect(changeCourtIndoor((match) => match)).toBe(false);
  expect(stopCourtIndoor(T0)).toBe(false);
});

test("an app opened again finds it; another account does not", async () => {
  startCourtIndoor(SET, T0);
  forgetHeldCourtIndoor();
  const { result } = await renderHook(() => useCourtIndoor());
  expect(result.current.indoor?.match.sport).toBe("basketball");
  await act(async () => {
    setCurrentOwner(8);
  });
  expect(result.current.indoor).toBeNull();
});
