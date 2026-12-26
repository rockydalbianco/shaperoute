import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { PreventionDone } from "./PreventionDone";

// TASK-634 part D: «Routine done». «Post to Feed» is on from the start (the
// user's choice of 2026-12-21) and says what others will see.

const DONE = { zone: "knee" as const, minutes: 7, exercises: ["prevWallSit"] };

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

test("the switch is on from the start, with the line under it: «Done» posts", async () => {
  const onClose = jest.fn();
  await render(<PreventionDone done={DONE} canPost onClose={onClose} />);
  expect(screen.getByText("Routine done")).toBeOnTheScreen();
  expect(screen.getByText("Prevention · Knee · 7 min")).toBeOnTheScreen();
  expect(screen.getByTestId("prevention-done-post").props.value).toBe(true);
  expect(
    screen.getByText(
      "People who see your posts will see the body area and the exercises.",
    ),
  ).toBeOnTheScreen();
  await press("prevention-done-close");
  expect(onClose).toHaveBeenCalledWith(true);
});

test("turned off, the routine stays on the phone", async () => {
  const onClose = jest.fn();
  await render(<PreventionDone done={DONE} canPost onClose={onClose} />);
  await act(async () => {
    fireEvent(screen.getByTestId("prevention-done-post"), "valueChange", false);
  });
  await press("prevention-done-close");
  expect(onClose).toHaveBeenCalledWith(false);
});

test("nobody signed in: no switch, nothing to post", async () => {
  const onClose = jest.fn();
  await render(<PreventionDone done={DONE} canPost={false} onClose={onClose} />);
  expect(screen.queryByTestId("prevention-done-post")).toBeNull();
  await press("prevention-done-close");
  expect(onClose).toHaveBeenCalledWith(false);
});
