import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { saveLanguageChoice } from "../i18n/language";
import { MUW_LINK, ShareMuwRow, shareMuwMessage } from "./ShareMuwRow";

// «Share MuW» in «Settings» (TASK-608): the phone's sheet with the store's
// short line and https://getmuw.app, nothing else.

afterEach(async () => {
  await act(async () => {
    saveLanguageChoice("phone");
  });
});

test("a tap opens the sheet with the line and the link", async () => {
  const share = jest.fn(() => Promise.resolve({ action: "sharedAction" }));
  await render(<ShareMuwRow share={share} />);
  const row = screen.getByRole("button", { name: "Share MuW" });
  expect(
    screen.getByTestId("row-icon-share", { includeHiddenElements: true }),
  ).toBeTruthy();
  fireEvent.press(row);
  expect(share).toHaveBeenCalledTimes(1);
  expect(share).toHaveBeenCalledWith({
    message:
      "One app for every sport. Or draw a heart or a word as a real route near you.\nhttps://getmuw.app",
  });
});

test("a sheet that fails says nothing and breaks nothing", async () => {
  const share = jest.fn(() => Promise.reject(new Error("dismissed")));
  await render(<ShareMuwRow share={share} />);
  await act(async () => {
    fireEvent.press(screen.getByRole("button", { name: "Share MuW" }));
  });
  expect(share).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Share MuW" })).toBeTruthy();
});

test("in Italian, the approved words and the same link", async () => {
  await act(async () => {
    saveLanguageChoice("it");
  });
  await render(<ShareMuwRow share={jest.fn(() => Promise.resolve())} />);
  expect(screen.getByRole("button", { name: "Condividi MuW" })).toBeTruthy();
  expect(shareMuwMessage()).toBe(
    `Un'app per tutti gli sport. O disegna un cuore o una parola sulle strade vicine.\n${MUW_LINK}`,
  );
});
