/**
 * The sports of a group with their line signs (TASK-510): the card, the
 * picture of a group without a photo, the words VoiceOver reads.
 */
import type { Group } from "@shaperoute/shared-types";
import found from "@shaperoute/shared-types/fixtures/groups.json";
import { render, screen } from "@testing-library/react-native";

import { GroupCard } from "./GroupCard";
import { groupIcon, sportsLabel } from "./groupText";

const GROUP = found.groups[0] as Group;

test("the names alone, read once; the first sport's sign for no photo", () => {
  expect(sportsLabel(["hiking", "walking"])).toBe("Hike · Walk");
  expect(groupIcon(GROUP)).toBe("hiking");
  expect(groupIcon({ sports: [] })).toBe("");
});

test("a card draws each sport's sign before its name, no emoji", async () => {
  await render(<GroupCard group={GROUP} onOpen={jest.fn()} />);
  expect(screen.getByLabelText("Hike · Walk")).toBeOnTheScreen();
  const hidden = { includeHiddenElements: true };
  expect(screen.getByText("Hike", hidden)).toBeTruthy();
  expect(screen.getByText("Walk", hidden)).toBeTruthy();
  // The picture's sign and the line's: hiking twice, walking once.
  expect(screen.getAllByTestId("sport-icon-hiking", hidden)).toHaveLength(2);
  expect(screen.getAllByTestId("sport-icon-walking", hidden)).toHaveLength(1);
  expect(screen.queryByText(/🥾|🚶/, hidden)).toBeNull();
});
