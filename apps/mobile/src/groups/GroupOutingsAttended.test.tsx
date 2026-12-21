/**
 * «Past outings» on a group's page (TASK-612 part B, ADR-0476): «5 were
 * there» under a card whose outing someone added an activity to; nothing
 * under the others, and the cards as before without the counts.
 */
import outings from "@shaperoute/shared-types/fixtures/group-outings.json";
import type { GroupOuting } from "@shaperoute/shared-types";
import { render, screen } from "@testing-library/react-native";

import { GroupOutingsGrid } from "./GroupOutings";

const [ONE, TWO] = outings.upcoming as unknown as GroupOuting[];

test("a card says how many were there", async () => {
  await render(
    <GroupOutingsGrid
      runs={[ONE, TWO]}
      width={360}
      attended={
        new Map([
          [ONE.id, 5],
          [TWO.id, 0],
        ])
      }
    />,
  );
  expect(screen.getByTestId(`group-outing-attended-${ONE.id}`)).toHaveTextContent(
    "5 were there",
  );
  expect(screen.queryByTestId(`group-outing-attended-${TWO.id}`)).toBeNull();
});

test("one is said as one", async () => {
  await render(
    <GroupOutingsGrid runs={[ONE]} width={360} attended={new Map([[ONE.id, 1]])} />,
  );
  expect(screen.getByText("1 was there")).toBeTruthy();
});

test("without counts the cards are as before", async () => {
  await render(<GroupOutingsGrid runs={[ONE, TWO]} width={360} />);
  expect(screen.queryByText(/were there|was there/)).toBeNull();
  expect(screen.getByTestId(`group-runs-card-${ONE.id}`)).toBeTruthy();
});
