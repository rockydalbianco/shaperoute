import conversationsExample from "@shaperoute/shared-types/fixtures/conversations.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session } from "@shaperoute/shared-types";
import { render, screen, within } from "@testing-library/react-native";
import { StyleSheet } from "react-native";

import type { AccountState } from "../account/useAccount";
import { MessagesContext, useMessagesOf } from "../messages/messagesDoor";
import { color } from "../theme/tokens";
import { MessagesPage } from "./MessagesPage";

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);

// «New message» on the tab «Messages» (TASK-523 part F3a, the user's choice
// 21): filled with the green of «Messages», a pencil and the words in the
// page's colour.

const URL = "http://api";
const signedIn: AccountState = { status: "signedIn", session: session as Session };
const account = { state: signedIn, sessionEnded: jest.fn() };

const answers: Record<string, unknown> = {
  "GET /me/conversations/unread": { unread: 0, requests: 0 },
  "GET /me/conversations?box=inbox&with=attachments": conversationsExample,
};

const fetchFn = jest.fn(async (input: string, init?: RequestInit) => {
  const call = `${init?.method ?? "GET"} ${input.replace(URL, "")}`;
  if (!(call in answers)) {
    throw new Error(`Not in this test: ${call}`);
  }
  return Response.json(answers[call]);
}) as unknown as jest.Mock;

function Harness() {
  const door = useMessagesOf(URL, account, { fetchFn, key: null, everyMs: 3_600_000 });
  return (
    <MessagesContext.Provider value={door}>
      <MessagesPage active fetchFn={fetchFn} apiKey={null} />
    </MessagesContext.Provider>
  );
}

test("«New message» is filled with green, with a pencil, its words in the page's colour", async () => {
  await render(<Harness />);
  const write = await screen.findByTestId("messages-new");
  expect(StyleSheet.flatten(write.props.style).backgroundColor).toBe(
    color.section.messages,
  );
  expect(
    StyleSheet.flatten(within(write).getByText("New message").props.style).color,
  ).toBe(color.background);
  const pencil = within(write).getByTestId("messages-new-pencil", {
    includeHiddenElements: true,
  });
  expect(StyleSheet.flatten(pencil.props.style).tintColor).toBe(color.background);
  // The pencil is a drawing: the button says only its words.
  expect(screen.getByRole("button", { name: "New message" })).toBe(write);
});
