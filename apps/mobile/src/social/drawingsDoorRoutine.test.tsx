import drawingDetailsPhotos from "@shaperoute/shared-types/fixtures/drawing-details-photos.json";
import myPost from "@shaperoute/shared-types/fixtures/my-routine-post.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { answers } from "../account/testing";
import type { Account } from "../account/useAccount";
import { useDrawingsOf } from "./drawingsDoor";

// A stretching routine posted, opened by its id (TASK-466 part EC): the way
// a line of the bell, a push, the link of the post and a post in a chat all
// open it, as a cell of a profile's grid does. It comes on the map whole,
// with its routine, for DrawingCard to show its tile.

jest.mock("expo-file-system", () => {
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return false;
    }
    create(): void {}
    write(): void {}
    textSync(): string {
      return "";
    }
    delete(): void {}
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const URL = "http://api";
const signedIn = session as Session;

function account(): Account {
  return {
    state: { status: "signedIn", session: signedIn },
    busy: null,
    problem: null,
    signUp: jest.fn(),
    signIn: jest.fn(),
    signOut: jest.fn(),
    deleteAccount: jest.fn(),
    editProfile: jest.fn(),
    changeEmail: jest.fn(),
    changePhone: jest.fn(),
    changeNotifications: jest.fn(),
    clearProblem: jest.fn(),
    sessionEnded: jest.fn(),
  };
}

/** A routine posted as GET /drawings/{id} answers it to an app that says
 * `routines`: no activity, no line. */
const ROUTINE_POST = {
  ...structuredClone(drawingDetailsPhotos),
  id: myPost.id,
  title: null,
  description: myPost.description,
  activity: null,
  distance_m: 0,
  duration_s: 0,
  track: [],
  photos: [],
  source: "routine",
  plan: null,
  routine: structuredClone(myPost.routine),
};

test("a routine posted opened by its id comes on the map with its routine", async () => {
  const fetchFn: jest.Mock = answers({ status: 200, body: ROUTINE_POST });
  const onOpened = jest.fn();
  const { result: door } = await renderHook(() =>
    useDrawingsOf(
      URL,
      account(),
      { onOpened, onBack: jest.fn() },
      { fetchFn, key: null },
    ),
  );
  await act(async () => {
    door.current.open({ id: myPost.id });
  });
  await waitFor(() => expect(door.current.opened).not.toBeNull());
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/drawings/${myPost.id}`);
  expect(door.current.opened).toMatchObject({
    id: myPost.id,
    source: "routine",
    routine: { name: "After the long run" },
  });
  expect(door.current.openProblem).toBeNull();
  expect(onOpened).toHaveBeenCalledTimes(1);
});
