import conversationsExample from "@shaperoute/shared-types/fixtures/conversations.json";
import groupChats from "@shaperoute/shared-types/fixtures/group-chats.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, type AppStateStatus } from "react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, useMessagesOf } from "../messages/messagesDoor";
import { MessagesPage } from "./MessagesPage";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// «Messages» does not go stale under its red number (TASK-680): the app that
// comes back from behind another with the list on screen reads it again, in
// place; a pull down does too, its spinner on until everything has answered.

const URL = "http://api";
const UNREAD = "GET /me/conversations/unread";
const INBOX = "GET /me/conversations?box=inbox&with=attachments";
const CHATS = "GET /me/group-chats";
/** What a reading asks, once each. */
const EVERYTHING = [UNREAD, INBOX, CHATS].sort();

const accountIn = (state: AccountState) => ({ state, sessionEnded: jest.fn() });
const signedIn = accountIn({ status: "signedIn", session: session as Session });
const signedOut = accountIn({ status: "signedOut", notice: null });

const ADA = /^Ada_runs, new message/;
const HIKERS = /^Dolomites Saturday Hikers, new message/;

let listeners: ((next: AppStateStatus) => void)[] = [];
function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

beforeEach(() => {
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

/** The API: its answers, by call, and what it was asked. */
function fakeApi() {
  const asked: string[] = [];
  const answers: Record<string, () => Response | Promise<Response>> = {
    [UNREAD]: () => Response.json({ unread: 1, requests: 0 }),
    [INBOX]: () => Response.json(conversationsExample),
    [CHATS]: () => Response.json(groupChats),
  };
  const fetchFn = jest.fn(async (input: string, init?: RequestInit) => {
    const call = `${init?.method ?? "GET"} ${input.replace(URL, "")}`;
    asked.push(call);
    return answers[call]();
  }) as unknown as jest.Mock;
  return { fetchFn, asked, answers };
}

/** An answer on its way: `come` brings it, `getLost` is no connection. */
function onItsWay() {
  let resolve: (answer: Response) => void = () => {};
  let reject: (why: Error) => void = () => {};
  const answer = new Promise<Response>((yes, no) => {
    resolve = yes;
    reject = no;
  });
  return {
    answer: () => answer,
    come: (body: unknown) => act(async () => resolve(Response.json(body))),
    getLost: () => act(async () => reject(new TypeError("Network request failed"))),
  };
}

type PageProps = {
  fetchFn: jest.Mock;
  account?: ReturnType<typeof accountIn>;
  active?: boolean;
};

function Page({ fetchFn, account = signedIn, active = true }: PageProps) {
  // An hour between the red number's own questions: none in a test.
  const door = useMessagesOf(URL, account, { fetchFn, key: null, everyMs: 3_600_000 });
  return (
    <MessagesContext.Provider value={door}>
      <MessagesPage active={active} fetchFn={fetchFn} apiKey={null} />
    </MessagesContext.Provider>
  );
}

/** The page with its list on screen; what it asked for it is forgotten. */
async function opened() {
  const api = fakeApi();
  const page = await render(<Page fetchFn={api.fetchFn} />);
  await screen.findByRole("button", { name: ADA });
  await screen.findByRole("button", { name: HIKERS });
  api.asked.length = 0;
  return { api, page };
}

/** What pulls the list down, and whether its spinner is on. */
const control = () => screen.getByTestId("messages-page").props.refreshControl.props;
const pull = () => act(async () => control().onRefresh());

const WAYS_BACK: [string, AppStateStatus[]][] = [
  ["from the Home Screen", ["background", "active"]],
  ["by the app switcher", ["inactive", "background", "inactive", "active"]],
];

test.each(WAYS_BACK)(
  "back to the app %s, everything is read again once, in place",
  async (_way, states) => {
    const { api } = await opened();
    const row = screen.getByRole("button", { name: ADA });
    const inbox = onItsWay();
    api.answers[INBOX] = inbox.answer;
    for (const state of states) {
      await goTo(state);
    }
    expect([...api.asked].sort()).toEqual(EVERYTHING);

    // In silence: the same rows, no «Loading…», no spinner.
    expect(screen.getByRole("button", { name: ADA })).toBe(row);
    expect(screen.getByRole("button", { name: HIKERS })).toBeOnTheScreen();
    expect(screen.queryByText("Loading…")).toBeNull();
    expect(control().refreshing).toBe(false);

    const [ada] = conversationsExample.conversations;
    await inbox.come({
      ...conversationsExample,
      conversations: [{ ...ada, last: { ...ada.last, text: "See you on Sunday." } }],
    });
    expect(
      await screen.findByRole("button", { name: /^Ada_runs, .*See you on Sunday\./ }),
    ).toBe(row);
  },
);

test("Control Center or a call that rang over the app: the list is not read again", async () => {
  const { api } = await opened();
  await goTo("inactive");
  await goTo("active");
  // Only the red number, by itself, as before.
  expect(api.asked).toEqual([UNREAD]);
});

test("out of sight the page reads nothing on the way back, and no listener stays", async () => {
  const { api, page } = await opened();
  const all = listeners.length;
  await page.rerender(<Page fetchFn={api.fetchFn} active={false} />);
  expect(listeners).toHaveLength(all - 1);
  await goTo("background");
  await goTo("active");
  expect(api.asked).toEqual([UNREAD]);

  await page.rerender(<Page fetchFn={api.fetchFn} />);
  expect(listeners).toHaveLength(all);
  await page.unmount();
  expect(listeners).toHaveLength(0);
});

test("pulled down, everything is asked again, and the spinner waits for all of it", async () => {
  const { api } = await opened();
  expect(control().refreshing).toBe(false);
  const inbox = onItsWay();
  const chats = onItsWay();
  api.answers[INBOX] = inbox.answer;
  api.answers[CHATS] = chats.answer;
  await pull();
  expect([...api.asked].sort()).toEqual(EVERYTHING);
  expect(control().refreshing).toBe(true);
  // The list stays under it.
  expect(screen.getByRole("button", { name: ADA })).toBeOnTheScreen();
  expect(screen.queryByText("Loading…")).toBeNull();

  await inbox.come({ ...conversationsExample, conversations: [] });
  await waitFor(() => expect(screen.queryByRole("button", { name: ADA })).toBeNull());
  expect(control().refreshing).toBe(true);
  await chats.come(groupChats);
  await waitFor(() => expect(control().refreshing).toBe(false));
});

test("pulled down without a connection, the spinner goes, and the list stays with why", async () => {
  const { api } = await opened();
  const inbox = onItsWay();
  const chats = onItsWay();
  api.answers[INBOX] = inbox.answer;
  api.answers[CHATS] = chats.answer;
  await pull();
  expect(control().refreshing).toBe(true);
  await inbox.getLost();
  await chats.getLost();
  await waitFor(() => expect(control().refreshing).toBe(false));
  expect(screen.getByRole("button", { name: ADA })).toBeOnTheScreen();
  expect(screen.getByRole("button", { name: HIKERS })).toBeOnTheScreen();
  expect(
    screen.getByText("No connection. Try again when you are online."),
  ).toBeOnTheScreen();
});

test("without an account there is nothing to pull down", async () => {
  await render(<Page fetchFn={fakeApi().fetchFn} account={signedOut} />);
  expect(screen.getByTestId("messages-page").props.refreshControl).toBeUndefined();
});
