import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import {
  APP_STORE_REVIEW,
  openStorePage,
  PLAY_STORE_APP,
  PLAY_STORE_WEB,
  RATE_ON_ANDROID,
  RateMuwRow,
  showsRate,
} from "./RateMuwRow";

// «Rate MuW» in «Settings» (TASK-608): MuW's store page, only where it is
// open to everyone; on Android only once switched on.

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
  });
});

test("the store addresses are MuW's", () => {
  expect(APP_STORE_REVIEW).toBe(
    "https://apps.apple.com/app/id6820961883?action=write-review",
  );
  expect(PLAY_STORE_APP).toBe("market://details?id=app.getmuw.android");
  expect(PLAY_STORE_WEB).toBe(
    "https://play.google.com/store/apps/details?id=app.getmuw.android",
  );
});

test("Android stays off until the production promotion", () => {
  expect(RATE_ON_ANDROID).toBe(false);
  expect(showsRate("ios")).toBe(true);
  expect(showsRate("android")).toBe(false);
  expect(showsRate("android", true)).toBe(true);
  expect(showsRate("web", true)).toBe(false);
});

test("on iOS a tap opens the App Store on «Write a Review»", async () => {
  const open = jest.fn(() => Promise.resolve());
  await render(<RateMuwRow os="ios" open={open} />);
  expect(
    screen.getByTestId("row-icon-rate", { includeHiddenElements: true }),
  ).toBeTruthy();
  await act(async () => {
    fireEvent.press(screen.getByRole("button", { name: "Rate MuW" }));
  });
  expect(open.mock.calls).toEqual([[APP_STORE_REVIEW]]);
});

test("on Android, off: no row", async () => {
  await render(<RateMuwRow os="android" open={jest.fn()} />);
  expect(screen.queryByTestId("settings-rate-muw")).toBeNull();
});

test("on Android, on: the Play Store app first", async () => {
  const open = jest.fn(() => Promise.resolve());
  await render(<RateMuwRow os="android" onAndroid open={open} />);
  await act(async () => {
    fireEvent.press(screen.getByRole("button", { name: "Rate MuW" }));
  });
  expect(open.mock.calls).toEqual([[PLAY_STORE_APP]]);
});

test("without the Play Store app, the web page", async () => {
  const open = jest.fn((url: string) =>
    url.startsWith("market:") ? Promise.reject(new Error("no app")) : Promise.resolve(),
  );
  await openStorePage("android", open);
  expect(open.mock.calls).toEqual([[PLAY_STORE_APP], [PLAY_STORE_WEB]]);
});

test("a store that does not open is let go", async () => {
  const open = jest.fn(() => Promise.reject(new Error("nothing")));
  await expect(openStorePage("android", open)).resolves.toBeUndefined();
  await expect(openStorePage("ios", open)).resolves.toBeUndefined();
});

test("in Italian, the approved words", async () => {
  await act(async () => {
    saveLanguageChoice("it");
  });
  await render(<RateMuwRow os="ios" open={jest.fn()} />);
  expect(screen.getByRole("button", { name: "Valuta MuW" })).toBeTruthy();
});
