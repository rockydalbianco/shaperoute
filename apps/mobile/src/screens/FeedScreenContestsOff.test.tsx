/**
 * «Feed» with contests off, as the app ships them (TASK-578,
 * contest/contestsOn.ts): the API has a contest and the phone kept one, and
 * «Feed» shows no card, no winner, and asks the API for none. The contest
 * itself, with the switch on, is in FeedScreenContest.test.tsx.
 */
import closed from "@shaperoute/shared-types/fixtures/contest-closed.json";
import open from "@shaperoute/shared-types/fixtures/contest.json";
import page from "@shaperoute/shared-types/fixtures/feed.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Contest, Session } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import type { ReactNode } from "react";

import { keepContest } from "../contest/contestKept";
import { forgetFeed } from "../feed/useFeed";
import { DrawingsContext, useDrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { FeedScreen } from "./FeedScreen";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
// The phone's documents folder, in memory: the contest kept.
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
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

const API = "http://api";
const SESSION = session as Session;
const OPEN: Contest = { ...(open as Contest), ends_at: "2999-12-31T23:59:59Z" };
const CLOSED = closed as Contest;

let fetchSpy: jest.SpiedFunction<typeof fetch>;

function Around({ children }: { children: ReactNode }) {
  const doors = useDrawingsDoor();
  return (
    <FollowsContext.Provider
      value={{
        apiUrl: API,
        account: {
          state: { status: "signedIn", session: SESSION },
          sessionEnded: () => {},
        },
        openProfile: () => {},
      }}
    >
      <DrawingsContext.Provider value={{ ...doors, openProblem: null }}>
        {children}
      </DrawingsContext.Provider>
    </FollowsContext.Provider>
  );
}

beforeEach(() => {
  forgetFeed();
  fetchSpy = jest.spyOn(globalThis, "fetch").mockImplementation(async (input) => {
    const url = String(input);
    if (url.startsWith(`${API}/feed`)) {
      return Response.json(page);
    }
    // An API that still has a contest: the app of before would show it.
    if (url === `${API}/contests/current`) {
      return Response.json(OPEN);
    }
    return Response.json(
      { error: { code: "http_error", message: url } },
      { status: 404 },
    );
  });
});

afterEach(() => {
  fetchSpy.mockRestore();
});

test.each([
  ["open", OPEN],
  ["closed, with its winner", CLOSED],
])("a contest %s: «Feed» has no card and asks for none", async (_name, kept) => {
  keepContest({ account: SESSION.user.public_id ?? null, contest: kept });
  await render(
    <Around>
      <FeedScreen onOpen={() => {}} />
    </Around>,
  );
  // The drawings of the page are there, as always…
  expect(await screen.findByText("Sunday heart by the river")).toBeOnTheScreen();
  // …and nothing of the contest.
  expect(screen.queryByTestId("contest-card")).toBeNull();
  expect(screen.queryByTestId("winner-card")).toBeNull();
  expect(screen.queryByTestId("winner-badge")).toBeNull();
  expect(screen.queryByText(/contest|Monthly challenge|Winner/i)).toBeNull();
  const asked = fetchSpy.mock.calls.map(([url]) => String(url));
  expect(asked.filter((url) => url.includes("/contests"))).toEqual([]);
});
