import activities from "@shaperoute/shared-types/fixtures/activities.json";
import myDetails from "@shaperoute/shared-types/fixtures/my-drawing-details.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { MyDrawing, Session } from "@shaperoute/shared-types";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { useState } from "react";

import type { Account } from "../account/useAccount";
import type { Activity } from "../api/activities";
import { DrawingsContext, useDrawingsOf } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { ActivityPostChoice, postLabel } from "./ActivityPost";

// «Post to Feed» in the «…» of a row of «My activities» (TASK-546,
// ADR-0431): the form of the activity's post without opening it on the map,
// named for what it does: «Edit post» once others see the activity.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// The phone's documents folder, in memory.
jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const URL = "http://api";
const signedIn = session as Session;
const MINE = myDetails as MyDrawing;
const RUN = { ...activities.activities[0], id: MINE.key } as unknown as Activity;
const DRAWING = `/me/activities/${MINE.key}/drawing`;
const doors = { onOpened: jest.fn(), onBack: jest.fn() };

function account(status: "signedIn" | "signedOut"): Account {
  return {
    state:
      status === "signedIn" ? { status, session: signedIn } : { status, notice: null },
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

/** The API has the run's post as nobody else sees it, and keeps what it
 * is sent. */
function api() {
  const names: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const name = `${init?.method ?? "GET"} ${url.replace(URL, "")}`;
    names.push(name);
    if (name === `GET ${DRAWING}`) {
      return Response.json({ ...MINE, visibility: "only_me", public: false });
    }
    if (name === `PUT ${DRAWING}`) {
      const body = JSON.parse(String(init?.body)) as Record<string, unknown>;
      const { tags: _tags, ...rest } = body;
      return Response.json({
        ...MINE,
        ...rest,
        public: body.visibility === "everyone",
      });
    }
    throw new Error(`No answer for ${name}`);
  });
  return { fetchFn, names };
}

function Choice({
  fetchFn,
  status = "signedIn",
  inFeed = false,
  onClosed,
}: {
  fetchFn: jest.Mock;
  status?: "signedIn" | "signedOut";
  inFeed?: boolean;
  onClosed: () => void;
}) {
  // The same account at every render, as «Profile» hands it.
  const [account_] = useState(() => account(status));
  const door = useDrawingsOf(URL, account_, doors, { fetchFn, key: null });
  return (
    <DrawingsContext.Provider value={door}>
      <FollowsContext.Provider
        value={{ apiUrl: URL, account: account_, openProfile: jest.fn() }}
      >
        <ActivityPostChoice activity={RUN} inFeed={inFeed} onClosed={onClosed} />
      </FollowsContext.Provider>
    </DrawingsContext.Provider>
  );
}

beforeEach(() => {
  files.clear();
});

test("the form's way in is named for what it does", () => {
  expect(postLabel(false)).toBe("Post to Feed");
  expect(postLabel(true)).toBe("Edit post");
});

test("«Post to Feed» opens the form of the post, and choosing «Everyone» there sends it", async () => {
  const { fetchFn, names } = api();
  const onClosed = jest.fn();
  await render(<Choice fetchFn={fetchFn} onClosed={onClosed} />);
  expect(screen.queryByRole("header", { name: "Post to Feed" })).toBeNull();

  await fireEvent.press(screen.getByRole("button", { name: "Post to Feed" }));
  expect(screen.getByRole("header", { name: "Post to Feed" })).toBeOnTheScreen();
  // The whole form, as the card of the run has it.
  expect(await screen.findByLabelText("Title")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("radio", { name: "Everyone" }));
  await waitFor(() => expect(names).toContain(`PUT ${DRAWING}`));
  const sent = fetchFn.mock.calls.find(
    ([, init]) => (init as RequestInit | undefined)?.method === "PUT",
  );
  expect(JSON.parse(String((sent?.[1] as RequestInit).body))).toMatchObject({
    visibility: "everyone",
  });

  // «Done» closes the form, and tells the «…» it was opened from.
  expect(onClosed).not.toHaveBeenCalled();
  await fireEvent.press(screen.getByRole("button", { name: "Done" }));
  await waitFor(() => expect(screen.queryByLabelText("Title")).toBeNull());
  expect(onClosed).toHaveBeenCalledTimes(1);
});

test("on an activity that is in the Feed already it says «Edit post»", async () => {
  const { fetchFn } = api();
  await render(<Choice fetchFn={fetchFn} inFeed onClosed={jest.fn()} />);
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  await fireEvent.press(screen.getByRole("button", { name: "Edit post" }));
  expect(screen.getByRole("header", { name: "Edit post" })).toBeOnTheScreen();
});

test("without an account there is no post to make: nothing is offered", async () => {
  const { fetchFn } = api();
  await render(<Choice fetchFn={fetchFn} status="signedOut" onClosed={jest.fn()} />);
  expect(screen.queryByRole("button", { name: "Post to Feed" })).toBeNull();
  expect(screen.queryByRole("button", { name: "Edit post" })).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});
