/**
 * «Photo» and «Sticker» inside the share editor (TASK-525, ADR-0422; inside
 * since TASK-529 part B2): one's own run, a line to draw and an account
 * whose name goes on them. The photo is chosen or taken, the line coloured,
 * thickened, moved and sized on it; nothing of either reaches the server.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LatLon, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import * as Sharing from "expo-sharing";
import type { ReactNode } from "react";
import { StyleSheet } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { ActivitiesContext, useActivitiesDoor } from "../activities/activitiesDoor";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { pickDrawingPhoto, type PickedDrawingPhoto } from "../social/pickDrawingPhoto";
import { StravaContext, type StravaState } from "../strava/useStrava";
import { shareColour } from "../theme/tokens";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";
import { FIRST_PLACE, MOVE_STEP, SCALE_STEP } from "./trackPhotoFrame";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));
jest.mock("../social/pickDrawingPhoto", () => ({
  ...jest.requireActual("../social/pickDrawingPhoto"),
  pickDrawingPhoto: jest.fn(),
}));

const pick = jest.mocked(pickDrawingPhoto);
const share = jest.mocked(Sharing.shareAsync);
const available = jest.mocked(Sharing.isAvailableAsync);

const METRICS = {
  frame: { x: 0, y: 0, width: 390, height: 844 },
  insets: { top: 47, left: 0, right: 0, bottom: 34 },
};

const RUN: PostRun = {
  key: "run-1",
  title: "Heart in Trento",
  track: Array.from({ length: 21 }, (_, i): LatLon => [
    46.06 + (i * 50) / 111_195,
    11.12,
  ]),
  distanceM: 1000,
  durationMs: (5 * 60 + 30) * 1000,
};

const PICKED: PickedDrawingPhoto = {
  kind: "picked",
  base64: "AAAA",
  width: 1080,
  height: 1920,
};

const STRAVA: StravaState = {
  status: { available: false, connected: false, athlete: null },
  busy: null,
  problem: null,
  ensure: () => {},
  connect: jest.fn(),
  disconnect: () => {},
  activityOf: async () => ({
    kind: "ok",
    value: { status: "not_sent", url: null },
    http: 200,
  }),
  send: jest.fn(),
};

function door(state: AccountState): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: null,
    recount: jest.fn(),
  };
}

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };

/** The post, as the API keeps it (TASK-258): never a photo's nor a sticker's. */
const keepPost = jest.fn();
const fetchSpy = jest.fn();

function WithDoor({ children }: { children: ReactNode }) {
  const nothing = useActivitiesDoor();
  return (
    <ActivitiesContext.Provider value={{ ...nothing, keepPost }}>
      {children}
    </ActivitiesContext.Provider>
  );
}

function shown(
  state: AccountState = SIGNED_IN,
  run: PostRun = RUN,
  from: { owner?: string; first?: "photo" } = {},
) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MessagesContext.Provider value={door(state)}>
        <StravaContext.Provider value={STRAVA}>
          <WithDoor>
            <SharePost run={run} onClose={() => {}} {...from} />
          </WithDoor>
        </StravaContext.Provider>
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  pick.mockReset();
  pick.mockResolvedValue(PICKED);
  share.mockClear();
  available.mockClear();
  keepPost.mockClear();
  fetchSpy.mockReset();
  global.fetch = fetchSpy as unknown as typeof fetch;
});

/** The «Share» at the bottom of the page. */
function shareButton() {
  return screen.getByRole("button", { name: "Share" });
}

/** «Photo», a photo chosen and drawn. */
async function withPhoto() {
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  await fireEvent.press(screen.getByText("Choose a photo"));
  await fireEvent(await screen.findByTestId("track-photo-image"), "load");
}

function lineColours(testID: string): unknown[] {
  return screen
    .getAllByTestId(testID)
    .map((line) => StyleSheet.flatten(line.props.style).backgroundColor);
}

test("«Photo» asks for a photo first, from the library or the camera, with the account's name on it", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  expect(screen.getByTestId("track-photo-empty")).toBeOnTheScreen();
  expect(screen.queryByTestId("track-photo")).toBeNull();
  await fireEvent.press(screen.getByText("Take a photo"));
  await waitFor(() => expect(pick).toHaveBeenCalledWith("camera"));
  expect(await screen.findByTestId("track-photo")).toBeOnTheScreen();
  expect(screen.getByTestId("track-photo-name")).toHaveTextContent("@Runner_42");
});

test("without an account there is no name to write, and no photo nor sticker", async () => {
  await shown({ status: "signedOut", notice: null });
  expect(screen.queryByTestId("share-format-photo")).toBeNull();
  expect(screen.queryByTestId("share-format-sticker")).toBeNull();
});

test("a run without a line has no photo with it", async () => {
  await shown(SIGNED_IN, { ...RUN, track: RUN.track.slice(0, 1) });
  expect(screen.queryByTestId("share-format-photo")).toBeNull();
});

test("once the photo is drawn, «Share» hands it to the phone, and nothing reaches the server", async () => {
  await shown();
  await withPhoto();
  await fireEvent.press(shareButton());
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(screen.queryByRole("alert")).toBeNull();
  expect(keepPost).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("«Share» waits for the photo, and for it to be drawn", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  expect(shareButton()).toBeDisabled();
  await fireEvent.press(screen.getByText("Choose a photo"));
  await screen.findByTestId("track-photo");
  expect(shareButton()).toBeDisabled();
});

test("«Change photo» takes another, from the library or the camera", async () => {
  await shown();
  await withPhoto();
  await fireEvent.press(screen.getByTestId("share-tool-photo"));
  await fireEvent.press(screen.getByText("Choose a photo"));
  await waitFor(() => expect(pick).toHaveBeenCalledTimes(2));
  expect(pick).toHaveBeenLastCalledWith("library");
});

test.each([
  [
    "denied",
    "The camera is off for this app. Allow it in Settings, or choose a picture instead.",
  ],
  ["too_large", "This picture is too large. Choose a smaller one."],
  ["pick_failed", "Could not open the picture. Try again."],
] as const)("a photo %s says why", async (kind, words) => {
  pick.mockResolvedValue({ kind });
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  await fireEvent.press(screen.getByText("Choose a photo"));
  expect(await screen.findByRole("alert")).toHaveTextContent(words);
  expect(screen.queryByTestId("track-photo")).toBeNull();
});

test("a photo left unchosen says nothing", async () => {
  pick.mockResolvedValue({ kind: "cancelled" });
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  await fireEvent.press(screen.getByText("Choose a photo"));
  await waitFor(() => expect(pick).toHaveBeenCalled());
  expect(screen.queryByRole("alert")).toBeNull();
});

test("a picture that did not go says why", async () => {
  await shown();
  await withPhoto();
  available.mockResolvedValueOnce(false);
  await fireEvent.press(shareButton());
  expect(await screen.findByRole("alert")).toHaveTextContent(
    "This phone cannot open the share sheet.",
  );
});

test("the photo's line takes the colour, the thickness and the numbers chosen", async () => {
  await shown();
  await withPhoto();
  expect(new Set(lineColours("track-photo-line"))).toEqual(
    new Set([shareColour.yellow.vivid]),
  );
  expect(screen.getByTestId("track-photo-numbers")).toHaveTextContent("1.00 km · 5:30");

  await fireEvent.press(screen.getByTestId("share-tool-colour"));
  await fireEvent.press(screen.getByTestId("share-track-line-pink"));
  expect(new Set(lineColours("track-photo-line"))).toEqual(
    new Set([shareColour.pink.vivid]),
  );

  const before = StyleSheet.flatten(
    screen.getAllByTestId("track-photo-line")[0].props.style,
  ).height;
  await fireEvent.press(screen.getByTestId("share-tool-line"));
  await fireEvent.press(screen.getByTestId("share-thickness-thick"));
  const after = StyleSheet.flatten(
    screen.getAllByTestId("track-photo-line")[0].props.style,
  ).height;
  expect(after).toBeGreaterThan(before);

  await fireEvent.press(screen.getByTestId("share-tool-numbers"));
  await fireEvent.press(screen.getByTestId("share-number-pace"));
  expect(screen.getByTestId("track-photo-numbers")).toHaveTextContent(
    "1.00 km · 5:30 · 5:30 /km",
  );
  await fireEvent.press(screen.getByTestId("share-number-distance"));
  expect(screen.getByTestId("track-photo-numbers")).toHaveTextContent(
    "5:30 · 5:30 /km",
  );
});

test("the poster keeps its own numbers when the photo's change", async () => {
  await shown();
  await withPhoto();
  await fireEvent.press(screen.getByTestId("share-tool-numbers"));
  await fireEvent.press(screen.getByTestId("share-number-time"));
  await fireEvent.press(screen.getByTestId("share-format-poster"));
  await fireEvent.press(screen.getByTestId("share-tool-numbers"));
  expect(screen.getByTestId("share-number-time")).toBeChecked();
});

test("the line moves and grows on the photo with VoiceOver, a step at a time", async () => {
  await shown();
  await withPhoto();
  const drawing = () =>
    StyleSheet.flatten(screen.getByTestId("track-photo-drawing").props.style);
  const placement = screen.getByTestId("track-placement");
  expect(placement.props.accessibilityLabel).toBe("Move the shape");
  const first = drawing();

  await fireEvent(placement, "accessibilityAction", {
    nativeEvent: { actionName: "right" },
  });
  expect(drawing().left).toBeGreaterThan(first.left);
  expect(drawing().width).toBeCloseTo(first.width);

  await fireEvent(placement, "accessibilityAction", {
    nativeEvent: { actionName: "increment" },
  });
  expect(drawing().width).toBeCloseTo(first.width * (FIRST_PLACE.scale + SCALE_STEP));
  expect(MOVE_STEP).toBeGreaterThan(0);
});

test("«Sticker» needs no photo: it is shared at once with the line as chosen, and nothing reaches the server", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-sticker"));
  expect(screen.getByTestId("track-sticker")).toBeOnTheScreen();
  expect(
    screen.getByText("Tap Copy, then paste it on your photo in an Instagram Story."),
  ).toBeOnTheScreen();
  expect(screen.queryByTestId("share-tool-photo")).toBeNull();

  await fireEvent.press(screen.getByTestId("share-tool-colour"));
  await fireEvent.press(screen.getByTestId("share-track-line-green"));
  expect(new Set(lineColours("track-sticker-line"))).toEqual(
    new Set([shareColour.green.vivid]),
  );

  await fireEvent.press(shareButton());
  await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
  expect(pick).not.toHaveBeenCalled();
  expect(keepPost).not.toHaveBeenCalled();
  expect(fetchSpy).not.toHaveBeenCalled();
});

test("back on «Photo» the photo chosen is still there", async () => {
  await shown();
  await withPhoto();
  await fireEvent.press(screen.getByTestId("share-format-sticker"));
  await fireEvent.press(screen.getByTestId("share-format-photo"));
  expect(screen.getByTestId("track-photo")).toBeOnTheScreen();
  expect(shareButton()).toBeEnabled();
});

describe("from «Photo with track» in the Feed (TASK-529 part B4)", () => {
  it("opens on «Photo» with the whole editor on one's own post", async () => {
    await shown(SIGNED_IN, RUN, { first: "photo" });
    expect(screen.getByTestId("track-photo-empty")).toBeOnTheScreen();
    for (const format of ["poster", "photo", "sticker", "video"]) {
      expect(screen.getByTestId(`share-format-${format}`)).toBeOnTheScreen();
    }
  });

  it("offers only the photo and the sticker on another's post, with the owner's name, even signed out", async () => {
    await shown({ status: "signedOut", notice: null }, RUN, {
      owner: "Trail_Fox",
      first: "photo",
    });
    expect(screen.queryByTestId("share-format-poster")).toBeNull();
    expect(screen.queryByTestId("share-format-video")).toBeNull();
    expect(screen.getByTestId("share-format-sticker")).toBeOnTheScreen();
    // Not one's own run: nothing for Strava.
    expect(screen.queryByText("Send to Strava")).toBeNull();
    await fireEvent.press(screen.getByText("Choose a photo"));
    await fireEvent(await screen.findByTestId("track-photo-image"), "load");
    expect(screen.getByTestId("track-photo-name")).toHaveTextContent("@Trail_Fox");
    await fireEvent.press(shareButton());
    await waitFor(() => expect(share).toHaveBeenCalledTimes(1));
    expect(keepPost).not.toHaveBeenCalled();
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it("puts the owner's name on the sticker of another's post", async () => {
    await shown(SIGNED_IN, RUN, { owner: "Trail_Fox", first: "photo" });
    await fireEvent.press(screen.getByTestId("share-format-sticker"));
    expect(screen.getByTestId("track-sticker-name")).toHaveTextContent("@Trail_Fox");
  });
});
