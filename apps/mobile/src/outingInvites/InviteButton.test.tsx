/**
 * «Invite» on the card of the Live map (TASK-592 part E4b): only in a
 * conversation already open, asked once when the card opens; no answer, a
 * late one or an error is no button and no word.
 */
import type { ConversationState } from "@shaperoute/shared-types";
import page from "@shaperoute/shared-types/fixtures/message-outing.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { INVITE_WAIT_MS, InviteButton } from "./InviteButton";

const PERSON = page.person.public_id;

function api(fetchFn: jest.Mock) {
  return {
    baseUrl: "http://api",
    token: "t",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

function saying(state: ConversationState) {
  return jest.fn(async (_url: string, _init?: RequestInit) =>
    Response.json({ ...page, state }),
  );
}

async function settle(ms = 0) {
  await act(async () => {
    await jest.advanceTimersByTimeAsync(ms);
  });
}

beforeEach(() => jest.useFakeTimers());
afterEach(() => jest.useRealTimers());

test("in an open conversation there is «Invite», and a tap says so", async () => {
  const fetchFn = saying("open");
  const onPress = jest.fn();
  await render(<InviteButton api={api(fetchFn)} publicId={PERSON} onPress={onPress} />);
  await settle();
  expect(fetchFn).toHaveBeenCalledTimes(1);
  // The page of the messages, read: nothing is marked as read.
  expect(fetchFn.mock.calls[0]![0]).toContain(`/conversations/${PERSON}/messages`);
  expect(fetchFn.mock.calls[0]![1]?.method ?? "GET").toBe("GET");
  await fireEvent.press(screen.getByRole("button", { name: "Invite" }));
  expect(onPress).toHaveBeenCalledTimes(1);
});

test.each(["first", "waiting", "request"] as const)(
  "a conversation that is «%s» has no «Invite»",
  async (state) => {
    await render(
      <InviteButton api={api(saying(state))} publicId={PERSON} onPress={jest.fn()} />,
    );
    await settle();
    expect(screen.toJSON()).toBeNull();
  },
);

test("asked once: the map that refreshes the card asks nothing more", async () => {
  const fetchFn = saying("open");
  const button = () => (
    <InviteButton api={api(fetchFn)} publicId={PERSON} onPress={jest.fn()} />
  );
  await render(button());
  await settle();
  for (let n = 0; n < 3; n += 1) {
    // A new `api` object each time, as the map's screen may give.
    await screen.rerender(button());
    await settle(30_000);
  }
  expect(fetchFn).toHaveBeenCalledTimes(1);
  expect(screen.getByRole("button", { name: "Invite" })).toBeOnTheScreen();
});

test("no network, or a server that fails: nothing at all", async () => {
  const failing = [
    jest.fn(async () => {
      throw new Error("offline");
    }),
    jest.fn(async () => Response.json({}, { status: 500 })),
  ];
  for (const fetchFn of failing) {
    await render(
      <InviteButton api={api(fetchFn)} publicId={PERSON} onPress={jest.fn()} />,
    );
    await settle();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(screen.toJSON()).toBeNull();
    await screen.unmount();
  }
});

test("an answer that comes late is dropped: the card does not move", async () => {
  let answer: (response: Response) => void = () => {};
  const fetchFn = jest.fn(() => new Promise<Response>((done) => (answer = done)));
  await render(
    <InviteButton api={api(fetchFn)} publicId={PERSON} onPress={jest.fn()} />,
  );
  await settle(INVITE_WAIT_MS + 1);
  answer(Response.json({ ...page, state: "open" }));
  await settle();
  expect(screen.toJSON()).toBeNull();
});
