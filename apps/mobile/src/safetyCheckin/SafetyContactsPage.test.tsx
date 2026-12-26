import conversations from "@shaperoute/shared-types/fixtures/conversations.json";
import people from "@shaperoute/shared-types/fixtures/people-page.json";
import contacts from "@shaperoute/shared-types/fixtures/safety-contacts.json";
import requests from "@shaperoute/shared-types/fixtures/safety-requests.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { apiError } from "../account/testing";
import { FollowsContext } from "../social/followsDoor";
import { SafetyContactsPage } from "./SafetyContactsPage";

// «Safety contacts» (TASK-597 part C1, ADR-0463): the list with how each
// contact stands, adding, removing, the invite again, and the requests of
// others to the account.

// The page's own edges: the window's, which jest does not have.
jest.mock("react-native-safe-area-context", () => ({
  ...jest.requireActual("react-native-safe-area-context"),
  initialWindowMetrics: {
    frame: { x: 0, y: 0, width: 390, height: 844 },
    insets: { top: 0, left: 0, right: 0, bottom: 0 },
  },
}));

const NONE = { requests: [], accepted: [] };
const [MEMBER, ADDRESS, , WAITING, LEFT] = contacts.contacts;

type Answer = { status: number; body?: unknown };

/** An API that keeps nothing: what each «METHOD path» answers, by its last
 * entry once the others are used. */
function server(routes: Record<string, Answer | Answer[]>) {
  const all: Record<string, Answer[]> = {
    "GET /me/safety-contacts": [{ status: 200, body: contacts }],
    "GET /me/safety-requests": [{ status: 200, body: NONE }],
    "GET /me/conversations": [{ status: 200, body: conversations }],
    "GET /me/following": [{ status: 200, body: people }],
  };
  for (const [route, answer] of Object.entries(routes)) {
    all[route] = Array.isArray(answer) ? [...answer] : [answer];
  }
  return jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace("http://api", "").split("?")[0];
    const list = all[`${init?.method ?? "GET"} ${path}`];
    if (list === undefined) {
      throw new Error(`No answer for ${init?.method} ${path}`);
    }
    const next = list.length > 1 ? list.shift() : list[0];
    return next?.body === undefined
      ? new Response(null, { status: next?.status })
      : Response.json(next.body, { status: next.status });
  });
}

/** The changes sent: «METHOD path» and the body. */
function changes(fetchFn: jest.Mock) {
  return (fetchFn.mock.calls as [string, RequestInit][])
    .filter(([, init]) => init.method !== "GET")
    .map(([url, init]) => [
      `${init.method} ${url.replace("http://api", "")}`,
      init.body === undefined ? undefined : JSON.parse(init.body as string),
    ]);
}

async function show(fetchFn: jest.Mock) {
  const sessionEnded = jest.fn();
  const onClose = jest.fn();
  const page = (asked: boolean) => (
    <FollowsContext.Provider
      value={{
        apiUrl: "http://api",
        account: {
          state: { status: "signedIn", session: session as Session },
          sessionEnded,
        },
        openProfile: jest.fn(),
      }}
    >
      <SafetyContactsPage
        visible
        asked={asked}
        onClose={onClose}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </FollowsContext.Provider>
  );
  const { rerender } = await render(page(false));
  return { sessionEnded, onClose, ask: () => rerender(page(true)) };
}

/** The alert's button pressed by its text. */
async function press(alert: jest.SpyInstance, text: string) {
  const buttons = (alert.mock.calls.at(-1)?.[2] ?? []) as {
    text: string;
    onPress?: () => void;
  }[];
  await act(async () => {
    buttons.find((button) => button.text === text)?.onPress?.();
  });
}

afterEach(() => {
  jest.restoreAllMocks();
});

test("each contact says how they stand, and only an address waiting is invited", async () => {
  await show(server({}));
  expect(await screen.findByText("marco_runs")).toBeOnTheScreen();
  expect(screen.getByText("anna.rossi@example.com")).toBeOnTheScreen();
  expect(screen.getAllByText("No longer gets MuW emails")).toHaveLength(1);
  expect(screen.getAllByText("Waiting for a yes")).toHaveLength(1);
  expect(screen.getAllByText("No longer your contact")).toHaveLength(1);
  expect(screen.getAllByText("Send the invite again")).toHaveLength(1);
  expect(
    screen.getByLabelText(`Send the invite again, ${WAITING.email}`),
  ).toBeOnTheScreen();
});

test("a person waiting has the request in the app: no invite to send", async () => {
  await show(
    server({
      "GET /me/safety-contacts": {
        status: 200,
        body: { contacts: [{ ...MEMBER, state: "pending" }] },
      },
    }),
  );
  expect(await screen.findByText("Waiting for a yes")).toBeOnTheScreen();
  expect(screen.queryByText("Send the invite again")).toBeNull();
});

test("the invite sent again says so, in place of the button", async () => {
  const path = `POST /me/safety-contacts/${WAITING.id}/invite`;
  const fetchFn = server({ [path]: { status: 204 } });
  await show(fetchFn);
  await fireEvent.press(await screen.findByText("Send the invite again"));
  expect(await screen.findByText("Invite sent")).toBeOnTheScreen();
  expect(screen.queryByText("Send the invite again")).toBeNull();
  expect(changes(fetchFn)).toEqual([[path, undefined]]);
});

test("an invite refused is not said sent", async () => {
  await show(
    server({
      [`POST /me/safety-contacts/${WAITING.id}/invite`]: {
        status: 429,
        body: apiError("rate_limited"),
      },
    }),
  );
  await fireEvent.press(await screen.findByText("Send the invite again"));
  expect(await screen.findByRole("alert")).toBeOnTheScreen();
  expect(screen.queryByText("Invite sent")).toBeNull();
});

test("a contact is removed only after a yes", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  const path = `DELETE /me/safety-contacts/${MEMBER.id}`;
  const fetchFn = server({
    [path]: { status: 204 },
    "GET /me/safety-contacts": [
      { status: 200, body: { contacts: [MEMBER, ADDRESS] } },
      { status: 200, body: { contacts: [ADDRESS] } },
    ],
  });
  await show(fetchFn);
  await fireEvent.press(await screen.findByLabelText("Remove, marco_runs"));
  expect(alert.mock.calls[0].slice(0, 2)).toEqual([
    "Remove this contact?",
    "marco_runs",
  ]);
  await press(alert, "Cancel");
  expect(changes(fetchFn)).toEqual([]);
  await press(alert, "Remove");
  await waitFor(() => expect(screen.queryByText("marco_runs")).toBeNull());
  expect(changes(fetchFn)).toEqual([[path, undefined]]);
});

test("an address is added once it reads as one", async () => {
  const fetchFn = server({
    "POST /me/safety-contacts": { status: 201, body: ADDRESS },
  });
  await show(fetchFn);
  await fireEvent.press(await screen.findByText("Add a contact"));
  const field = screen.getByLabelText("email address");
  await fireEvent.changeText(field, "anna.rossi");
  await fireEvent.press(screen.getByLabelText("Add, Email address"));
  expect(
    screen.getByText("Enter an email address, like name@example.com."),
  ).toBeOnTheScreen();
  expect(changes(fetchFn)).toEqual([]);

  await fireEvent.changeText(field, " anna.rossi@example.com ");
  await fireEvent.press(screen.getByLabelText("Add, Email address"));
  await waitFor(() =>
    expect(changes(fetchFn)).toEqual([
      ["POST /me/safety-contacts", { email: "anna.rossi@example.com" }],
    ]),
  );
  await waitFor(() =>
    expect(screen.getByLabelText("email address").props.value).toBe(""),
  );
});

test("«From MuW» has who one writes with, then who one follows, once each", async () => {
  const ada = conversations.conversations[0].person;
  const fetchFn = server({
    "POST /me/safety-contacts": {
      status: 201,
      body: { id: LEFT.id, person: ada, email: null, state: "pending" },
    },
  });
  await show(fetchFn);
  await fireEvent.press(await screen.findByText("Add a contact"));
  await fireEvent.press(await screen.findByLabelText("Add, Ada_runs"));
  expect(screen.getAllByLabelText("Add, Ada_runs")).toHaveLength(1);
  expect(screen.getByLabelText("Add, adam.trento")).toBeOnTheScreen();
  await waitFor(() =>
    expect(changes(fetchFn)).toEqual([
      ["POST /me/safety-contacts", { public_id: ada.public_id }],
    ]),
  );
});

test("a contact is not offered again, unless they left", async () => {
  const following = {
    people: [MEMBER.person, LEFT.person],
    next: null,
    total: 2,
  };
  await show(server({ "GET /me/following": { status: 200, body: following } }));
  await fireEvent.press(await screen.findByText("Add a contact"));
  expect(await screen.findByLabelText("Add, sara_trails")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Add, marco_runs")).toBeNull();
});

test("ten contacts are all there is room for", async () => {
  const ten = Array.from({ length: 10 }, (_, n) => ({
    ...ADDRESS,
    id: `${ADDRESS.id}-${n}`,
    email: `a${n}@example.com`,
  }));
  await show(
    server({ "GET /me/safety-contacts": { status: 200, body: { contacts: ten } } }),
  );
  expect(await screen.findByText("a9@example.com")).toBeOnTheScreen();
  expect(screen.queryByText("Add a contact")).toBeNull();
});

test("a request says what it means, and «Accept» answers it", async () => {
  const [ada] = requests.requests;
  const path = `POST /me/safety-requests/${ada.id}/accept`;
  const fetchFn = server({
    [path]: { status: 204 },
    "GET /me/safety-requests": [
      { status: 200, body: { requests: [ada], accepted: [] } },
      { status: 200, body: { requests: [], accepted: [ada] } },
    ],
  });
  await show(fetchFn);
  expect(
    await screen.findByText(
      "If ada_runs isn't back in time, MuW notifies you and shows you their last position.",
    ),
  ).toBeOnTheScreen();
  expect(screen.queryByText("You're a safety contact for")).toBeNull();
  await fireEvent.press(screen.getByLabelText("Accept, ada_runs"));
  expect(await screen.findByText("You're a safety contact for")).toBeOnTheScreen();
  expect(screen.queryByLabelText("Accept, ada_runs")).toBeNull();
  expect(changes(fetchFn)).toEqual([[path, undefined]]);
});

test("«Decline» answers it too", async () => {
  const [ada] = requests.requests;
  const path = `POST /me/safety-requests/${ada.id}/decline`;
  const fetchFn = server({
    [path]: { status: 204 },
    "GET /me/safety-requests": [
      { status: 200, body: { requests: [ada], accepted: [] } },
      { status: 200, body: NONE },
    ],
  });
  await show(fetchFn);
  await fireEvent.press(await screen.findByLabelText("Decline, ada_runs"));
  await waitFor(() => expect(screen.queryByText("ada_runs")).toBeNull());
  expect(changes(fetchFn)).toEqual([[path, undefined]]);
});

test("«Stop being a contact» says first what it does", async () => {
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => undefined);
  const [marco] = requests.accepted;
  const path = `POST /me/safety-requests/${marco.id}/decline`;
  const fetchFn = server({
    [path]: { status: 204 },
    "GET /me/safety-requests": {
      status: 200,
      body: { requests: [], accepted: [marco] },
    },
  });
  await show(fetchFn);
  await fireEvent.press(
    await screen.findByLabelText("Stop being a contact, marco_runs"),
  );
  expect(alert.mock.calls[0][1]).toBe(
    "You won't be warned if marco_runs isn't back in time. marco_runs will see you're no longer a contact.",
  );
  expect(changes(fetchFn)).toEqual([]);
  await press(alert, "Stop being a contact");
  await waitFor(() => expect(changes(fetchFn)).toEqual([[path, undefined]]));
});

test("a request touched with the page open reads the lists again", async () => {
  const [ada] = requests.requests;
  const { ask } = await show(
    server({
      "GET /me/safety-requests": [
        { status: 200, body: NONE },
        { status: 200, body: { requests: [ada], accepted: [] } },
      ],
    }),
  );
  await screen.findByText("marco_runs");
  expect(screen.queryByText("ada_runs")).toBeNull();
  await ask();
  expect(await screen.findByText("ada_runs")).toBeOnTheScreen();
});

test("a session that ended is told to the account", async () => {
  const { sessionEnded } = await show(
    server({
      "GET /me/safety-contacts": { status: 401, body: apiError("session_expired") },
    }),
  );
  await waitFor(() =>
    expect(sessionEnded).toHaveBeenCalledWith((session as Session).token),
  );
  expect(screen.queryByText("Add a contact")).toBeNull();
});
