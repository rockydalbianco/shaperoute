/**
 * The form of «Invite» (TASK-592 part E4b): what it sends, what may be left
 * out, who will see it, the safety line always there, and a map that never
 * opens where the other is.
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import type { LatLon } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { answers, apiError, held } from "../account/testing";
import { firstStart, withOffset } from "../groupRuns/dayTime";
import { SAFETY } from "../groupRuns/GroupRunForm";
import { InviteOutingForm, InviteOutingPage, inviteSports } from "./InviteOutingForm";

jest.mock("react-native-webview");

const NOW = new Date(2026, 11, 23, 18, 7);
const HERE: LatLon = [46.01, 11.3];
const ADA = {
  public_id: "8c1f7a52-3d4e-4b9a-9f61-2a7c0e5d9b13",
  username: "Ada_runs",
  photo: null,
};

async function show(
  fetchFn: jest.Mock = answers(),
  { activity = "hiking", here = HERE as LatLon | null, whole = false } = {},
) {
  const taps = { close: jest.fn(), sent: jest.fn() };
  // `whole`: over the map, as the app opens it.
  const Shown = whole ? InviteOutingForm : InviteOutingPage;
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <Shown
        api={{
          baseUrl: "http://api",
          token: "t",
          fetchFn: fetchFn as unknown as typeof fetch,
          key: null,
        }}
        person={ADA}
        activity={activity}
        onClose={taps.close}
        onSent={taps.sent}
        now={() => NOW}
        locate={async () => here}
      />
    </SafeAreaProvider>,
  );
  return taps;
}

/** The pin put at `lngLat` and kept. */
async function pin(lngLat: [number, number]) {
  await fireEvent.press(await screen.findByTestId("invite-meeting-point"));
  await fireEvent(screen.getByTestId("map"), "message", {
    nativeEvent: { data: JSON.stringify({ type: "centre", lngLat }) },
  });
  await fireEvent.press(screen.getByTestId("meeting-point-done"));
}

test("who will see it and the safety line are there from the start", async () => {
  await show();
  expect(
    screen.getByText("Your followers and Ada_runs will see this outing."),
  ).toBeOnTheScreen();
  expect(screen.getByTestId("invite-safety")).toHaveTextContent(SAFETY);
  expect(screen.getByTestId("invite-missing")).toHaveTextContent(
    "Still missing: Title, Meeting point",
  );
});

test("«Send invite» sends sport, title, time and point; the rest may be left out", async () => {
  const fetchFn = answers({ status: 201, body: outing });
  const taps = await show(fetchFn);
  await fireEvent.changeText(screen.getByTestId("invite-title"), " By the lake ");
  expect(screen.getByTestId("invite-send").props.accessibilityState.disabled).toBe(
    true,
  );
  await pin([11.25, 46.02]);
  await fireEvent.press(screen.getByRole("button", { name: "Send invite" }));
  await waitFor(() => expect(taps.sent).toHaveBeenCalledTimes(1));
  const [url, init] = fetchFn.mock.calls[0]!;
  expect(url).toBe(`http://api/users/${ADA.public_id}/outing-invites`);
  expect(init?.method).toBe("POST");
  // No visibility: the server decides it, one's followers and the invited.
  expect(JSON.parse(String(init?.body))).toEqual({
    activity: "hiking",
    meeting_point: [46.02, 11.25],
    title: "By the lake",
    starts_at: withOffset(firstStart(NOW)),
    destination: null,
    meeting_note: null,
    description: null,
  });
});

test("the map opens where this phone is: «Done» at once keeps that place", async () => {
  const fetchFn = answers({ status: 201, body: outing });
  const taps = await show(fetchFn);
  await fireEvent.changeText(screen.getByTestId("invite-title"), "By the lake");
  await fireEvent.press(await screen.findByTestId("invite-meeting-point"));
  await fireEvent.press(screen.getByTestId("meeting-point-done"));
  await fireEvent.press(screen.getByTestId("invite-send"));
  await waitFor(() => expect(taps.sent).toHaveBeenCalledTimes(1));
  const [, init] = fetchFn.mock.calls[0]!;
  expect(JSON.parse(String(init?.body)).meeting_point).toEqual(HERE);
});

test("a phone that does not say where it is: a city first, never a place of its own", async () => {
  await show(answers(), { here: null });
  expect(await screen.findByPlaceholderText("Find your city")).toBeOnTheScreen();
  expect(screen.queryByTestId("invite-meeting-point")).toBeNull();
  expect(screen.queryByTestId("meeting-point-map")).toBeNull();
});

test("a sport without an outing is not chosen; another is", async () => {
  await show(answers(), { activity: "gym" });
  expect(inviteSports()).not.toContain("gym");
  expect(screen.getByTestId("invite-missing")).toHaveTextContent(/Sport, Title/);
  await fireEvent.press(screen.getByTestId("invite-sport"));
  await fireEvent.press(screen.getByTestId("invite-sport-running"));
  expect(screen.getByTestId("invite-missing")).not.toHaveTextContent(/Sport/);
});

test("too many in a day: its own words, never minutes to wait; the form stays", async () => {
  const fetchFn = answers({
    status: 429,
    body: apiError("too_many_requests"),
    headers: { "Retry-After": "82800" },
  });
  const taps = await show(fetchFn);
  await fireEvent.changeText(screen.getByTestId("invite-title"), "By the lake");
  await pin([11.25, 46.02]);
  await fireEvent.press(screen.getByTestId("invite-send"));
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "You've sent too many invites in a day. Try again later.",
  );
  expect(taps.sent).not.toHaveBeenCalled();
  expect(screen.getByTestId("invite-title").props.value).toBe("By the lake");
});

test("nothing closes the form while it is sent: neither «Not now», nor «back», nor VoiceOver", async () => {
  const { fetchFn, answer } = held();
  const taps = await show(fetchFn, { whole: true });
  await fireEvent.changeText(screen.getByTestId("invite-title"), "By the lake");
  await pin([11.25, 46.02]);
  // The ways out, one after the other.
  const leave = async () => {
    await fireEvent.press(screen.getByTestId("invite-not-now"));
    await fireEvent(screen.getByTestId("invite-form"), "accessibilityEscape");
    await fireEvent(screen.getByTestId("invite-form"), "requestClose");
  };
  await fireEvent.press(screen.getByTestId("invite-send"));
  await leave();
  expect(taps.close).not.toHaveBeenCalled();
  expect(screen.getByTestId("invite-not-now").props.accessibilityState.disabled).toBe(
    true,
  );
  // It did not go: said, and each of them closes it again.
  await act(async () => answer(503));
  expect(await screen.findByRole("alert")).toBeOnTheScreen();
  expect(taps.sent).not.toHaveBeenCalled();
  await leave();
  expect(taps.close).toHaveBeenCalledTimes(3);
});
