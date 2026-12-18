import { act, renderHook } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { newBasket, withBasketSetup } from "./basketState";
import { newTennis, withTennisSetup } from "./tennisState";
import {
  endCourtIndoorMatch,
  forgetHeldCourtIndoor,
  startCourtIndoor,
} from "./useCourtIndoor";
import { useIndoorHandover } from "./useIndoorHandover";

// The recording of a match of basketball, tennis or padel is let go once,
// when its match indoors begins (TASK-552 part D1b-A), as football's;
// never for one found when the app opens.

jest.mock("expo-file-system", () => jest.requireActual("./memoryFiles.testing"));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const T0 = Date.UTC(2026, 11, 4, 19, 0);

function basket() {
  return withBasketSetup(newBasket(T0), { team: null, opponent: null, position: null });
}

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  forgetHeldCourtIndoor();
});

test("a court match indoors begun while the app is open is told once", async () => {
  const onStart = jest.fn();
  const { rerender } = await renderHook(() => useIndoorHandover(onStart));
  expect(onStart).not.toHaveBeenCalled();
  await act(async () => {
    startCourtIndoor(basket(), T0);
  });
  expect(onStart).toHaveBeenCalledTimes(1);
  await rerender({});
  await act(async () => {
    endCourtIndoorMatch();
  });
  expect(onStart).toHaveBeenCalledTimes(1);
  await act(async () => {
    startCourtIndoor(
      withTennisSetup(
        newTennis("padel", T0),
        { format: null, side: null, team: null, opponent: null },
        T0,
      ),
      T0 + 1,
    );
  });
  expect(onStart).toHaveBeenCalledTimes(2);
});

test("a court match found when the app opens is not a start", async () => {
  startCourtIndoor(basket(), T0);
  forgetHeldCourtIndoor();
  const onStart = jest.fn();
  await renderHook(() => useIndoorHandover(onStart));
  expect(onStart).not.toHaveBeenCalled();
});
