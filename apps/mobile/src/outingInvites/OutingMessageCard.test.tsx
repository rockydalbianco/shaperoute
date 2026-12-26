/**
 * An outing proposed in a chat (TASK-592 part E4b): its card, gone once it
 * is no longer to be seen, the list's line, what a screen reader hears; a
 * tap opens its page and closes the conversation. The messages are asked by
 * an app that says it reads one.
 */
import example from "@shaperoute/shared-types/fixtures/message-outing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type {
  Message,
  MessageAttachment,
  MessageOutingCard,
  Person,
  Session,
} from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { askedGroupRun, closeGroupRunPage } from "../groupRuns/groupRunDoor";
import { whenLabel } from "../groupRuns/GroupRunsRow";
import { attachmentLabel, messageLine } from "../messages/attachmentText";
import { ConversationScreen } from "../messages/ConversationScreen";
import { MessagesContext, type MessagesDoor } from "../messages/messagesDoor";
import { OutingMessageCard } from "./OutingMessageCard";

jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("../messages/dismissingModal").default,
}));

const GONE = "This outing is no longer available.";
const [shown, gone] = example.messages as unknown as Message[];
const card = (shown.attachment as unknown as { outing: MessageOutingCard }).outing;
const when = whenLabel(card.starts_at);

afterEach(closeGroupRunPage);

test("the card: title, sport, when; «You're going» once one goes", async () => {
  await render(<OutingMessageCard card={card} />);
  expect(screen.getByText("📍 Sunday walk by the lake")).toBeOnTheScreen();
  expect(screen.getByText(when)).toBeOnTheScreen();
  expect(screen.queryByText("You're going")).toBeNull();
  await screen.rerender(<OutingMessageCard card={{ ...card, i_am_going: true }} />);
  expect(screen.getByText("You're going")).toBeOnTheScreen();
});

test("the list says 📍 Outing, a screen reader hears the card", () => {
  expect(messageLine(shown)).toBe("📍 Outing");
  expect(attachmentLabel(shown.attachment as MessageAttachment)).toMatch(
    /^Sunday walk by the lake, /,
  );
  expect(attachmentLabel(gone.attachment as MessageAttachment)).toBe(GONE);
});

test("in the chat a tap opens its page and closes the chat; one gone opens nothing", async () => {
  const reads: string[] = [];
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    if (url.includes("/messages?") || url.endsWith("/messages")) {
      const headers = init?.headers as Record<string, string>;
      reads.push(headers["X-MuW-Reads"] ?? "");
    }
    return url.endsWith("/read")
      ? new Response(null, { status: 204 })
      : Response.json(example);
  }) as unknown as typeof fetch;
  const close = jest.fn();
  const door: MessagesDoor = {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: jest.fn(),
    },
    screen: null,
    openList: jest.fn(),
    openConversation: jest.fn(),
    back: jest.fn(),
    close,
    unread: { unread: 0, requests: 0 },
    recount: jest.fn(),
  };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <MessagesContext.Provider value={door}>
        <ConversationScreen
          person={example.person as Person}
          onBack={jest.fn()}
          fetchFn={fetchFn}
          apiKey={null}
          everyMs={3_600_000}
        />
      </MessagesContext.Provider>
    </SafeAreaProvider>,
  );
  await fireEvent.press(await screen.findByText(GONE));
  expect(askedGroupRun()).toBeNull();
  await fireEvent.press(screen.getByText("📍 Sunday walk by the lake"));
  expect(askedGroupRun()).toEqual({ id: card.id });
  expect(close).toHaveBeenCalledTimes(1);
  expect(reads[0]!.split(",")).toEqual(
    expect.arrayContaining(["post", "live", "outing"]),
  );
});
