/**
 * «Sharing live» on Android (TASK-720): the system's alert shows three
 * buttons there, and the menu has five. Every choice is shown, «Stop
 * sharing» among them, and it stops the live.
 */
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Alert, type AlertButton, Platform } from "react-native";

import { answers } from "../account/testing";
import { resetAsked } from "../ui/askChoices";
import { ChoicesHost } from "../ui/ChoicesHost";
import { sharingMenu } from "./LiveShareButton";
import { liveShareStatus, resetLiveShare, startLiveShare } from "./liveShareStore";

const API = "http://api";
const CREATED = {
  status: 201,
  body: {
    id: "s1",
    url: "https://getmuw.app/live/#AbCdEfGhIjKlMnOpQrStUv",
    expires_at: "2026-11-10T07:00:00Z",
  },
};
const LIVE = {
  status: 200,
  body: { id: "s1", status: "live", expires_at: "2026-11-10T07:00:00Z" },
};
const realOS = Platform.OS;
let alert: jest.SpyInstance;

beforeEach(() => {
  resetLiveShare();
  Platform.OS = "android";
  alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
});

afterEach(async () => {
  await act(async () => resetAsked());
  resetLiveShare();
  Platform.OS = realOS;
  jest.restoreAllMocks();
});

async function sharing(fetchFn: ReturnType<typeof answers>) {
  await startLiveShare(
    {
      baseUrl: API,
      token: "tok",
      fetchFn: fetchFn as unknown as typeof fetch,
      key: null,
    },
    "running",
  );
  expect(liveShareStatus().kind).toBe("sharing");
}

test("every choice of the menu is shown, the system's alert is not asked", async () => {
  await render(<ChoicesHost />);
  await act(async () => sharingMenu(() => {}));
  expect(alert).not.toHaveBeenCalled();
  expect(screen.getByRole("header", { name: "Sharing live" })).toBeOnTheScreen();
  for (const name of [
    "Send in MuW",
    "Live in the Feed",
    "Share link",
    "Stop sharing",
    "Keep sharing",
  ]) {
    expect(screen.getByRole("button", { name })).toBeOnTheScreen();
  }
});

test("«Stop sharing» asks, then stops the live", async () => {
  const fetchFn = answers(CREATED, LIVE, { status: 204 });
  await sharing(fetchFn);
  await render(<ChoicesHost />);
  await act(async () => sharingMenu(() => {}));
  await fireEvent.press(screen.getByRole("button", { name: "Stop sharing" }));
  // The question before the stop has two buttons: the system's alert.
  expect(alert).toHaveBeenCalledTimes(1);
  const [title, , asked] = alert.mock.calls[0];
  expect(title).toBe("Stop sharing?");
  const stop = (asked as AlertButton[]).find((one) => one.text === "Stop sharing");
  await act(async () => stop?.onPress?.());
  const stopped = fetchFn.mock.calls.find(([, init]) => init?.method === "DELETE");
  expect(stopped?.[0]).toBe(`${API}/me/live-shares/s1`);
  expect(liveShareStatus()).toEqual({ kind: "off" });
});

test("«Keep sharing», the back button's choice too, stops nothing", async () => {
  const fetchFn = answers(CREATED, LIVE);
  await sharing(fetchFn);
  await render(<ChoicesHost />);
  await act(async () => sharingMenu(() => {}));
  await fireEvent.press(screen.getByRole("button", { name: "Keep sharing" }));
  expect(alert).not.toHaveBeenCalled();
  expect(liveShareStatus().kind).toBe("sharing");
  expect(screen.queryByRole("header", { name: "Sharing live" })).toBeNull();
});

test("«Send in MuW» does what the menu was given", async () => {
  const onSend = jest.fn();
  await render(<ChoicesHost />);
  await act(async () => sharingMenu(onSend));
  await fireEvent.press(screen.getByRole("button", { name: "Send in MuW" }));
  expect(onSend).toHaveBeenCalledTimes(1);
});
