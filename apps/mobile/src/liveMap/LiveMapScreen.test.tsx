/**
 * The Live map's screen (TASK-592 part D): the box the map shows asked to
 * the API and its people sent to the map; the capsule with how many, or
 * that nobody is out; a tap on somebody opens their card and marks them on
 * the map, a tap elsewhere closes it; «Watch live» opens the live over the
 * map; the button at the top right opens the choice of who sees one;
 * «Invite» (part E4b) opens its form, whose map never starts at the other.
 */
import messages from "@shaperoute/shared-types/fixtures/message-outing.json";
import liveMap from "@shaperoute/shared-types/fixtures/live-map.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LiveMapView, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { answers } from "../account/testing";
import { capsuleText, LiveMapPage } from "./LiveMapScreen";
import { MOVE_GAP_MS, VIEW_EVERY_MS } from "./useLiveMap";

jest.mock("expo-location", () => ({
  getForegroundPermissionsAsync: jest.fn(async () => ({ granted: true })),
  getLastKnownPositionAsync: jest.fn(async () => ({
    coords: { latitude: 46.07, longitude: 11.12 },
  })),
}));
jest.mock("react-native-webview");
jest.mock("../liveShare/LiveViewScreen", () => ({
  LiveViewScreen: ({
    shareId,
    name,
    cheerTo,
  }: {
    shareId: string;
    name: string;
    cheerTo?: string;
  }) => {
    const { Text } = jest.requireActual("react-native");
    return <Text>{`watching ${name} ${shareId} cheering ${cheerTo}`}</Text>;
  },
}));

const { injectJavaScript } =
  jest.requireMock<typeof import("../../__mocks__/react-native-webview")>(
    "react-native-webview",
  );

const API = "http://api";
const SESSION = session as Session;
const VIEW = liveMap as LiveMapView;
const [ADA, GRACE] = VIEW.dots;
const BOX = { south: 45.95, west: 10.95, north: 46.15, east: 11.25, zoom: 11 };
const NOBODY = { dots: [], more: false };
const initialMetrics = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

beforeEach(() => {
  injectJavaScript.mockClear();
  jest.useFakeTimers();
});

afterEach(() => {
  jest.useRealTimers();
});

async function show(fetchFn: jest.Mock, messages = true) {
  const taps = { close: jest.fn(), profile: jest.fn(), message: jest.fn() };
  await render(
    <SafeAreaProvider initialMetrics={initialMetrics}>
      <LiveMapPage
        apiUrl={API}
        token={SESSION.token}
        account={{
          state: { status: "signedIn", session: SESSION },
          sessionEnded: () => {},
        }}
        onClose={taps.close}
        onProfile={taps.profile}
        onMessage={messages ? taps.message : undefined}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </SafeAreaProvider>,
  );
  return taps;
}

async function tellMap(message: unknown) {
  const holder = screen.getByLabelText("Live map");
  await fireEvent(holder.children[0] as never, "message", {
    nativeEvent: { data: JSON.stringify(message) },
  });
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
}

function sent(call: string): string[] {
  return injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => script.includes(`window.liveMap.${call}(`));
}

test("what the capsule says", () => {
  expect(capsuleText(3, true, false, false)).toBe("3 live now");
  expect(capsuleText(200, true, false, true)).toBe("200+ live now");
  expect(capsuleText(0, true, false, false)).toBe("Nobody is out right now");
  // Before the first answer nothing is known; without network neither.
  expect(capsuleText(0, false, false, false)).toBeNull();
  expect(capsuleText(0, true, true, false)).toBe(
    "No connection. Try again when you are online.",
  );
  // People still shown from a moment ago are counted as they are.
  expect(capsuleText(2, true, true, false)).toBe("2 live now");
});

test("the box the map shows is asked, its people go to the map, the capsule counts them", async () => {
  const fetchFn = answers({ status: 200, body: VIEW });
  await show(fetchFn);
  expect(fetchFn).not.toHaveBeenCalled();
  expect(screen.queryByTestId("live-map-capsule")).toBeNull();
  await tellMap({ type: "ready" });
  // Where the phone last was, without asking for it.
  expect(sent("center").at(-1)).toContain("window.liveMap.center(46.07, 11.12,");
  await tellMap({ type: "box", ...BOX });
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(fetchFn.mock.calls[0][0]).toBe(
    `${API}/live-map?south=45.95&west=10.95&north=46.15&east=11.25`,
  );
  expect(fetchFn.mock.calls[0][1]).toMatchObject({
    headers: { Authorization: `Bearer ${SESSION.token}` },
  });
  expect(screen.getByText("2 live now")).toBeOnTheScreen();
  const last = sent("setDots").at(-1)!;
  expect(last).toContain(`"id":"${ADA.person.public_id}"`);
  expect(last).toContain(`"id":"${GRACE.person.public_id}"`);
  // The place of who one does not follow goes as the server sent it.
  expect(last).toContain(`[${GRACE.lon},${GRACE.lat}]`);
});

test("an empty box says that nobody is out", async () => {
  const fetchFn = answers({ status: 200, body: NOBODY });
  await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  expect(screen.getByText("Nobody is out right now")).toBeOnTheScreen();
});

test("a tap on who one follows opens their card and marks them; «Watch live» opens the live", async () => {
  const fetchFn = answers({ status: 200, body: VIEW });
  const taps = await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  expect(screen.queryByTestId("live-map-card")).toBeNull();
  await tellMap({ type: "dot", id: ADA.person.public_id });
  expect(screen.getByRole("header", { name: "Ada_runs" })).toBeOnTheScreen();
  expect(sent("select").at(-1)).toContain(
    `window.liveMap.select("${ADA.person.public_id}")`,
  );
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Watch live" }));
  // The live, with «Cheer» to the same person.
  expect(
    screen.getByText(
      `watching Ada_runs ${ADA.share_id} cheering ${ADA.person.public_id}`,
    ),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Message" }));
  expect(taps.message).toHaveBeenCalledWith(ADA.person);
  await fireEvent.press(screen.getByRole("button", { name: "Profile" }));
  expect(taps.profile).toHaveBeenCalledWith(ADA.person);
  // A tap elsewhere: the card goes, nobody is marked.
  await tellMap({ type: "away" });
  expect(screen.queryByTestId("live-map-card")).toBeNull();
  expect(sent("select").at(-1)).toContain("window.liveMap.select(null)");
});

test("anybody else: an approximate position, and no way to their live", async () => {
  const fetchFn = answers({ status: 200, body: VIEW });
  await show(fetchFn, false);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "dot", id: GRACE.person.public_id });
  expect(screen.getByText("Approximate position")).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Watch live" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Message" })).toBeNull();
  expect(screen.getByRole("button", { name: "Profile" })).toBeOnTheScreen();
  // A stranger may be cheered too (the user's choice 6).
  expect(screen.getByRole("button", { name: "Cheer" })).toBeOnTheScreen();
});

test("somebody whose live ended leaves the map and their card closes", async () => {
  const fetchFn = answers(
    { status: 200, body: VIEW },
    { status: 200, body: { dots: [GRACE], more: false } },
  );
  // Without messages: the only requests are the map's.
  await show(fetchFn, false);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "dot", id: ADA.person.public_id });
  expect(screen.getByTestId("live-map-card")).toBeOnTheScreen();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(VIEW_EVERY_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(screen.queryByTestId("live-map-card")).toBeNull();
  expect(screen.getByText("1 live now")).toBeOnTheScreen();
  expect(sent("select").at(-1)).toContain("window.liveMap.select(null)");
});

test("a map that moves asks its new box, not more often than the gap", async () => {
  const fetchFn = answers({ status: 200, body: VIEW }, { status: 200, body: NOBODY });
  await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "box", ...BOX, south: 44, north: 44.2 });
  expect(fetchFn).toHaveBeenCalledTimes(1);
  await act(async () => {
    await jest.advanceTimersByTimeAsync(MOVE_GAP_MS);
  });
  expect(fetchFn).toHaveBeenCalledTimes(2);
  expect(fetchFn.mock.calls[1][0]).toContain("south=44&");
});

test("the button at the top right opens «Who can see me on the Live map»", async () => {
  const fetchFn = jest.fn(async (url: string, _init?: RequestInit) =>
    url.endsWith("/me/live-map")
      ? Response.json({ audience: "nobody", adult_confirmed: false })
      : Response.json(VIEW),
  );
  await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "dot", id: ADA.person.public_id });
  await fireEvent.press(
    screen.getByRole("button", { name: "Who can see me on the Live map" }),
  );
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  // The choice takes the card's place, open from the start.
  expect(screen.queryByTestId("live-map-card")).toBeNull();
  expect(screen.getAllByRole("radio")).toHaveLength(3);
  expect(
    screen.getByTestId("live-map-audience-nobody").props.accessibilityState.checked,
  ).toBe(true);
  // A tap on the map closes it.
  await tellMap({ type: "away" });
  expect(screen.queryByRole("radio")).toBeNull();
});

/** The map, and the conversation with whoever is asked for, open. */
function mapAndChat() {
  return jest.fn(async (url: string, _init?: RequestInit) =>
    Response.json(url.includes("/conversations/") ? messages : VIEW),
  );
}

function chatsAsked(fetchFn: jest.Mock): number {
  return fetchFn.mock.calls.filter(([url]) => url.includes("/conversations/")).length;
}

test("«Invite» is asked once as the card opens, not as the map refreshes", async () => {
  const fetchFn = mapAndChat();
  await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  expect(chatsAsked(fetchFn)).toBe(0);
  await tellMap({ type: "dot", id: ADA.person.public_id });
  expect(screen.getByRole("button", { name: "Invite" })).toBeOnTheScreen();
  await act(async () => {
    await jest.advanceTimersByTimeAsync(3 * VIEW_EVERY_MS);
  });
  expect(fetchFn.mock.calls.length).toBeGreaterThan(3);
  expect(chatsAsked(fetchFn)).toBe(1);
});

test("a stranger, seen approximately, is never asked for nor invited", async () => {
  const fetchFn = mapAndChat();
  await show(fetchFn);
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "dot", id: GRACE.person.public_id });
  expect(screen.queryByRole("button", { name: "Invite" })).toBeNull();
  expect(chatsAsked(fetchFn)).toBe(0);
});

test("the form's map starts at this phone, not at who is invited", async () => {
  await show(mapAndChat());
  await tellMap({ type: "ready" });
  await tellMap({ type: "box", ...BOX });
  await tellMap({ type: "dot", id: ADA.person.public_id });
  await fireEvent.press(screen.getByRole("button", { name: "Invite" }));
  await act(async () => {
    await jest.advanceTimersByTimeAsync(0);
  });
  await fireEvent.press(screen.getByTestId("invite-meeting-point"));
  injectJavaScript.mockClear();
  await fireEvent(screen.getByTestId("map"), "message", {
    nativeEvent: { data: '{"type":"ready"}' },
  });
  const told = injectJavaScript.mock.calls
    .map(([script]: [string]) => script)
    .filter((script: string) => !script.includes("window.liveMap."))
    .join("\n");
  expect(told).toContain("46.07");
  expect(told).toContain("11.12");
  expect(told).not.toContain(String(ADA.lat));
  expect(told).not.toContain(String(ADA.lon));
});

test("«Close» closes the map", async () => {
  const taps = await show(answers());
  await fireEvent.press(screen.getByRole("button", { name: "Close" }));
  expect(taps.close).toHaveBeenCalledTimes(1);
});
