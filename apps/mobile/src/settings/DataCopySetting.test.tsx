import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { AccountOutcome } from "../api/accounts";
import type { DataCopy } from "../api/dataCopy";
import { DataCopySetting, untilText } from "./DataCopySetting";

const signedIn = session as Session;
const API = "https://api.example.com";
const NONE: DataCopy = { state: "none", bytes: null, expires_at: null };
const PREPARING: DataCopy = { state: "preparing", bytes: null, expires_at: null };
const READY: DataCopy = {
  state: "ready",
  bytes: 19_400_000,
  expires_at: "2026-12-12T15:00:00Z",
};

function ok(value: DataCopy): AccountOutcome<DataCopy> {
  return { kind: "ok", value };
}

function apiError(code: string): AccountOutcome<DataCopy> {
  return {
    kind: "api_error",
    code,
    message: "words of the API",
    retryAfterS: null,
  } as AccountOutcome<DataCopy>;
}

async function show({
  state = jest.fn(async () => ok(NONE)),
  ask = jest.fn(async () => ok(PREPARING)),
  download = jest.fn(async () => "file:///cache/muw-data-2026-12-05.zip"),
  share = jest.fn(async () => undefined),
}: {
  state?: jest.Mock;
  ask?: jest.Mock;
  download?: jest.Mock;
  share?: jest.Mock;
} = {}) {
  const account = {
    state: { status: "signedIn" as const, session: signedIn },
    sessionEnded: jest.fn(),
  };
  await render(
    <DataCopySetting
      account={account}
      calls={{ state, ask, download, share }}
      baseUrl={API}
    />,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Download my data" }));
  return { state, ask, download, share, account };
}

test("opened, it says what the copy holds and offers to prepare one", async () => {
  const { state } = await show();
  expect(state).toHaveBeenCalledWith(API, signedIn.token, {});
  expect(
    screen.getByText(
      "A copy of everything you have on MuW: activities, photos, messages. We prepare it and let you know when it's ready.",
    ),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Prepare the copy" })).toBeOnTheScreen();
});

test("asked, it is being prepared and the push will tell", async () => {
  const { ask } = await show();
  await fireEvent.press(screen.getByRole("button", { name: "Prepare the copy" }));
  expect(ask).toHaveBeenCalledWith(API, signedIn.token, {});
  expect(
    screen.getByText(
      "We're preparing your copy. We'll send you a notification when it's ready.",
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Prepare the copy" })).toBeNull();
});

test("a second ask in a day says to try tomorrow", async () => {
  await show({ ask: jest.fn(async () => apiError("too_many_requests")) });
  await fireEvent.press(screen.getByRole("button", { name: "Prepare the copy" }));
  expect(
    screen.getByText("You can ask for one copy a day. Try again tomorrow."),
  ).toBeOnTheScreen();
});

test("ready, it gives the size and the day, and «Download» opens the share sheet", async () => {
  const { download, share } = await show({ state: jest.fn(async () => ok(READY)) });
  expect(screen.getByTestId("data-copy-ready")).toHaveTextContent(
    `Your copy is ready · 19 MB · available until ${untilText(READY.expires_at ?? "", "en")}`,
  );
  await fireEvent.press(screen.getByRole("button", { name: "Download" }));
  expect(download).toHaveBeenCalledWith(API, signedIn.token, { key: undefined });
  expect(share).toHaveBeenCalledWith("file:///cache/muw-data-2026-12-05.zip");
});

test("a download that fails says so, and nothing is shared", async () => {
  const { share } = await show({
    state: jest.fn(async () => ok(READY)),
    download: jest.fn(async () => null),
  });
  await fireEvent.press(screen.getByRole("button", { name: "Download" }));
  expect(
    screen.getByText("We couldn't download the copy. Try again."),
  ).toBeOnTheScreen();
  expect(share).not.toHaveBeenCalled();
});

test("a copy the server could not make shows the button again, with no word of it", async () => {
  // It was being prepared; the server forgot it: the state is «none».
  await show({ state: jest.fn(async () => ok(NONE)) });
  expect(screen.queryByTestId("data-copy-preparing")).toBeNull();
  expect(screen.getByRole("button", { name: "Prepare the copy" })).toBeOnTheScreen();
});

test("a session ended is handed back to the account", async () => {
  const { account } = await show({
    state: jest.fn(async () => apiError("session_expired")),
  });
  expect(account.sessionEnded).toHaveBeenCalledWith(signedIn.token);
});

test("the day is written in the app's language", () => {
  expect(untilText("2026-12-12T15:00:00Z", "it")).toBe("12 dicembre");
  expect(untilText("not a day", "it")).toBe("");
});
