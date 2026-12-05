import chats from "@shaperoute/shared-types/fixtures/group-chats.json";
import type { GroupChat } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { GroupChatRow } from "./GroupChatRow";

// A group's chat in «Messages» (TASK-540, E3): without a photo, its sign is
// its sport, as on its card; from an API of before, the plain sign.

const chat = chats.chats[0] as GroupChat;

test("a group without a photo shows its sport's sign", async () => {
  await render(
    <GroupChatRow
      chat={{ ...chat, group: { ...chat.group, photo: null, sports: ["hiking"] } }}
    />,
  );
  expect(screen.getByTestId("group-icon")).toBeOnTheScreen();
  expect(
    screen.getByTestId("sport-icon-hiking", { includeHiddenElements: true }),
  ).toBeOnTheScreen();
});

test("without sports, as from an API of before, the plain sign stays", async () => {
  await render(
    <GroupChatRow chat={{ ...chat, group: { ...chat.group, photo: null } }} />,
  );
  expect(screen.getByTestId("group-icon")).toBeOnTheScreen();
  expect(
    screen.queryByTestId("sport-icon-hiking", { includeHiddenElements: true }),
  ).toBeNull();
});
