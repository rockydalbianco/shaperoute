/**
 * The chat of a group (TASK-495 part E, docs/GRUPPI.md §15): its messages
 * with the name of who wrote, one's own written and sent, read marked, a
 * message deleted by an admin, nothing for who is outside.
 */
import chatMessage from "@shaperoute/shared-types/fixtures/group-chat-messages.json";
import sent from "@shaperoute/shared-types/fixtures/group-chat-message.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Rhythm } from "../messages/conversationReading";
import { GroupChat } from "./GroupChat";
import { fakeApi, SignedIn } from "./testing";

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
  { onBack = jest.fn(), onOpenGroup = jest.fn() } = {},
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
