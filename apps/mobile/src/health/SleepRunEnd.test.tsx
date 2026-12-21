import type { SleepSummary } from "@shaperoute/shared-types";
import summary from "@shaperoute/shared-types/fixtures/sleep-summary.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { color } from "../theme/tokens";
import { useReduceMotion } from "../ui/useReduceMotion";
import { SleepRunEnd } from "./SleepRunEnd";

// «Sleep last night» at the end of an activity with the score as a ring
// (TASK-523 part G1): in the sport's colour when given, neutral at the gym
// and at the pool; the switch as before.

jest.mock("../ui/useReduceMotion");
jest.mocked(useReduceMotion).mockReturnValue(true);

const NIGHT = summary as SleepSummary;
const hidden = { includeHiddenElements: true };

test("the score fills its ring, of 100, beside the switch", async () => {
  const onShown = jest.fn();
  await render(
    <SleepRunEnd night={NIGHT} shown onShown={onShown} colour={color.section.draw} />,
  );
  expect(screen.getByTestId("sleep-run-end-ring-value", hidden)).toHaveTextContent(
    String(NIGHT.score),
  );
  // The ring's line is the sport's colour.
  expect(JSON.stringify(screen.toJSON())).toContain(color.section.draw);
  await fireEvent.press(screen.getByRole("switch", { name: "Sleep last night" }));
  expect(onShown).toHaveBeenCalledWith(false);
});

test("the ring is a picture of the line, which screen readers read", async () => {
  await render(<SleepRunEnd night={NIGHT} shown onShown={jest.fn()} />);
  expect(screen.queryByTestId("sleep-run-end-ring")).toBeNull();
  expect(screen.getByTestId("sleep-run-end-ring", hidden)).toBeTruthy();
  // Without a colour, neutral: the text's, never a section's.
  expect(JSON.stringify(screen.toJSON())).not.toContain(color.section.draw);
});

test("no night, nothing", async () => {
  await render(<SleepRunEnd night={null} shown onShown={jest.fn()} />);
  expect(screen.queryByTestId("sleep-run-end", hidden)).toBeNull();
});
