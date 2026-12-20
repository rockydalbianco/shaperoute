import drawingDetailsPhotos from "@shaperoute/shared-types/fixtures/drawing-details-photos.json";
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  DrawingDetail,
  Session,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";

import type { AccountState } from "../account/useAccount";
import { isDrawingDetail } from "../api/drawings";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { DrawingCard } from "./DrawingCard";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// A stretching routine posted, opened by its id on the map with this card
// (TASK-466 part EB: until part EC, from wherever a drawing opens): its tile
// as in the Feed, the routine whole when tapped, «Save to my routines» on
// somebody else's; nothing of a run, never an empty line.

const signedIn: AccountState = { status: "signedIn", session: session as Session };
const ME = (session as Session).user.public_id ?? "";
const ADAM = {
  public_id: "3b9d2e10-7c4a-4f8e-a1d6-5e2f9c0b7a44",
  username: "adam.trento",
};

function door(): MessagesDoor {
  return {
    apiUrl: "http://api",
    account: { state: signedIn, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
  };
}

/** A routine posted as GET /drawings/{id} answers it to an app that says
 * `routines`: no activity, no line. */
function examplePost(author = ADAM): DrawingDetail {
  const read: unknown = {
    ...structuredClone(drawingDetailsPhotos),
    id: myPost.id,
    author: { ...structuredClone(drawingDetailsPhotos.author), ...author },
    title: null,
    description: myPost.description,
    activity: null,
    distance_m: 0,
    duration_s: 0,
    track: [],
    photos: [],
    source: "routine",
    plan: null,
    routine: structuredClone(myPost.routine) as StretchRoutinePosted,
  };
  if (!isDrawingDetail(read)) {
    throw new Error("the example post is not read");
  }
  return read;
}

async function show(drawing: DrawingDetail) {
  await render(
    <MessagesContext.Provider value={door()}>
      <DrawingCard
        drawing={drawing}
        onBack={jest.fn()}
        onStart={jest.fn()}
        onDrawAgain={jest.fn()}
        onEditDrawing={jest.fn()}
      />
    </MessagesContext.Provider>,
  );
  // The tile takes the card's width once it is laid out.
  await fireEvent(screen.getByTestId("drawing-routine"), "layout", {
    nativeEvent: { layout: { width: 358, height: 0, x: 0, y: 0 } },
  });
}

test("the card of a routine posted shows its tile, and no run's buttons", async () => {
  await show(examplePost());
  const tile = screen.getByTestId("routine-tile");
  expect(within(tile).getByText("STRETCHING ROUTINE")).toBeOnTheScreen();
  expect(within(tile).getByText("After the long run")).toBeOnTheScreen();
  // The author's line once, in the tile.
  expect(screen.getAllByText(myPost.description)).toHaveLength(1);
  expect(screen.queryByTestId("imported-mark")).toBeNull();
  // No run's distance.
  expect(screen.queryByText(/^0(\.0)? (km|mi)$/)).toBeNull();
  expect(screen.queryByText(/ · 0(\.0)? (km|mi)$/)).toBeNull();
  expect(screen.queryByRole("button", { name: "Send to a friend" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Export GPX" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Draw it near me" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit the drawing" })).toBeNull();
  expect(screen.getByRole("button", { name: "Back to the profile" })).toBeOnTheScreen();
});

test("tapped, the routine opens whole, as in the Feed", async () => {
  await show(examplePost());
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  const page = screen.getByTestId("routine-detail");
  expect(within(page).getByText("Quad stretch · 60 s each side")).toBeOnTheScreen();
  expect(within(page).getByTestId("routine-detail-start")).toBeOnTheScreen();
});

test("one's own routine posted: no «Save to my routines»", async () => {
  await show(examplePost({ public_id: ME, username: "me" }));
  await fireEvent.press(screen.getByTestId("routine-tile-open"));
  expect(screen.queryByTestId("routine-detail-save")).toBeNull();
});
