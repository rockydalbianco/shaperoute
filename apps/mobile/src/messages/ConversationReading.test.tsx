import messagesExample from "@shaperoute/shared-types/fixtures/messages.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Message,
  MessageNews,
  MessagesPage,
  Person,
  Session,
} from "@shaperoute/shared-types";
import { act, fireEvent, render, screen } from "@testing-library/react-native";
import { Profiler } from "react";
import { AppState, type AppStateStatus, FlatList } from "react-native";

import type { AccountState } from "../account/useAccount";
import { ConversationScreen } from "./ConversationScreen";
import { MessagesContext, type MessagesDoor } from "./messagesDoor";

// How an open conversation asks again (TASK-498), on the clock of the
// tests: after the first page only what is new, from the place of the last
// answer; the page once a minute; slower in silence and fast again when
// somebody writes; nothing drawn again for an answer that changes nothing;
// the page every time with a server of before.

const API = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const first = { ...(messagesExample as MessagesPage), next: null };
const ada = first.person as Person;
const PAGE = `${API}/conversations/${ada.public_id}/messages?with=attachments`;

function message(n: number, mine = false): Message {
  const id = `e3b1c0d2-0000-4000-8000-${String(n).padStart(12, "0")}`;
  return {
    id,
    text: `Message ${n}`,
    created_at: `2026-10-26T10:00:${String(n).padStart(2, "0")}Z`,
    mine,
    attachment: null,
  };
}

/** The place the API would say for a message of the tests. */
function placeOf(m: Message): string {
  return `${Date.parse(m.created_at) * 1000}-${m.id.replaceAll("-", "")}`;
}

/** The API of the tests: the page, and what came after a place. */
function api(start: MessagesPage = first) {
  const server = {
    page: start,
    /** What the next `?after=` answers, once; then nothing new. */
    news: null as MessageNews | null,
    /** "P" for each page asked, "N" for each `?after=`. */
    asked: "",
    places: [] as string[],
    reads: 0,
    arrives(m: Message) {
      server.page = {
        ...server.page,
        messages: [m, ...server.page.messages],
        latest: placeOf(m),
      };
      server.news = {
        state: server.page.state,
        messages: [m],
        more: false,
        latest: placeOf(m),
      };
    },
  };
  const fetchFn = jest.fn(async (input: string, init?: RequestInit) => {
    if (init?.method === "PUT") {
      server.reads += 1;
      return new Response(null, { status: 204 });
    }
    if (init?.method === "POST") {
      const sent = { ...message(50, true), text: JSON.parse(String(init.body)).text };
      server.page = { ...server.page, messages: [sent, ...server.page.messages] };
      return Response.json(sent, { status: 201 });
    }
    if (input === PAGE) {
      server.asked += "P";
      return Response.json(server.page);
    }
    expect(input.startsWith(`${PAGE}&after=`)).toBe(true);
    const after = decodeURIComponent(input.slice(`${PAGE}&after=`.length));
    server.asked += "N";
    server.places.push(after);
    const answer: MessageNews = server.news ?? {
      state: server.page.state,
      messages: [],
      more: false,
      latest: after,
    };
    server.news = null;
    return Response.json(answer);
  });
  return { server, fetchFn: fetchFn as unknown as typeof fetch };
}

const door: MessagesDoor = {
  apiUrl: API,
  account: { state: signedIn, sessionEnded: jest.fn() },
  screen: null,
  openList: jest.fn(),
  openConversation: jest.fn(),
  back: jest.fn(),
  close: jest.fn(),
  unread: { unread: 0, requests: 0 },
  recount: jest.fn(),
};

async function open(fetchFn: typeof fetch, drawn: jest.Mock = jest.fn()) {
  const conversation = (person: Person) => (
    <MessagesContext.Provider value={door}>
      <Profiler id="conversation" onRender={drawn}>
        <ConversationScreen
          person={person}
          onBack={jest.fn()}
          fetchFn={fetchFn}
          apiKey={null}
        />
      </Profiler>
    </MessagesContext.Provider>
  );
  const { rerender } = await render(conversation(ada));
  await act(async () => {});
  /** The conversation asked for again, as the door gives it. */
  return async (person: Person) => {
    await rerender(conversation(person));
    await act(async () => {});
  };
}

/** The clock moves on, a question's time at once: each answer comes. */
async function pass(seconds: number) {
  for (let done = 0; done < seconds; done += 5) {
    await act(async () => {
      jest.advanceTimersByTime(5_000);
    });
  }
}

let listeners: ((next: AppStateStatus) => void)[] = [];
async function goTo(next: AppStateStatus) {
  await act(async () => {
    listeners.forEach((listener) => listener(next));
  });
}

beforeEach(() => {
  jest.useFakeTimers();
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
  jest.useRealTimers();
  jest.restoreAllMocks();
});

test("after the first page only what is new is asked, from the last place", async () => {
  const { server, fetchFn } = api();
  await open(fetchFn);
  expect(server.asked).toBe("P");
  await pass(5);
  expect(server.asked).toBe("PN");
  expect(server.places).toEqual([first.latest]);
  // A message of the other comes: on the screen, and read.
  const newer = message(1);
  server.arrives(newer);
  await pass(5);
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  expect(screen.getByText(first.messages[0].text)).toBeOnTheScreen();
  expect(server.reads).toBe(2);
  // The next question starts from it.
  await pass(5);
  expect(server.asked).toBe("PNNN");
  expect(server.places).toEqual([first.latest, first.latest, placeOf(newer)]);
});

test("in silence the questions slow down, and the page comes each minute", async () => {
  const { server, fetchFn } = api();
  await open(fetchFn);
  // The first minute: every 5 s, the page again at its end.
  await pass(60);
  expect(server.asked).toBe("P" + "N".repeat(11) + "P");
  // From one minute to five: every 15 s.
  await pass(240);
  expect(server.asked).toBe("P" + "N".repeat(11) + "P" + "NNNP".repeat(4));
  // After five minutes: every 30 s.
  server.asked = "";
  await pass(120);
  expect(server.asked).toBe("NPNP");
});

test("a message that comes brings the fast rhythm back", async () => {
  const { server, fetchFn } = api();
  await open(fetchFn);
  await pass(120);
  server.asked = "";
  server.arrives(message(1));
  // The slow question that finds it, 15 s later…
  await pass(15);
  expect(server.asked).toBe("N");
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  // …then every 5 s again, for a minute.
  await pass(10);
  expect(server.asked).toBe("NNN");
});

test("sending a message brings it back too", async () => {
  const { server, fetchFn } = api();
  await open(fetchFn);
  await pass(120);
  server.asked = "";
  await fireEvent.changeText(screen.getByLabelText("Message"), "On my way");
  await fireEvent.press(screen.getByRole("button", { name: "Send" }));
  await act(async () => {});
  expect(screen.getByText("On my way")).toBeOnTheScreen();
  await pass(10);
  expect(server.asked).toHaveLength(2);
  expect(screen.getByText("On my way")).toBeOnTheScreen();
});

test("behind, nothing is asked; back in the app, the page at once and fast", async () => {
  const { server, fetchFn } = api();
  await open(fetchFn);
  await pass(120);
  server.asked = "";
  await goTo("background");
  await pass(60);
  expect(server.asked).toBe("");
  await goTo("active");
  expect(server.asked).toBe("P");
  await pass(10);
  expect(server.asked).toBe("PNN");
});

test("an answer that changes nothing draws nothing again", async () => {
  const { server, fetchFn } = api();
  const drawn = jest.fn();
  await open(fetchFn, drawn);
  expect(screen.getByText(first.messages[0].text)).toBeOnTheScreen();
  drawn.mockClear();
  // Eleven times nothing new, then the same page again: twelve answers.
  // React itself looks once more after the last real change, without
  // drawing the rows; never once for each answer.
  await pass(60);
  expect(server.asked).toBe("P" + "N".repeat(11) + "P");
  expect(drawn.mock.calls.length).toBeLessThanOrEqual(1);
  drawn.mockClear();
  // And from then on, nothing at all.
  await pass(60);
  expect(server.asked).toBe("P" + "N".repeat(11) + "P" + "NNNP");
  expect(drawn).not.toHaveBeenCalled();
  // A message draws it.
  server.arrives(message(1));
  await pass(15);
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  expect(drawn).toHaveBeenCalled();
});

test("a state that changes, or more news than fit, asks the page at once", async () => {
  const waiting: MessagesPage = { ...first, state: "waiting", attachments: null };
  const { server, fetchFn } = api(waiting);
  await open(fetchFn);
  expect(screen.queryByLabelText("Message")).toBeNull();
  // The other accepted: the news say so, the page says the rest.
  server.page = { ...first };
  server.news = { state: "open", messages: [], more: false, latest: first.latest! };
  await pass(5);
  expect(server.asked).toBe("PNP");
  expect(screen.getByLabelText("Message")).toBeOnTheScreen();
  // More news than an answer holds: the page, and its messages.
  const many = [message(3), message(2), message(1)];
  server.page = { ...first, messages: [...many, ...first.messages] };
  server.news = {
    state: "open",
    messages: many.slice(0, 2),
    more: true,
    latest: placeOf(many[0]),
  };
  await pass(5);
  expect(server.asked).toBe("PNPNP");
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  expect(screen.getByText("Message 3")).toBeOnTheScreen();
});

test("a server of before: the page every time, at the same rhythm", async () => {
  const before = { ...first };
  delete before.latest;
  const { server, fetchFn } = api(before);
  await open(fetchFn);
  await pass(60);
  expect(server.asked).toBe("P".repeat(13));
  await pass(60);
  expect(server.asked).toBe("P".repeat(17));
  // A message on the page brings the fast rhythm back.
  server.page = { ...before, messages: [message(1), ...before.messages] };
  await pass(15);
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  server.asked = "";
  await pass(10);
  expect(server.asked).toBe("PP");
});

test("a page answered to the question for the news is read as a page", async () => {
  // The server went back to a version of before: it ignores `after`.
  const { server, fetchFn } = api();
  await open(fetchFn);
  const before = { ...first, messages: [message(1), ...first.messages] };
  delete before.latest;
  (fetchFn as unknown as jest.Mock).mockImplementation(async () =>
    Response.json(before),
  );
  await pass(5);
  expect(screen.getByText("Message 1")).toBeOnTheScreen();
  expect(server.asked).toBe("P");
});

// More messages than a page while the phone is away (TASK-703): nothing in
// between is lost, nothing twice, and who is reading the older ones is left
// where it is.

const PAGE_OF = 20;

/** The «n»th message ever written, one a second. */
function nth(n: number, mine = false): Message {
  return {
    id: `e3b1c0d2-0000-4000-8000-${String(n).padStart(12, "0")}`,
    text: `Message ${n}`,
    created_at: new Date(Date.UTC(2026, 11, 26, 9) + n * 1000).toISOString(),
    mine,
    attachment: null,
  };
}

/** The API of a chat, with its pages of twenty and its places. */
function pagedApi(written: number) {
  const place = (m: Message) =>
    `${Date.parse(m.created_at) * 1000}-${m.id.replaceAll("-", "")}`;
  const at = (cursor: string) => Number(cursor.split("-")[0]);
  const server = {
    /** The latest first. */
    all: [] as Message[],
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
      return Response.json({ state: first.state, messages, more, latest });
    }
    const body = {
      ...first,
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

const list = () => screen.getByTestId("conversation-messages");

/** The messages the list has, the latest first, on screen or not. */
function listed(): string[] {
  return (list().props.data as Message[]).map((m) => m.text);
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
    await open(fetchFn);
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
  await open(fetchFn);
  await older();
  await away(() => server.arrive(19));
  expect(listed()).toEqual(server.ids().slice(0, 59));
  // And again, with nothing new.
  await away(() => {});
  expect(listed()).toEqual(server.ids().slice(0, 59));
});

test("what came as news counts: a page over it leaves no gap", async () => {
  const { server, fetchFn } = pagedApi(50);
  await open(fetchFn);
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
  const { server, fetchFn } = pagedApi(50);
  await open(fetchFn);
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
  await open(fetchFn);
  expect(server.reads).toBe(1);
  await away(() => server.arrive(35));
  expect(server.reads).toBe(2);
  await readAll();
  expect(server.reads).toBe(2);
});

test("one's own message sent at once on coming back hides no gap", async () => {
  const { server, fetchFn } = pagedApi(30);
  await open(fetchFn);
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
  await open(fetchFn);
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
  await open(fetchFn);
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
  await open(fetchFn);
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
  await open(fetchFn);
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
  const toOffset = jest.spyOn(FlatList.prototype, "scrollToOffset");
  const { server, fetchFn } = pagedApi(50);
  await open(fetchFn);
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
  const { server, fetchFn } = pagedApi(50);
  await open(fetchFn);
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
  const show = await open(fetchFn);
  await scrollTo(1_500);
  await away(() => server.arrive(35));
  expect(listed()[0]).toBe("Message 50");
  await show({ ...ada });
  expect(listed()).toEqual(server.ids().slice(0, PAGE_OF));
  expect(server.reads).toBe(2);
});
