/**
 * The chat of a group (TASK-495 part E, docs/GRUPPI.md §15): its messages
 * with the name of who wrote, one's own written and sent, read marked, a
 * message deleted by an admin, nothing for who is outside.
 */
import { CLIENT_KEY_PATTERN, type GroupMessage } from "@shaperoute/shared-types";
import chatMessage from "@shaperoute/shared-types/fixtures/group-chat-messages.json";
import sent from "@shaperoute/shared-types/fixtures/group-chat-message.json";
import mediaExample from "@shaperoute/shared-types/fixtures/message-media.json";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { AppState, type AppStateStatus, FlatList } from "react-native";

import type { Upload } from "../api/messageMedia";
import { RHYTHM, type Rhythm } from "../messages/conversationReading";
import type { pickMessageFile } from "../messages/pickMessageMedia";
import { GroupChat } from "./GroupChat";
import { closeGroupPage, openGroupChat } from "./groupDoor";
import { fakeApi, SignedIn } from "./testing";

jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));

const ID = chatMessage.group.id;
const PAGE = `GET /groups/${ID}/messages`;
const [bobs, mine] = chatMessage.messages;
// An hour between two readings: only the first, in a test.
const SLOW: Rhythm = {
  fastMs: 3_600_000,
  slowMs: 3_600_000,
  slowestMs: 3_600_000,
  slowAfterMs: 3_600_000,
  slowestAfterMs: 3_600_000,
  pageEveryMs: 3_600_000,
};

async function shown(
  fetchFn: typeof fetch,
  {
    onBack = jest.fn(),
    onOpenGroup = jest.fn(),
    pick,
    upload,
    readEveryMs,
    rhythm = SLOW,
  }: {
    onBack?: () => void;
    onOpenGroup?: () => void;
    pick?: typeof pickMessageFile;
    upload?: Upload;
    readEveryMs?: number;
    rhythm?: Rhythm;
  } = {},
) {
  await render(
    <SignedIn>
      <GroupChat
        groupId={ID}
        onBack={onBack}
        onOpenGroup={onOpenGroup}
        fetchFn={fetchFn}
        apiKey={null}
        rhythm={rhythm}
        pick={pick}
        upload={upload}
        readEveryMs={readEveryMs}
      />
    </SignedIn>,
  );
  return { onBack, onOpenGroup };
}

test("the chat shows the group, who wrote each message, and marks it read", async () => {
  const { fetchFn, calls } = fakeApi({ [PAGE]: { status: 200, body: chatMessage } });
  const { onOpenGroup } = await shown(fetchFn);
  expect(await screen.findByText(bobs.text)).toBeOnTheScreen();
  expect(screen.getByText(chatMessage.group.name)).toBeOnTheScreen();
  // Seen above the bubble; the screen reader hears it in the bubble's name.
  expect(screen.getByText("bob", { includeHiddenElements: true })).toBeOnTheScreen();
  expect(screen.getByLabelText(/^bob: Photo, The view from the top/)).toBeOnTheScreen();
  expect(screen.getByText(mine.text)).toBeOnTheScreen();
  expect(
    calls.some((c) => c.method === "PUT" && c.path === `/groups/${ID}/messages/read`),
  ).toBe(true);
  await fireEvent.press(screen.getByTestId("group-chat-title"));
  expect(onOpenGroup).toHaveBeenCalled();
});

test("a message written goes to the group and shows at once", async () => {
  const { fetchFn, calls } = fakeApi({
    [PAGE]: { status: 200, body: { ...chatMessage, messages: [bobs] } },
    [`POST /groups/${ID}/messages`]: { status: 201, body: sent },
  });
  await shown(fetchFn);
  await screen.findByText(bobs.text);
  await fireEvent.changeText(screen.getByLabelText("Message"), sent.text);
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(sent.text)).toBeOnTheScreen();
  expect(calls.filter((c) => c.method === "POST")).toHaveLength(1);
});

test("a negative message is refused with the filter's words", async () => {
  const { fetchFn } = fakeApi({
    [PAGE]: { status: 200, body: chatMessage },
    [`POST /groups/${ID}/messages`]: {
      status: 422,
      body: { error: { code: "comment_rejected", message: "No." } },
    },
  });
  await shown(fetchFn);
  await screen.findByText(bobs.text);
  await fireEvent.changeText(screen.getByLabelText("Message"), "you are slow");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(
    await screen.findByText("You can't send negative messages in this app."),
  ).toBeOnTheScreen();
});

test("the admin deletes another member's message, for everybody", async () => {
  const { fetchFn, calls } = fakeApi({ [PAGE]: { status: 200, body: chatMessage } });
  await shown(fetchFn);
  await fireEvent(await screen.findByLabelText(/^bob: /), "longPress");
  expect(
    await screen.findByText("Delete this message for everyone?"),
  ).toBeOnTheScreen();
  expect(screen.getByText("Report this message")).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Delete" }));
  expect(
    calls.some((c) => c.method === "DELETE" && c.path === `/group-messages/${bobs.id}`),
  ).toBe(true);
  expect(screen.queryByText(bobs.text)).toBeNull();
});

test("a member only reports another's message", async () => {
  const { fetchFn } = fakeApi({
    [PAGE]: { status: 200, body: { ...chatMessage, role: "member" } },
  });
  await shown(fetchFn);
  await fireEvent(await screen.findByLabelText(/^bob: /), "longPress");
  expect(await screen.findByText("Report this message")).toBeOnTheScreen();
  expect(screen.queryByText("Delete this message for everyone?")).toBeNull();
});

test("an empty chat says so", async () => {
  const { fetchFn } = fakeApi({
    [PAGE]: { status: 200, body: { ...chatMessage, messages: [], latest: null } },
  });
  await shown(fetchFn);
  expect(
    await screen.findByText("No messages yet. Say hi to the group."),
  ).toBeOnTheScreen();
});

test("who is not in the group reads nothing", async () => {
  const { fetchFn } = fakeApi({
    [PAGE]: {
      status: 403,
      body: { error: { code: "http_error", message: "Only the group's members." } },
    },
  });
  await shown(fetchFn);
  expect(
    await screen.findByText("This chat is only for the group's members."),
  ).toBeOnTheScreen();
  expect(screen.queryByLabelText("Message")).toBeNull();
});

test("the group's sign is its sport, the plain one from an API of before (TASK-540)", async () => {
  const withSport = {
    ...chatMessage,
    group: { ...chatMessage.group, sports: ["hiking"] },
  };
  const { fetchFn } = fakeApi({ [PAGE]: { status: 200, body: withSport } });
  await shown(fetchFn);
  expect(await screen.findByText(bobs.text)).toBeOnTheScreen();
  expect(
    screen.getAllByTestId("sport-icon-hiking", { includeHiddenElements: true }).length,
  ).toBeGreaterThan(0);
});

/** The chat whose first `lost` messages go but their answers never come
 * back (TASK-569 part E): the bodies of every POST, as sent. */
function losingApi(lost: number) {
  const posted: { text: string; client_key?: string; attachment?: unknown }[] = [];
  let left = lost;
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = url.replace("http://api", "");
    if (method === "GET" && path === `/groups/${ID}/messages`) {
      return Response.json({ ...chatMessage, messages: [bobs] });
    }
    if (method === "POST" && path === `/groups/${ID}/messages`) {
      posted.push(JSON.parse(String(init?.body)));
      if (left > 0) {
        left -= 1;
        throw new TypeError("Network request failed");
      }
      return Response.json(sent, { status: 201 });
    }
    return method === "GET"
      ? Response.json({}, { status: 404 })
      : new Response(null, { status: 204 });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, posted };
}

test("a message tried again after a lost answer keeps its key: one message", async () => {
  const { fetchFn, posted } = losingApi(1);
  await shown(fetchFn);
  await screen.findByText(bobs.text);
  await fireEvent.changeText(screen.getByLabelText("Message"), sent.text);
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(
    await screen.findByText("No connection. Try again when you are online."),
  ).toBeOnTheScreen();
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(sent.text)).toBeOnTheScreen();
  expect(posted).toHaveLength(2);
  expect(posted[0].client_key).toMatch(CLIENT_KEY_PATTERN);
  expect(posted[1].client_key).toBe(posted[0].client_key);
});

test("words changed after a lost answer are a new message, with a new key", async () => {
  const { fetchFn, posted } = losingApi(1);
  await shown(fetchFn);
  await screen.findByText(bobs.text);
  await fireEvent.changeText(screen.getByLabelText("Message"), "On my way");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await screen.findByText("No connection. Try again when you are online.");
  await fireEvent.changeText(screen.getByLabelText("Message"), sent.text);
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  expect(await screen.findByText(sent.text)).toBeOnTheScreen();
  expect(posted.map((p) => p.text)).toEqual(["On my way", sent.text]);
  expect(posted[1].client_key).toMatch(CLIENT_KEY_PATTERN);
  expect(posted[1].client_key).not.toBe(posted[0].client_key);
});

test("a photo tried again after a lost answer goes with the same photo and key", async () => {
  const { fetchFn, posted } = losingApi(1);
  const upload = jest.fn(async () => ({
    status: 201,
    body: JSON.stringify(mediaExample),
    headers: {},
  }));
  const pick: typeof pickMessageFile = async () => ({
    kind: "picked",
    file: {
      kind: "photo",
      uri: "file:///cache/ImageManipulator/a.jpg",
      mimeType: "image/jpeg",
      width: 1080,
      height: 810,
      durationMs: null,
    },
  });
  await shown(fetchFn, { pick, upload });
  await screen.findByText(bobs.text);
  await fireEvent.press(
    screen.getByRole("button", { name: "Add a photo, a video or a drawing" }),
  );
  await fireEvent.press(screen.getByRole("button", { name: "Photo" }));
  await screen.findByPlaceholderText("Add a message…");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await fireEvent.press(await screen.findByText("Couldn't send. Tap to try again."));
  await waitFor(() =>
    expect(screen.queryByPlaceholderText("Add a message…")).toBeNull(),
  );
  // The photo went up once; its message twice, the same both times.
  expect(upload).toHaveBeenCalledTimes(1);
  expect(posted).toHaveLength(2);
  expect(posted[0].attachment).toEqual({ media_id: mediaExample.id });
  expect(posted[1]).toEqual(posted[0]);
  expect(posted[0].client_key).toMatch(CLIENT_KEY_PATTERN);
});

let listeners: ((next: AppStateStatus) => void)[] = [];
async function goTo(next: AppStateStatus) {
  await act(async () => {
    listeners.forEach((listener) => listener(next));
  });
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

afterEach(() => {
  closeGroupPage();
  jest.useRealTimers();
  jest.restoreAllMocks();
});

/** The chat of `pagedApi`, its first page on screen. */
async function opened(fetchFn: typeof fetch, rhythm: Rhythm = SLOW) {
  await shown(fetchFn, { readEveryMs: 0, rhythm });
  await screen.findByTestId("group-chat-messages");
}

// More messages than a page while the phone is away (TASK-703): nothing in
// between is lost, nothing twice, and who is reading the older ones is left
// where it is.

const PAGE_OF = 20;

/** The «n»th message ever written, one a second. */
function nth(n: number, mine = false): GroupMessage {
  return {
    sender: bobs.sender,
    id: `e3b1c0d2-0000-4000-8000-${String(n).padStart(12, "0")}`,
    text: `Message ${n}`,
    created_at: new Date(Date.UTC(2026, 11, 26, 9) + n * 1000).toISOString(),
    mine,
    attachment: null,
  };
}

/** The API of a chat, with its pages of twenty and its places. */
function pagedApi(written: number) {
  const place = (m: GroupMessage) =>
    `${Date.parse(m.created_at) * 1000}-${m.id.replaceAll("-", "")}`;
  const at = (cursor: string) => Number(cursor.split("-")[0]);
  const server = {
    /** The latest first. */
    all: [] as GroupMessage[],
    asked: [] as string[],
    reads: 0,
    /** The older pages get lost on the way. */
    lost: false,
    /** The pages answered wait here, as they were when asked. */
    held: null as (() => void)[] | null,
    arrive(count: number, mine = false) {
      for (let i = 0; i < count; i += 1) {
        const last = server.all[0];
        const n = last === undefined ? 1 : Number(last.id.slice(-12)) + 1;
        server.all = [nth(n, mine), ...server.all];
      }
    },
    remove(n: number) {
      server.all = server.all.filter((m) => m.id !== nth(n).id);
    },
    ids: () => server.all.map((m) => m.text),
  };
  server.arrive(written);
  const fetchFn = jest.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      server.reads += 1;
      return new Response(null, { status: 204 });
    }
    if (init?.method === "POST") {
      server.arrive(1, true);
      return Response.json(server.all[0], { status: 201 });
    }
    const query = new URL(input).searchParams;
    const [cursor, after] = [query.get("cursor"), query.get("after")];
    server.asked.push(cursor !== null ? "older" : after !== null ? "news" : "page");
    const rows = server.all.filter(
      (m) =>
        (cursor === null || at(place(m)) < at(cursor)) &&
        (after === null || at(place(m)) > at(after)),
    );
    const messages = rows.slice(0, PAGE_OF);
    const more = rows.length > PAGE_OF;
    const latest =
      messages.length > 0 ? place(messages[0]) : (after ?? "0-" + "0".repeat(32));
    if (after !== null) {
      return Response.json({ messages, more, latest });
    }
    const body = {
      ...chatMessage,
      messages,
      next: more ? place(messages[messages.length - 1]) : null,
      latest: cursor === null ? latest : null,
    };
    if (cursor !== null) {
      if (server.lost) {
        throw new TypeError("Network request failed");
      }
    }
    const waiting = server.held;
    if (waiting !== null) {
      await new Promise<void>((resolve) => waiting.push(resolve));
    }
    return Response.json(body);
  });
  return { server, fetchFn: fetchFn as unknown as typeof fetch };
}

const list = () => screen.getByTestId("group-chat-messages");

/** The messages the list has, the latest first, on screen or not. */
function listed(): string[] {
  return (list().props.data as GroupMessage[]).map((m) => m.text);
}

/** The list at `y` from the bottom, far from its other end. */
async function scrollTo(y: number) {
  await fireEvent.scroll(list(), {
    nativeEvent: {
      contentOffset: { x: 0, y },
      contentSize: { width: 390, height: 100_000 },
      layoutMeasurement: { width: 390, height: 600 },
    },
  });
  await act(async () => {});
}

/** The end of the list reached: the page of before is asked. */
async function older() {
  await act(async () => {
    list().props.onEndReached({ distanceFromEnd: 0 });
  });
}

/** All the older pages, to the first message ever. */
async function readAll(pages = 20) {
  for (let i = 0; i < pages; i += 1) {
    await older();
  }
}

/** The phone locked while `happens`, then the chat on screen again. */
async function away(happens: () => void) {
  await goTo("background");
  happens();
  await goTo("active");
}

test.each([19, 20, 21, 35, 45, 200])(
  "%i messages come while the phone is away: each is there, once, in order",
  async (count) => {
    const { server, fetchFn } = pagedApi(50);
    await opened(fetchFn);
    await older();
    expect(listed()).toHaveLength(40);
    await away(() => server.arrive(count));
    // What is there is a run without holes, from the newest one.
    expect(listed()).toEqual(server.ids().slice(0, listed().length));
    expect(listed().length).toBeGreaterThanOrEqual(PAGE_OF);
    await readAll();
    expect(listed()).toEqual(server.ids());
    expect(listed()).toHaveLength(50 + count);
  },
);

test("a few messages come: the older pages read stay", async () => {
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn);
  await older();
  await away(() => server.arrive(19));
  expect(listed()).toEqual(server.ids().slice(0, 59));
  // And again, with nothing new.
  await away(() => {});
  expect(listed()).toEqual(server.ids().slice(0, 59));
});

test("what came as news counts: a page over it leaves no gap", async () => {
  jest.useFakeTimers();
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn, RHYTHM);
  await older();
  server.arrive(15);
  await act(async () => {
    jest.advanceTimersByTime(5_000);
  });
  expect(server.asked).toEqual(["page", "older", "news"]);
  expect(listed()).toEqual(server.ids().slice(0, 55));
  await away(() => server.arrive(10));
  expect(listed()).toEqual(server.ids().slice(0, 65));
});

test("more news than fit, with the chat on screen, lose nothing either", async () => {
  jest.useFakeTimers();
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn, RHYTHM);
  server.arrive(35);
  await act(async () => {
    jest.advanceTimersByTime(5_000);
  });
  expect(server.asked).toEqual(["page", "news", "page"]);
  await readAll();
  expect(listed()).toEqual(server.ids());
});

test("the chat read again after a gap is marked read once, as when it opens", async () => {
  const { server, fetchFn } = pagedApi(30);
  await opened(fetchFn);
  expect(server.reads).toBe(1);
  await away(() => server.arrive(35));
  expect(server.reads).toBe(2);
  await readAll();
  expect(server.reads).toBe(2);
});

test("one's own message sent at once on coming back hides no gap", async () => {
  const { server, fetchFn } = pagedApi(30);
  await opened(fetchFn);
  await goTo("background");
  server.arrive(35);
  // Sent before anything is read again: it stands on the old ones.
  await fireEvent.changeText(screen.getByLabelText("Message"), "Here I am");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await act(async () => {});
  expect(listed().slice(0, 2)).toEqual(["Message 66", "Message 30"]);
  await goTo("active");
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  await readAll();
  expect(listed()).toEqual(server.ids());
});

test("an older page on its way when the chat begins again goes under nothing", async () => {
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn);
  server.held = [];
  await older();
  const [answer] = server.held;
  server.held = null;
  await away(() => server.arrive(35));
  await act(async () => answer());
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  await readAll();
  expect(listed()).toEqual(server.ids());
});

test("an older page lost in the middle of the gap is asked again", async () => {
  const { server, fetchFn } = pagedApi(30);
  await opened(fetchFn);
  await away(() => server.arrive(45));
  await older();
  server.lost = true;
  await older();
  expect(listed()).toEqual(server.ids().slice(0, 40));
  server.lost = false;
  await older();
  expect(listed()).toEqual(server.ids().slice(0, 60));
  await readAll();
  expect(listed()).toEqual(server.ids());
});

test("messages deleted meanwhile, held or in the gap, are not there", async () => {
  const { server, fetchFn } = pagedApi(30);
  await opened(fetchFn);
  await away(() => {
    server.arrive(35);
    // The newest one held, one in the gap, one of the newest page.
    [30, 40, 60].forEach(server.remove);
  });
  await readAll();
  expect(listed()).toEqual(server.ids());
  expect(listed()).toHaveLength(62);
});

test("who reads the older messages stays there, until the bottom", async () => {
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn);
  await older();
  const before = listed();
  await scrollTo(1_500);
  await away(() => server.arrive(35));
  // Nothing moves, and what is not shown is not marked read.
  expect(listed()).toEqual(before);
  expect(server.reads).toBe(1);
  // The older ones still come.
  await older();
  expect(listed()).toEqual([...before, ...server.ids().slice(-10)]);
  await scrollTo(0);
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  expect(server.reads).toBe(2);
  await readAll();
  expect(listed()).toEqual(server.ids());
});

/** The time of one question goes by. */
async function tick() {
  await act(async () => {
    jest.advanceTimersByTime(5_000);
  });
}

async function send(text: string) {
  await fireEvent.changeText(screen.getByLabelText("Message"), text);
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await act(async () => {});
}

test("writing while the chat waits for the bottom goes there, and it asks on", async () => {
  jest.useFakeTimers();
  const toOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn, RHYTHM);
  // A little up: the last bubble is still on screen.
  await scrollTo(60);
  await away(() => server.arrive(35));
  expect(listed()[0]).toBe("Message 50");
  expect(toOffset).not.toHaveBeenCalledWith({ offset: 0, animated: false });
  await send("Where are you?");
  expect(toOffset).toHaveBeenCalledWith({ offset: 0, animated: false });
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  expect(server.reads).toBe(2);
  // The answer comes with the next question.
  server.arrive(1);
  await tick();
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF + 1));
  await readAll();
  expect(listed()).toEqual(server.ids());
});

test("a message sent before the page of the return comes freezes nothing", async () => {
  jest.useFakeTimers();
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn, RHYTHM);
  await scrollTo(60);
  const waiting: (() => void)[] = [];
  server.held = waiting;
  await away(() => server.arrive(35));
  server.held = null;
  expect(waiting).toHaveLength(1);
  await send("On my way");
  // Older than the message sent: left.
  await act(async () => waiting[0]());
  expect(listed().slice(0, 2)).toEqual(["Message 86", "Message 50"]);
  await tick();
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  server.arrive(1);
  await tick();
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF + 1));
});

test("the open chat asked for again, by its push, goes to the newest messages", async () => {
  const { server, fetchFn } = pagedApi(50);
  await opened(fetchFn);
  await scrollTo(1_500);
  await away(() => server.arrive(35));
  expect(listed()[0]).toBe("Message 50");
  await act(async () => openGroupChat(ID));
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  expect(server.reads).toBe(2);
});

test("a «read» that waits goes when the app is left, not over what comes later", async () => {
  jest.useFakeTimers();
  const { server, fetchFn } = pagedApi(50);
  await shown(fetchFn, { readEveryMs: 60_000, rhythm: RHYTHM });
  await screen.findByTestId("group-chat-messages");
  expect(server.reads).toBe(1);
  server.arrive(1);
  await tick();
  // Shown, and its «read» waits for its minute.
  expect(listed()[0]).toBe("Message 51");
  expect(server.reads).toBe(1);
  await scrollTo(1_500);
  await goTo("background");
  expect(server.reads).toBe(2);
  server.arrive(35);
  await goTo("active");
  await act(async () => {
    jest.advanceTimersByTime(120_000);
  });
  // Held back, so not read.
  expect(listed()[0]).toBe("Message 51");
  expect(server.reads).toBe(2);
});
