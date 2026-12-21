import conversationsExample from "@shaperoute/shared-types/fixtures/conversations.json";
import groupChatsExample from "@shaperoute/shared-types/fixtures/group-chats.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { ConversationsPage, GroupChats, Session } from "@shaperoute/shared-types";
import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { AccountState } from "../account/useAccount";
import { settingsGroupFace } from "../settings/settingsGroup";
import { color, radius } from "../theme/tokens";
import { ConversationList } from "./ConversationList";
import { MessagesContext, type MessagesDoor } from "./messagesDoor";

// TASK-523 F3b (ADR-0417): the list as the iPhone's «Settings». «Message
// requests» is a row in a card of its own with the orange square of the
// Profile's requests; the conversations, and the chats of one's groups, sit
// in one card, a thin line between two.

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const conversations = (conversationsExample as ConversationsPage).conversations;
const chats = (groupChatsExample as GroupChats).chats;

function door(requests: number): MessagesDoor {
  return {
    apiUrl: URL,
    account: { state: signedIn, sessionEnded: jest.fn() },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close: jest.fn(),
    unread: { unread: 0, requests },
    recount: jest.fn(),
  };
}

/** The conversations, and the group chats when `withChats`. */
function fetchOf(page: Partial<ConversationsPage>, withChats = true) {
  return jest.fn(async (url: string) =>
    String(url).includes("/me/group-chats")
      ? Response.json(
          withChats ? groupChatsExample : { ...groupChatsExample, chats: [] },
        )
      : Response.json({ conversations: [], next: null, total: 0, ...page }),
  );
}

async function show(fetchFn: jest.Mock, requests = 2) {
  await render(
    <MessagesContext.Provider value={door(requests)}>
      <ConversationList
        box="inbox"
        onOpen={jest.fn()}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
      />
    </MessagesContext.Provider>,
  );
}

const flat = (testID: string) =>
  StyleSheet.flatten(
    screen.getByTestId(testID, { includeHiddenElements: true }).props.style,
  );

describe("the list of conversations as «Settings» (TASK-523 F3b)", () => {
  it("puts «Message requests» in a card of its own, with the orange square", async () => {
    await show(fetchOf({ conversations }));
    await screen.findByText(conversations[0].person.username);

    const card = StyleSheet.flatten(
      screen.getByTestId("message-requests-card").props.style,
    );
    const face = settingsGroupFace("glass");
    expect(card.backgroundColor).toBe(color.surface);
    expect(card.borderRadius).toBe(radius.group);
    expect(card.backgroundColor).toBe(face.backgroundColor);

    expect(flat("message-requests-square").backgroundColor).toBe(color.hue.orange);
    expect(flat("message-requests-sign").tintColor).toBe(color.background);

    // Still one button, said as before; the square is a picture only.
    const row = screen.getByRole("button", { name: "Message requests, 2 waiting" });
    expect(
      within(screen.getByTestId("message-requests-card")).getByText("2"),
    ).toBeTruthy();
    expect(row).toBeTruthy();
  });

  it("puts the conversations and the group chats in one card, a line between two", async () => {
    await show(fetchOf({ conversations }));
    await screen.findByText(conversations[0].person.username);
    await screen.findByText(chats[0].group.name);

    const card = screen.getByTestId("conversations-card");
    expect(StyleSheet.flatten(card.props.style).borderRadius).toBe(radius.group);
    expect(within(card).getByText(conversations[0].person.username)).toBeTruthy();
    expect(within(card).getByText(chats[0].group.name)).toBeTruthy();
    // Not the requests: those keep their own card.
    expect(within(card).queryByText("Message requests")).toBeNull();

    // Each row has the hairline of a row of «Settings» on top.
    const row = screen.getByRole("button", {
      name: new RegExp(`^${conversations[0].person.username}`),
    });
    const cell = StyleSheet.flatten(row.parent?.props.style);
    expect(cell.borderTopWidth).toBe(StyleSheet.hairlineWidth);
    expect(cell.borderTopColor).toBe(color.hairline);
  });

  it("keeps the red of the badge for what is unread", async () => {
    const unread = { ...conversations[0], unread: true, unread_count: 3 };
    await show(fetchOf({ conversations: [unread] }, false));
    await screen.findByText(unread.person.username);
    expect(flat("conversation-unread-count").backgroundColor).toBe(color.badge);
  });

  it("draws no card when there is nothing to show", async () => {
    await show(fetchOf({ conversations: [] }, false), 0);
    await screen.findByTestId("messages-empty");
    expect(screen.queryByTestId("conversations-card")).toBeNull();
    expect(screen.getByTestId("message-requests-card")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Message requests" })).toBeTruthy();
  });
});
