import myPost from "@shaperoute/shared-types/fixtures/my-prevention-post.json";
import { render, screen } from "@testing-library/react-native";

import { PREVENTION_ON } from "../prevention/preventionOn";
import { exerciseNames, PreventionPost, preventionOfPost } from "./PreventionPost";

// TASK-634 part D: the tile of a «Prevention» routine done, in the Feed and
// on a profile. The app says it reads these posts (api/reads.ts) whether
// the section is on or not, so the tile of somebody else's post is drawn
// with the section off too.

// Off here, as on a phone whose section is not switched on.
jest.mock("../prevention/preventionOn", () => ({ PREVENTION_ON: false }));

const DONE = myPost.prevention as Parameters<typeof exerciseNames>[0];

test("a post is one by its source and its shape, nothing else", () => {
  expect(preventionOfPost({ source: "prevention", prevention: DONE })).toEqual(DONE);
  expect(preventionOfPost({ source: "routine", prevention: DONE })).toBeNull();
  expect(preventionOfPost({ source: "prevention", prevention: null })).toBeNull();
  expect(
    preventionOfPost({ source: "prevention", prevention: { ...DONE, zone: "neck" } }),
  ).toBeNull();
});

test("an exercise this version does not know is left out, never shown as a key", () => {
  const names = exerciseNames({
    ...DONE,
    exercises: ["prevShoulderOut", "fromANewerApp", "prevYtw"],
  });
  expect(names).toEqual(["Shoulder external rotation", "Prone Y-T-W"]);
});

test("with the section off, somebody else's post is drawn all the same", async () => {
  expect(PREVENTION_ON).toBe(false);
  await render(<PreventionPost done={DONE} description="Easy day" width={320} />);
  expect(screen.getByText("Prevention · Shoulder · 6 min")).toBeOnTheScreen();
  expect(screen.getByText("Easy day")).toBeOnTheScreen();
  expect(screen.getAllByTestId("prevention-post-exercise")).toHaveLength(6);
  expect(screen.getByText("Prone Y-T-W")).toBeOnTheScreen();
});

test("a post of unknown exercises only still shows its line", async () => {
  await render(
    <PreventionPost done={{ ...DONE, exercises: ["fromANewerApp"] }} width={320} />,
  );
  expect(screen.getByText("Prevention · Shoulder · 6 min")).toBeOnTheScreen();
  expect(screen.queryByTestId("prevention-post-exercise")).toBeNull();
});
