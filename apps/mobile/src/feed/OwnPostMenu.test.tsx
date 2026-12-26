import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { answers, apiError } from "../account/testing";
import type { Activity } from "../api/activities";
import {
  forgetOwnGallery,
  NOT_IN_GALLERY,
  ownGalleryIs,
  OwnPostMenu,
  REMOVE_FROM_GALLERY,
  RETRY_AFTER_MS,
  SHOW_IN_GALLERY,
  SOON_IN_GALLERY,
  WAITING_FOR_GALLERY,
} from "./OwnPostMenu";

// The «…» of one's own post (TASK-596 part C, ADR-0462; the user's choice
// of 2026-12-09): while «Public gallery» is on, mockOpened, it says how the post
// stands and takes it out or puts it back. «Edit post» first, always, with
// the gallery off too (TASK-621 part A).

// The form of «My activities», as the «…» opens it.
const mockOpened: jest.Mock = jest.fn();
jest.mock("../activities/ActivityPost", () => ({
  PostSheet: (props: Record<string, unknown>) => {
    mockOpened(props);
    return null;
  },
}));

const URL = "http://api";
const TOKEN = "the-token";
const ID = "11111111-2222-3333-4444-555555555555";
const STARTED = "2026-12-06T07:00:00Z";

afterEach(() => {
  forgetOwnGallery();
  mockOpened.mockClear();
});

function activity(id: string, startedAt: string): Activity {
  return {
    id,
    started_at: startedAt,
    place: null,
    shape: null,
    word: null,
    style: null,
    title: null,
    distance_m: 8200,
    duration_s: 2400,
    score: null,
    fidelity: null,
    source: "file",
    route_preview: null,
    track_preview: [
      [46.01, 11.3],
      [46.011, 11.3],
    ],
  };
}

async function show(fetchFn: jest.Mock, enabled = true) {
  const sessionEnded = jest.fn();
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 47, left: 0, right: 0, bottom: 34 },
      }}
    >
      <OwnPostMenu
        apiUrl={URL}
        token={TOKEN}
        drawingId={ID}
        startedAt={STARTED}
        onSessionEnded={sessionEnded}
        enabled={enabled}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SafeAreaProvider>,
  );
  return sessionEnded;
}

function asked(fetchFn: jest.Mock) {
  return fetchFn.mock.calls.map(([url, init]) => [url, init.method]);
}

test("the approved words", () => {
  expect([REMOVE_FROM_GALLERY, SHOW_IN_GALLERY, WAITING_FOR_GALLERY]).toEqual([
    "Remove from gallery",
    "Show in gallery",
    "Waiting to be checked for the gallery",
  ]);
  expect(NOT_IN_GALLERY).toBe("This post is not in the gallery.");
  expect(SOON_IN_GALLERY).toBe("Shows in the gallery 24 hours after the activity.");
});

/** The «…» mockOpened has «Edit post» and nothing of the gallery. */
async function onlyEdit() {
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  expect(await screen.findByRole("button", { name: "Edit post" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: SHOW_IN_GALLERY })).toBeNull();
  expect(screen.queryByRole("button", { name: REMOVE_FROM_GALLERY })).toBeNull();
  expect(screen.queryByText(NOT_IN_GALLERY)).toBeNull();
}

test("while the gallery is not online: «Edit post» only, nothing asked", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: { gallery: true } });
  await show(fetchFn, false);
  await onlyEdit();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("with «Public gallery» off: «Edit post» only", async () => {
  const off: jest.Mock = answers({ status: 200, body: { gallery: false } });
  await show(off);
  await waitFor(() => expect(off).toHaveBeenCalledTimes(1));
  await onlyEdit();
  expect(off).toHaveBeenCalledTimes(1);
});

test("on an API without the gallery: «Edit post» only, nothing asked again", async () => {
  const before: jest.Mock = answers({
    status: 404,
    body: apiError("http_error", "Not Found"),
  });
  await show(before);
  await waitFor(() => expect(before).toHaveBeenCalledTimes(1));
  await onlyEdit();
  expect(before).toHaveBeenCalledTimes(1);
});

test("a read that did not come is asked again later, not at every post", async () => {
  let now = 1_000_000;
  const clock = jest.spyOn(Date, "now").mockImplementation(() => now);
  try {
    const fetchFn: jest.Mock = answers(new Error("offline"), {
      status: 200,
      body: { gallery: true },
    });
    await show(fetchFn);
    await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
    await screen.unmount();
    // Another post of one's own right away: nothing asked.
    await show(fetchFn);
    expect(fetchFn).toHaveBeenCalledTimes(1);
    await screen.unmount();
    // A minute later the next one asks.
    now += RETRY_AFTER_MS;
    await show(fetchFn);
    await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  } finally {
    clock.mockRestore();
  }
});

test("on: the «…» takes the post out and puts it back", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: "in" } },
    { status: 200, body: { gallery: "out" } },
    { status: 200, body: { gallery: "in" } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await fireEvent.press(
    await screen.findByRole("button", { name: REMOVE_FROM_GALLERY }),
  );
  await fireEvent.press(await screen.findByRole("button", { name: SHOW_IN_GALLERY }));
  expect(
    await screen.findByRole("button", { name: REMOVE_FROM_GALLERY }),
  ).toBeOnTheScreen();
  expect(asked(fetchFn)).toEqual([
    [`${URL}/me/gallery`, "GET"],
    [`${URL}/drawings/${ID}/gallery`, "GET"],
    [`${URL}/drawings/${ID}/gallery`, "PUT"],
    [`${URL}/drawings/${ID}/gallery`, "PUT"],
  ]);
  expect(fetchFn.mock.calls.slice(2).map(([, init]) => JSON.parse(init.body))).toEqual([
    { in_gallery: false },
    { in_gallery: true },
  ]);
});

test("a post waiting to be looked at says so, and can still be taken out", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: "waiting" } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  expect(await screen.findByText(WAITING_FOR_GALLERY)).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: REMOVE_FROM_GALLERY })).toBeOnTheScreen();
});

test("a post let in shows 24 hours after its activity, and can be taken out before", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: "soon" } },
    { status: 200, body: { gallery: "out" } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  expect(await screen.findByText(SOON_IN_GALLERY)).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: REMOVE_FROM_GALLERY }));
  expect(
    await screen.findByRole("button", { name: SHOW_IN_GALLERY }),
  ).toBeOnTheScreen();
  expect(fetchFn.mock.calls[2][1].body).toBe(JSON.stringify({ in_gallery: false }));
});

test("a state this app does not know is not shown as one, and nothing breaks", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: true } },
    { status: 200, body: { gallery: "later_on" } },
  );
  await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(2));
  expect(screen.queryByRole("button", { name: SHOW_IN_GALLERY })).toBeNull();
  expect(screen.queryByRole("button", { name: REMOVE_FROM_GALLERY })).toBeNull();
  expect(screen.queryByText(SOON_IN_GALLERY)).toBeNull();
  expect(screen.getByTestId("own-post-menu")).toBeOnTheScreen();
});

test.each([null, "kept_out"])(
  "a post the gallery cannot show, or left out (%s), says it is not there",
  async (gallery) => {
    const fetchFn: jest.Mock = answers(
      { status: 200, body: { gallery: true } },
      { status: 200, body: { gallery } },
    );
    await show(fetchFn);
    await fireEvent.press(await screen.findByTestId("own-post-menu"));
    expect(await screen.findByText(NOT_IN_GALLERY)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: SHOW_IN_GALLERY })).toBeNull();
    expect(screen.queryByRole("button", { name: REMOVE_FROM_GALLERY })).toBeNull();
  },
);

test("turned on in «Settings», the gallery's choices come at once", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: false } },
    { status: 200, body: { gallery: "in" } },
  );
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalledTimes(1));
  await act(async () => ownGalleryIs(TOKEN, true));
  await fireEvent.press(screen.getByTestId("own-post-menu"));
  expect(
    await screen.findByRole("button", { name: REMOVE_FROM_GALLERY }),
  ).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: "Edit post" })).toBeOnTheScreen();
  // «Public gallery» asked of the API once for the session.
  expect(asked(fetchFn)).toEqual([
    [`${URL}/me/gallery`, "GET"],
    [`${URL}/drawings/${ID}/gallery`, "GET"],
  ]);
});

test("a session that ended is told", async () => {
  const fetchFn: jest.Mock = answers(
    { status: 200, body: { gallery: true } },
    { status: 401, body: apiError("not_signed_in", "Sign in again.") },
  );
  const sessionEnded = await show(fetchFn);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
});

// --- «Edit post» (TASK-621 part A) ---

test("«Edit post» finds the post's activity and opens its form", async () => {
  const fetchFn: jest.Mock = answers({
    status: 200,
    body: {
      activities: [
        activity("later", "2026-12-07T09:00:00Z"),
        activity("the-run", STARTED),
      ],
      next: null,
      total: 2,
    },
  });
  await show(fetchFn, false);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit post" }));
  await waitFor(() => expect(mockOpened).toHaveBeenCalled());
  expect(mockOpened.mock.lastCall[0]).toMatchObject({
    visible: true,
    activityKey: "the-run",
    inFeed: true,
    imported: true,
    track: [
      [46.01, 11.3],
      [46.011, 11.3],
    ],
  });
  expect(asked(fetchFn)).toEqual([[`${URL}/me/activities?limit=50`, "GET"]]);
  // The «…»'s own sheet went down.
  expect(screen.queryByRole("button", { name: "Edit post" })).toBeNull();
});

test("an activity not found says so, and opens nothing", async () => {
  const fetchFn: jest.Mock = answers({
    status: 200,
    body: {
      activities: [activity("older", "2026-12-01T07:00:00Z")],
      next: "more",
      total: 40,
    },
  });
  await show(fetchFn, false);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit post" }));
  expect(await screen.findByText("Something went wrong.")).toBeOnTheScreen();
  expect(mockOpened).not.toHaveBeenCalled();
  // The page went past the post's day: no next page asked.
  expect(fetchFn).toHaveBeenCalledTimes(1);
});

test("a session that ended while finding the activity is told", async () => {
  const fetchFn: jest.Mock = answers({
    status: 401,
    body: apiError("not_signed_in", "Sign in again."),
  });
  const sessionEnded = await show(fetchFn, false);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit post" }));
  await waitFor(() => expect(sessionEnded).toHaveBeenCalledWith(TOKEN));
  expect(mockOpened).not.toHaveBeenCalled();
});

test("two activities of the post's moment: no form opened", async () => {
  const fetchFn: jest.Mock = answers({
    status: 200,
    body: {
      activities: [activity("one", STARTED), activity("two", STARTED)],
      next: null,
      total: 2,
    },
  });
  await show(fetchFn, false);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await fireEvent.press(await screen.findByRole("button", { name: "Edit post" }));
  expect(await screen.findByText("Something went wrong.")).toBeOnTheScreen();
  expect(mockOpened).not.toHaveBeenCalled();
});

test("nothing is asked for «Edit post» until it is tapped", async () => {
  const fetchFn: jest.Mock = answers();
  await show(fetchFn, false);
  await fireEvent.press(await screen.findByTestId("own-post-menu"));
  await screen.findByRole("button", { name: "Edit post" });
  expect(fetchFn).not.toHaveBeenCalled();
});
