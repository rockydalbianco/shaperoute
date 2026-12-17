import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, renderHook, waitFor } from "@testing-library/react-native";

import { answers } from "../account/testing";
import type { Account } from "../account/useAccount";
import { useDrawingsOf } from "./drawingsDoor";

// The link of a post the reader may not see (TASK-482 part E3, ADR-0391):
// now every post has a link, one for followers reaches who does not follow,
// one «Only me» reaches anybody. The app opens it by its id as a push does,
// the API answers its one 404, and the app says what it says today of a
// drawing that did not open — nothing of the post.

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
const ID = "0b7e5a94-6c1d-4f38-8e2a-9d4c1f6b3a57";

function account(): Account {
  return {
    state: { status: "signedIn", session: session as Session },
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

test("a link to a post the reader may not see says it is not there, and nothing more", async () => {
  const fetchFn: jest.Mock = answers({
    status: 404,
    body: { error: { code: "http_error", message: "No drawing with this id." } },
  });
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
    door.current.open({ id: ID });
  });
  await waitFor(() => expect(door.current.opening).toBeNull());
  expect(fetchFn.mock.calls[0][0]).toBe(`${URL}/drawings/${ID}`);
  expect(door.current.openProblem).toBe("This drawing is no longer public.");
  expect(door.current.opened).toBeNull();
  expect(onOpened).not.toHaveBeenCalled();
});
