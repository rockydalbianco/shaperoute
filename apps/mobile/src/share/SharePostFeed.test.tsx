/**
 * «Post to Feed» in the share editor (TASK-546 part B, ADR-0431): beside
 * «Share», on one's own saved run, for the poster and the photo. The
 * picture becomes a photo of the run's post; on a run nobody else sees the
 * form of the post opens, and nothing is sent before the runner chooses.
 */
import myDetails from "@shaperoute/shared-types/fixtures/my-drawing-details.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { LatLon, MyDrawing, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { SafeAreaProvider } from "react-native-safe-area-context";
import { captureRef } from "react-native-view-shot";

import type { AccountState } from "../account/useAccount";
import { choiceOf, type DrawingChoice } from "../api/drawings";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import {
  type ChoiceShown,
  DrawingsContext,
  type PhotoShown,
  useDrawingsDoor,
} from "../social/drawingsDoor";
import type { PostRun } from "./postRun";
import { SharePost } from "./SharePost";

jest.mock("expo-file-system");
jest.mock("react-native-view-shot");
jest.mock("expo-sharing", () => ({
  isAvailableAsync: jest.fn(async () => true),
  shareAsync: jest.fn(async () => {}),
}));

const capture = jest.mocked(captureRef);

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

const SIGNED_IN: AccountState = { status: "signedIn", session: session as Session };
const SIGNED_OUT: AccountState = { status: "signedOut", notice: null };

function messages(state: AccountState): MessagesDoor {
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

/** The run's post as the API has it, seen by `visibility`. */
function known(visibility: DrawingChoice["visibility"]): ChoiceShown {
  return {
    kind: "known",
    choice: { ...choiceOf(myDetails as MyDrawing), visibility },
    waiting: false,
    photos: [],
    order: null,
  };
}

const keepPhotoOf = jest.fn((_key: string, _n: number, _base64: string) => true);
const keepOrderOf = jest.fn((_key: string, _order: readonly string[]) => true);
const choose = jest.fn(async () => ({ kind: "waiting" as const }));

/** The account's drawings: the run's post as `answer`, `places` taken. */
function Drawings({
  answer,
  places,
  children,
}: {
  answer: ChoiceShown;
  places: number[];
  children: ReactNode;
}) {
  const nothing = useDrawingsDoor();
  return (
    <DrawingsContext.Provider
      value={{
        ...nothing,
        choiceOf: async () => answer,
        photosOf: () => places.map((n) => ({ n }) as unknown as PhotoShown),
        keepPhotoOf,
        keepOrderOf,
        choose,
      }}
    >
      {children}
    </DrawingsContext.Provider>
  );
}

function shown({
  run = RUN,
  state = SIGNED_IN,
  answer = known("everyone"),
  places = [],
  owner,
}: {
  run?: PostRun;
  state?: AccountState;
  answer?: ChoiceShown;
  places?: number[];
  owner?: string;
} = {}) {
  return render(
    <SafeAreaProvider initialMetrics={METRICS}>
      <MessagesContext.Provider value={messages(state)}>
        <Drawings answer={answer} places={places}>
          <SharePost run={run} onClose={() => {}} owner={owner} />
        </Drawings>
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
}

beforeEach(() => {
  capture.mockReset();
  capture.mockResolvedValue("JPEG");
  keepPhotoOf.mockClear();
  keepOrderOf.mockClear();
  choose.mockReset();
  choose.mockResolvedValue({ kind: "waiting" });
});

test("on a run others see, «Post to Feed» makes the poster the first photo of its post", async () => {
  choose.mockResolvedValue({ kind: "saved", drawing: {} } as never);
  await shown();
  expect(screen.getByRole("button", { name: "Share" })).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));

  await waitFor(() =>
    expect(screen.getByTestId("post-to-feed-note")).toHaveTextContent(
      "Added to your post.",
    ),
  );
  expect(capture).toHaveBeenCalledTimes(1);
  expect(capture.mock.calls[0][1]).toMatchObject({ format: "jpg", result: "base64" });
  expect(keepPhotoOf).toHaveBeenCalledWith("run-1", 1, "JPEG");
  expect(keepOrderOf).toHaveBeenCalledWith("run-1", ["photo:1", "drawing"]);
  // The post as it was: it sends the photo.
  expect(choose).toHaveBeenCalledTimes(1);
  // The form of the post is not opened: who sees the run was chosen before.
  expect(screen.queryByRole("header", { name: "Post to Feed" })).toBeNull();
});

test("without a network the note says the photo waits on the phone", async () => {
  await shown();
  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));
  await waitFor(() =>
    expect(screen.getByTestId("post-to-feed-note")).toHaveTextContent(
      "Saved on the phone. Others see it when you are back online.",
    ),
  );
});

test("on a run nobody else sees, the form of the post opens and nothing is sent", async () => {
  await shown({ answer: known("only_me") });
  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));

  expect(await screen.findByRole("header", { name: "Post to Feed" })).toBeOnTheScreen();
  expect(keepPhotoOf).toHaveBeenCalledWith("run-1", 1, "JPEG");
  expect(choose).not.toHaveBeenCalled();
  expect(screen.queryByTestId("post-to-feed-note")).toBeNull();
  // Who sees it is chosen there.
  expect(await screen.findByRole("radio", { name: "Everyone" })).toBeOnTheScreen();
});

test("a post with nine photos says so, and takes no picture", async () => {
  await shown({ places: [1, 2, 3, 4, 5, 6, 7, 8, 9] });
  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));
  expect(
    await screen.findByText("Your post has 9 photos already. Remove one first."),
  ).toBeOnTheScreen();
  expect(capture).not.toHaveBeenCalled();
  expect(keepPhotoOf).not.toHaveBeenCalled();
});

test("a picture that cannot be made says so", async () => {
  capture.mockRejectedValue(new Error("no picture"));
  await shown();
  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));
  expect(
    await screen.findByText("Could not add it to your post. Try again."),
  ).toBeOnTheScreen();
  expect(keepPhotoOf).not.toHaveBeenCalled();
});

test.each([
  ["without an account", { state: SIGNED_OUT }],
  ["on a run not saved yet", { run: { ...RUN, key: null } }],
  ["on another member's post", { owner: "Trail_Fox" }],
])("no «Post to Feed» %s: «Share» alone", async (_, props) => {
  await shown(props);
  expect(screen.getByRole("button", { name: "Share" })).toBeOnTheScreen();
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
});

test("the sticker and the video have no «Post to Feed»: the poster has it back", async () => {
  await shown();
  await fireEvent.press(screen.getByTestId("share-format-sticker"));
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  await fireEvent.press(screen.getByTestId("share-format-video"));
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  await fireEvent.press(screen.getByTestId("share-format-poster"));
  expect(screen.getByRole("button", { name: "Post to Feed" })).toBeOnTheScreen();
});
