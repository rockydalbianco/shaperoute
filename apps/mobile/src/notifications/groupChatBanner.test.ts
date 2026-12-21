import {
  closeGroupChat,
  closeGroupPage,
  openGroupChat,
  openGroupPage,
} from "../groups/groupDoor";
import { shownWhileOpen } from "./pushDevice";

// No banner for a message of the group chat on screen (TASK-537, O14).

const GROUP = "0b9f2a64-5d0e-4c3b-9b39-1f4f6a3c2d10";
const OTHER = "6e1d7c55-2a8b-4f0e-8c61-3d2b9a7e4f21";
const MESSAGE = { kind: "group_message", group_id: GROUP };

afterEach(() => closeGroupPage());

test("a message of the chat on screen shows no banner; of another group it does", () => {
  expect(shownWhileOpen(MESSAGE)).toBe(true);
  openGroupChat(GROUP);
  expect(shownWhileOpen(MESSAGE)).toBe(false);
  expect(shownWhileOpen({ kind: "group_message", group_id: OTHER })).toBe(true);
  // Another kind of the same group still shows.
  expect(shownWhileOpen({ kind: "group_run_new", group_id: GROUP })).toBe(true);
  closeGroupChat();
  expect(shownWhileOpen(MESSAGE)).toBe(true);
});

test("the group's page open, without its chat, still shows the banner", () => {
  openGroupPage(GROUP);
  expect(shownWhileOpen(MESSAGE)).toBe(true);
  openGroupChat(GROUP);
  expect(shownWhileOpen(MESSAGE)).toBe(false);
  closeGroupChat();
  expect(shownWhileOpen(MESSAGE)).toBe(true);
});
