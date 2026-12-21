import messagesExample from "@shaperoute/shared-types/fixtures/messages.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { MessagesPage, Person, Session } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";
import { StyleSheet, type ViewStyle } from "react-native";

import type { AccountState } from "../account/useAccount";
import { color, glass } from "../theme/tokens";
import { useGlassMode } from "../ui/useGlassMode";
import { ConversationScreen } from "./ConversationScreen";
import { MessagesContext, type MessagesDoor } from "./messagesDoor";
import { NewMessage } from "./NewMessage";
import { SendToFriend } from "./SendToFriend";

// The buttons of the messages in the glass look (TASK-561 slice 4,
// ADR-0441, the user's direction B): «Close» of «New message» and of «Send
// to…», the first words of an empty conversation and the answers to a
// request are veiled glass with their rim, the light on top and a short
// shadow; «Send» keeps its colour and takes the light and the shadow. With
// «Reduce Transparency» they stay as flat as before. The rows of people and
// the bubbles are no buttons of this kind: they stay as they are.

jest.mock("../ui/useGlassMode", () => ({
  ...jest.requireActual("../ui/useGlassMode"),
  useGlassMode: jest.fn(),
}));
jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("react-native/Libraries/Modal/Modal", () => ({
  __esModule: true,
  default: jest.requireActual("./dismissingModal").default,
}));

beforeEach(() => jest.mocked(useGlassMode).mockReturnValue("glass"));

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const page = { ...(messagesExample as MessagesPage), next: null };
const ada = page.person as Person;

const door: MessagesDoor = {
  apiUrl: URL,
  account: { state: signedIn, sessionEnded: jest.fn() },
  screen: null,
  openList: jest.fn(),
  openConversation: jest.fn(),
  back: jest.fn(),
  close: jest.fn(),
  unread: { unread: 0, requests: 0 },
  recount: jest.fn(),
};

const styleOf = (name: string | RegExp) =>
  StyleSheet.flatten(screen.getByRole("button", { name }).props.style) as ViewStyle;

const shadows = (style: ViewStyle) =>
  Array.isArray(style.boxShadow) ? style.boxShadow : [];

function expectGlass(style: ViewStyle) {
  expect(style).toMatchObject({
    backgroundColor: glass.fill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  });
  expect(shadows(style)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ inset: true, color: glass.rimTop }),
      expect.objectContaining({ offsetY: 2, color: glass.shadow }),
    ]),
  );
}

function expectFlat(style: ViewStyle) {
  expect(style.backgroundColor).toBe(color.surfaceRaised);
  expect(shadows(style)).toEqual([]);
}

/** The conversation with Ada, answered with `answer` for its messages. */
async function conversation(answer: object) {
  const fetchFn = jest.fn(async (_input: string, init?: RequestInit) =>
    init?.method === "PUT"
      ? new Response(null, { status: 204 })
      : Response.json({ ...page, ...answer }),
  );
  await render(
    <MessagesContext.Provider value={door}>
      <ConversationScreen
        person={ada}
        onBack={jest.fn()}
        fetchFn={fetchFn as unknown as typeof fetch}
        apiKey={null}
        everyMs={60_000}
      />
    </MessagesContext.Provider>,
  );
}

const empty = { people: [], conversations: [], next: null, total: 0 };
const listing = (async () => Response.json(empty)) as unknown as typeof fetch;

async function newMessageClose() {
  await render(
    <MessagesContext.Provider value={door}>
      <NewMessage onClose={jest.fn()} fetchFn={listing} apiKey={null} />
    </MessagesContext.Provider>,
  );
  await screen.findByRole("header", { name: "New message" });
  return styleOf("Close");
}

async function sendToClose() {
  await render(
    <MessagesContext.Provider value={door}>
      <SendToFriend
        post={{
          id: "0b7e5a94-6c1d-4f38-8e2a-9d4c1f6b3a57",
          author: { public_id: "c2a9f4d1", username: "cleo" },
          everyone: true,
        }}
        onClose={jest.fn()}
        fetchFn={listing}
        apiKey={null}
      />
    </MessagesContext.Provider>,
  );
  await screen.findByText("Send to…");
  return styleOf("Close");
}

test("«Close» of «New message» is glass", async () => {
  expectGlass(await newMessageClose());
});

test("«Close» of «Send to…» is glass", async () => {
  expectGlass(await sendToClose());
});

test("with «Reduce Transparency» «Close» of «New message» stays flat", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  expectFlat(await newMessageClose());
});

test("with «Reduce Transparency» «Close» of «Send to…» stays flat", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  expectFlat(await sendToClose());
});

test("the first words of an empty conversation are glass", async () => {
  await conversation({ messages: [] });
  await screen.findByText("Say hi to Ada_runs.");
  expectGlass(styleOf("Hi Ada_runs!"));
  expectGlass(styleOf("Shall we run together?"));
});

test("the answers to a request are glass", async () => {
  await conversation({ state: "request" });
  await screen.findByRole("button", { name: "Accept" });
  for (const name of ["Accept", "Delete", "Block"]) {
    expectGlass(styleOf(name));
  }
});

test("with «Reduce Transparency» the answers to a request stay flat", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await conversation({ state: "request" });
  await screen.findByRole("button", { name: "Accept" });
  expectFlat(styleOf("Accept"));
});

test("«Send» keeps its colour and takes the light and the shadow", async () => {
  await conversation({});
  await screen.findByLabelText("Message");
  const send = styleOf("Send");
  expect(send.backgroundColor).toBe(color.section.messages);
  expect(send.borderWidth).toBeUndefined();
  expect(shadows(send)).toEqual(
    expect.arrayContaining([
      expect.objectContaining({ inset: true, color: glass.rimTop }),
      expect.objectContaining({ offsetY: 2, color: glass.shadow }),
    ]),
  );
});

test("with «Reduce Transparency» «Send» has no light or shadow", async () => {
  jest.mocked(useGlassMode).mockReturnValue("solid");
  await conversation({});
  await screen.findByLabelText("Message");
  expect(shadows(styleOf("Send"))).toEqual([]);
});
