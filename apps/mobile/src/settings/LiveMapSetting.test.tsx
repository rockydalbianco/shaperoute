import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveMapPref, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert, StyleSheet } from "react-native";

import { answers, apiError } from "../account/testing";
import * as atStart from "../liveMap/useLiveMapAtStart";
import { onLiveToEnd } from "../liveShare/liveEnds";
import {
  liveShareStatus,
  resetLiveShare,
  startLiveShare,
} from "../liveShare/liveShareStore";
import { color } from "../theme/tokens";
import {
  AUDIENCE_NAMES,
  AUDIENCE_NOTES,
  LIVE_MAP_ADULT,
  LIVE_MAP_QUESTION,
  LIVE_MAP_TITLE,
  LiveMapSetting,
} from "./LiveMapSetting";

// «Live map» in «Settings» (TASK-592 part D, ADR-0456): «Nobody» until the
// account chooses; «Everyone» only with «I am 18 or older», asked once;
// not there while the Live map is off (LIVE_MAP_ON) or on an API without it.

const URL = "http://api";
const TOKEN = (session as Session).token;
const NOBODY: LiveMapPref = { audience: "nobody", adult_confirmed: false };

afterEach(() => {
  resetLiveShare();
  jest.restoreAllMocks();
});

async function show(fetchFn: jest.Mock, enabled = true, opened = false) {
  const sessionEnded = jest.fn();
  await render(
    <LiveMapSetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded,
      }}
      enabled={enabled}
      opened={opened}
      api={{ baseUrl: URL, fetchFn, key: null }}
    />,
  );
  return sessionEnded;
}

function pref(body: LiveMapPref) {
  return { status: 200, body };
}

/** The alert's buttons, pressed by their text. */
function alertAnswers() {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  return {
    alert,
    async press(text: string) {
      const buttons = alert.mock.calls.at(-1)?.[2] ?? [];
      await act(async () => {
        buttons.find((button) => button.text === text)?.onPress?.();
      });
    },
  };
}

function sent(fetchFn: jest.Mock, call: number): unknown {
  return JSON.parse(fetchFn.mock.calls[call][1].body as string);
}

test("the approved words", () => {
  expect([LIVE_MAP_TITLE, LIVE_MAP_QUESTION, LIVE_MAP_ADULT]).toEqual([
    "Live map",
    "Who can see me on the Live map",
    "I am 18 or older",
  ]);
  expect(AUDIENCE_NAMES).toEqual({
    nobody: "Nobody",
    followers: "Followers@@live map",
    everyone: "Everyone",
  });
  expect(AUDIENCE_NOTES).toEqual({
    nobody: "You are not on the map.",
    followers:
      "Followers see where you are while you are active, on the map and in their Feed.",
    everyone: "Everyone else sees an approximate dot, never your start or finish.",
  });
});

test("the row says the choice the API keeps: «Nobody» until one is made", async () => {
  const fetchFn: jest.Mock = answers(pref(NOBODY));
  await show(fetchFn);
  const row = await screen.findByRole("button", { name: "Live map, Nobody" });
  expect(row.props.accessibilityState).toMatchObject({ expanded: false });
  expect(screen.queryByRole("radio")).toBeNull();
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/me/live-map`);
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    method: "GET",
    headers: { Authorization: `Bearer ${TOKEN}` },
  });
  // The row's sign: a dot in its ring, in a colour of the map, not read.
  const sign = screen.getByTestId("live-map-sign", { includeHiddenElements: true });
  expect(StyleSheet.flatten(sign.props.style).borderColor).toBe(color.liveMap.water);
  expect(sign.props.accessibilityElementsHidden).toBe(true);
});

test("open, the three choices with what each means; «Followers» is kept by the API", async () => {
  const fetchFn: jest.Mock = answers(
    pref(NOBODY),
    pref({ audience: "followers", adult_confirmed: false }),
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("live-map-setting"));
  expect(screen.getByText("Who can see me on the Live map")).toBeOnTheScreen();
  const choices = screen.getAllByRole("radio");
  expect(choices.map((one) => one.props.accessibilityLabel)).toEqual([
    "Nobody. You are not on the map.",
    "Followers. Followers see where you are while you are active, on the map and in their Feed.",
    "Everyone. Everyone else sees an approximate dot, never your start or finish.",
  ]);
  expect(choices.map((one) => one.props.accessibilityState.checked)).toEqual([
    true,
    false,
    false,
  ]);
  await fireEvent.press(screen.getByTestId("live-map-audience-followers"));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Live map, Followers" }),
    ).toBeOnTheScreen(),
  );
  expect(fetchFn.mock.calls[1][0]).toBe(`${URL}/me/live-map`);
  expect(fetchFn.mock.calls[1][1]).toMatchObject({ method: "PUT" });
  expect(sent(fetchFn, 1)).toEqual({ audience: "followers" });
  expect(
    screen.getByTestId("live-map-audience-followers").props.accessibilityState.checked,
  ).toBe(true);
});

test("«Everyone» asks «I am 18 or older» the first time; Cancel changes nothing", async () => {
  const { alert, press } = alertAnswers();
  const fetchFn: jest.Mock = answers(
    pref(NOBODY),
    pref({ audience: "everyone", adult_confirmed: true }),
  );
  await show(fetchFn, true, true);
  await fireEvent.press(await screen.findByTestId("live-map-audience-everyone"));
  expect(alert).toHaveBeenCalledWith(
    "Who can see me on the Live map",
    "Everyone else sees an approximate dot, never your start or finish.",
    expect.any(Array),
  );
  await press("Cancel");
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await fireEvent.press(screen.getByTestId("live-map-audience-everyone"));
  await press("I am 18 or older");
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Live map, Everyone" }),
    ).toBeOnTheScreen(),
  );
  expect(sent(fetchFn, 1)).toEqual({ audience: "everyone", adult: true });
});

test("who said it already is not asked again", async () => {
  const { alert } = alertAnswers();
  const fetchFn: jest.Mock = answers(
    pref({ audience: "followers", adult_confirmed: true }),
    pref({ audience: "everyone", adult_confirmed: true }),
    pref({ audience: "nobody", adult_confirmed: true }),
  );
  await show(fetchFn, true, true);
  await fireEvent.press(await screen.findByTestId("live-map-audience-everyone"));
  await waitFor(() =>
    expect(
      screen.getByRole("button", { name: "Live map, Everyone" }),
    ).toBeOnTheScreen(),
  );
  expect(alert).not.toHaveBeenCalled();
  expect(sent(fetchFn, 1)).toEqual({ audience: "everyone" });
  // Back to «Nobody» in one tap.
  await fireEvent.press(screen.getByTestId("live-map-audience-nobody"));
  await waitFor(() =>
    expect(screen.getByRole("button", { name: "Live map, Nobody" })).toBeOnTheScreen(),
  );
  expect(sent(fetchFn, 2)).toEqual({ audience: "nobody" });
});

test("the choice already made asks nothing", async () => {
  const fetchFn: jest.Mock = answers(pref(NOBODY));
  await show(fetchFn, true, true);
  await fireEvent.press(await screen.findByTestId("live-map-audience-nobody"));
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a choice the API did not keep stays as it was, and says why", async () => {
  const fetchFn: jest.Mock = answers(pref(NOBODY), new Error("offline"));
  await show(fetchFn, true, true);
  await fireEvent.press(await screen.findByTestId("live-map-audience-followers"));
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(
    await screen.findByText(/No connection\. Check the network and try again\./),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Live map, Nobody" })).toBeOnTheScreen();
});

test("«Nobody» during an activity stops the live the app made for the map, from the phone too", async () => {
  // Saved: the app's own stops, one's own goes on. Not saved, or another
  // choice: nothing changes.
  for (const [forMap, choice, saved, on] of [
    [true, "nobody", true, "off"],
    [false, "nobody", true, "sharing"],
    [true, "nobody", false, "sharing"],
    [true, "followers", true, "sharing"],
  ] as const) {
    const lives = jest.fn(async (url: string, init?: RequestInit) =>
      init?.method === "DELETE"
        ? new Response(null, { status: 204 })
        : Response.json({ id: "s1", url: null, status: "live", expires_at: "" }),
    );
    const api = { baseUrl: URL, token: TOKEN, fetchFn: lives as never, key: null };
    await act(async () => {
      await startLiveShare(api, "running", null, { link: false, forMap });
    });
    const fetchFn: jest.Mock = answers(
      pref({ audience: "everyone", adult_confirmed: true }),
      saved ? pref({ audience: choice, adult_confirmed: true }) : { status: 503 },
    );
    await show(fetchFn, true, true);
    // And one the phone never heard of is looked for at once.
    const looked = jest.fn();
    const stop = onLiveToEnd(looked);
    await fireEvent.press(await screen.findByTestId(`live-map-audience-${choice}`));
    expect(looked).toHaveBeenCalledTimes(saved && choice === "nobody" ? 1 : 0);
    stop();
    await act(async () => {});
    expect(liveShareStatus().kind).toBe(on);
    const gone = lives.mock.calls.filter(([, init]) => init?.method === "DELETE");
    expect(gone.map(([url]) => url)).toEqual(
      on === "off" ? [`${URL}/me/live-shares/s1`] : [],
    );
    resetLiveShare();
    await screen.unmount();
  }
});

test("another choice in the place of «Nobody», saved: the activity under way goes on the map", async () => {
  for (const [was, saved, joins] of [
    ["nobody", true, 1],
    // Not saved; or already on it, seen by others from now on.
    ["nobody", false, 0],
    ["everyone", true, 0],
  ] as const) {
    const joined = jest.spyOn(atStart, "joinMapNow").mockImplementation(() => {});
    const fetchFn: jest.Mock = answers(
      pref({ audience: was, adult_confirmed: true }),
      saved ? pref({ audience: "followers", adult_confirmed: true }) : { status: 503 },
    );
    await show(fetchFn, true, true);
    await fireEvent.press(await screen.findByTestId("live-map-audience-followers"));
    await act(async () => {});
    expect(joined).toHaveBeenCalledTimes(joins);
    joined.mockRestore();
    await screen.unmount();
  }
});

test("not there while the Live map is off: nothing is asked", async () => {
  const fetchFn: jest.Mock = answers();
  await show(fetchFn, false);
  expect(screen.queryByTestId("live-map-setting")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("off unless told otherwise (LIVE_MAP_ON)", async () => {
  const fetchFn: jest.Mock = answers();
  await render(
    <LiveMapSetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded: () => {},
      }}
      api={{ baseUrl: URL, fetchFn, key: null }}
    />,
  );
  expect(screen.queryByTestId("live-map-setting")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("not there on an API without the Live map", async () => {
  const fetchFn: jest.Mock = answers({
    status: 404,
    body: apiError("http_error", "Not Found"),
  });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  expect(screen.queryByTestId("live-map-setting")).toBeNull();
});

test("a session that ended is told", async () => {
  const fetchFn: jest.Mock = answers({
    status: 401,
    body: apiError("not_signed_in", "Sign in again."),
  });
  const sessionEnded = await show(fetchFn);
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
});

// «Mute cheers» under the choices (TASK-592 part E2): every activity's
// cheers silent, with what it means; off until chosen.

async function showWithCheers(fetchFn: jest.Mock) {
  await render(
    <LiveMapSetting
      account={{
        state: { status: "signedIn", session: session as Session },
        sessionEnded: () => {},
      }}
      enabled
      opened
      cheers
      api={{ baseUrl: URL, fetchFn, key: null }}
    />,
  );
}

test("«Mute cheers» is read when the choices open, and kept by the API", async () => {
  const fetchFn: jest.Mock = answers(
    pref(NOBODY),
    { status: 200, body: { muted: false } },
    { status: 200, body: { muted: true } },
  );
  await showWithCheers(fetchFn);
  const mute = await screen.findByRole("switch", { name: "Mute cheers" });
  expect(mute.props.accessibilityState).toMatchObject({ checked: false });
  expect(
    screen.getByText(
      "No alerts while you are active. At the end you see how many cheered you on.",
    ),
  ).toBeOnTheScreen();
  await act(async () => {
    fireEvent.press(mute);
  });
  await waitFor(() =>
    expect(
      screen.getByRole("switch", { name: "Mute cheers" }).props.accessibilityState,
    ).toMatchObject({ checked: true }),
  );
  expect(fetchFn.mock.calls[1][0]).toBe(`${URL}/me/live-cheers`);
  expect(fetchFn.mock.calls[2][1].method).toBe("PUT");
  expect(sent(fetchFn, 2)).toEqual({ muted: true });
});

test("«Mute cheers» not kept says why and stays as it was", async () => {
  const fetchFn: jest.Mock = answers(
    pref(NOBODY),
    { status: 200, body: { muted: false } },
    new TypeError("offline"),
  );
  await showWithCheers(fetchFn);
  await act(async () => {
    fireEvent.press(await screen.findByRole("switch", { name: "Mute cheers" }));
  });
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(3));
  expect(
    screen.getByRole("switch", { name: "Mute cheers" }).props.accessibilityState,
  ).toMatchObject({ checked: false });
  expect(screen.getByText(/No connection/)).toBeOnTheScreen();
});
