/**
 * The wrist's match buttons on the playing screen (TASK-552 part F1d): with
 * the new screen of part N on or off, each sport's watch link is mounted
 * once, in one place, never twice.
 */
import { render } from "@testing-library/react-native";
import { useEffect } from "react";

import { setCurrentOwner } from "../../account/currentOwner";
import { FreeRunCard } from "../../screens/FreeRunScreen";
import type { Sport } from "../../settings/sport";
import { trackOf } from "../../water/fakeTrack";

let mockPlayOn = true;
jest.mock("./courtPlayOn", () => ({
  COURT_PLAY_ON: false,
  courtPlayOn: () => mockPlayOn,
}));
let mockSport: Sport = "football";
jest.mock("../../settings/useSport", () => ({ useSport: () => mockSport }));
jest.mock("../../watch/useWatch", () => ({ useWatch: () => null }));
jest.mock("expo-file-system", () => jest.requireActual("../memoryFiles.testing"));
jest.mock("expo-brightness", () => ({
  getBrightnessAsync: jest.fn(() => Promise.resolve(0.6)),
  setBrightnessAsync: jest.fn(() => Promise.resolve()),
}));
jest.mock("expo-keep-awake", () => ({
  activateKeepAwakeAsync: jest.fn(() => Promise.resolve()),
  deactivateKeepAwake: jest.fn(() => Promise.resolve()),
}));

const mockMounts = { football: 0, basket: 0, tennis: 0, golf: 0 };
jest.mock("../../watch/useWatchLiveMatch", () => {
  const { useEffect: effect } = jest.requireActual<{ useEffect: typeof useEffect }>(
    "react",
  );
  const hook = (key: keyof typeof mockMounts) => () =>
    effect(() => {
      mockMounts[key] += 1;
      return () => {
        mockMounts[key] -= 1;
      };
    }, []);
  return {
    useWatchFootball: hook("football"),
    useWatchBasket: hook("basket"),
    useWatchTennis: hook("tennis"),
    useWatchGolf: hook("golf"),
  };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const track = trackOf([{ mps: 1, seconds: 60 }]);

beforeEach(() => {
  files.clear();
  setCurrentOwner(7);
  mockMounts.football = 0;
  mockMounts.basket = 0;
  mockMounts.tennis = 0;
  mockMounts.golf = 0;
});

const CASES: [Sport, keyof typeof mockMounts][] = [
  ["football", "football"],
  ["futsal", "football"],
  ["basketball", "basket"],
  ["tennis", "tennis"],
  ["padel", "tennis"],
];

describe.each([true, false])("playing screen %s", (playOn) => {
  test.each(CASES)("%s: its watch link once, no other", async (sport, key) => {
    mockPlayOn = playOn;
    mockSport = sport;
    const view = await render(<FreeRunCard running track={track} onStop={jest.fn()} />);
    expect(mockMounts).toEqual({
      football: 0,
      basket: 0,
      tennis: 0,
      golf: 0,
      [key]: 1,
    });
    await view.unmount();
    expect(mockMounts[key]).toBe(0);
  });
});
