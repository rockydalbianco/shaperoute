/**
 * The chat of a group (TASK-495 part E, docs/GRUPPI.md §15): its messages
 * with the name of who wrote, one's own written and sent, read marked, a
 * message deleted by an admin, nothing for who is outside.
 */
import { CLIENT_KEY_PATTERN } from "@shaperoute/shared-types";
import chatMessage from "@shaperoute/shared-types/fixtures/group-chat-messages.json";
import sent from "@shaperoute/shared-types/fixtures/group-chat-message.json";
import mediaExample from "@shaperoute/shared-types/fixtures/message-media.json";
import { fireEvent, render, screen, waitFor } from "@testing-library/react-native";

import type { Upload } from "../api/messageMedia";
import type { Rhythm } from "../messages/conversationReading";
import type { pickMessageFile } from "../messages/pickMessageMedia";
import { GroupChat } from "./GroupChat";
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
  }: {
    onBack?: () => void;
    onOpenGroup?: () => void;
    pick?: typeof pickMessageFile;
    upload?: Upload;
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
        rhythm={SLOW}
        pick={pick}
        upload={upload}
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
