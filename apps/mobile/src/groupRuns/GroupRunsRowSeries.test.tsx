/**
 * A date of a repeating outing on a card (TASK-610 part B2): «Every Tuesday
 * · 19:00» under its day, heard too; nothing on an outing alone nor with
 * the switch off.
 */
import type { GroupOuting, Session } from "@shaperoute/shared-types";
import row from "@shaperoute/shared-types/fixtures/group-runs.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import { render, screen } from "@testing-library/react-native";

import { FollowsContext, type FollowsDoor } from "../social/followsDoor";
import { GroupRunsRow } from "./GroupRunsRow";
import { repeatLine } from "./groupSeries";

const mockOn = { value: true };
jest.mock("./groupSeriesOn", () => ({
  get GROUP_SERIES_ON() {
    return mockOn.value;
  },
}));

afterEach(() => {
  mockOn.value = true;
});

const [FIRST, SECOND] = row.group_runs as unknown as [GroupOuting, GroupOuting];
const DATE: GroupOuting = {
  ...FIRST,
  series_id: "6f1c2a4e-8b3d-4e5f-9a7b-1c2d3e4f5a6b",
  series_n: 0,
  series_every_weeks: 2,
};

async function shown(runs: GroupOuting[]) {
  const follows = {
    apiUrl: "http://api",
    account: {
      state: { status: "signedIn", session: session as Session },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
  await render(
    <FollowsContext.Provider value={follows}>
      <GroupRunsRow runs={runs} />
    </FollowsContext.Provider>,
  );
}

test("a date of a series says its rhythm, an outing alone does not", async () => {
  await shown([DATE, SECOND]);
  const line = repeatLine(DATE)!;
  expect(line).toContain("Every other ");
  expect(screen.getByTestId(`group-runs-repeat-${DATE.id}`)).toHaveTextContent(line);
  expect(
    screen.getByTestId(`group-runs-card-${DATE.id}`).props.accessibilityLabel,
  ).toContain(line);
  expect(screen.queryByTestId(`group-runs-repeat-${SECOND.id}`)).toBeNull();
});

test("with the switch off the card is as before", async () => {
  mockOn.value = false;
  await shown([DATE]);
  expect(screen.queryByTestId(`group-runs-repeat-${DATE.id}`)).toBeNull();
  expect(
    screen.getByTestId(`group-runs-card-${DATE.id}`).props.accessibilityLabel,
  ).not.toContain("Every");
});
