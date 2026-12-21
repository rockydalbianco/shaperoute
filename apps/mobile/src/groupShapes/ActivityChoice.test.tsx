/**
 * «Use an activity I did» (TASK-602 part B): only the activities the API
 * would take, the newest first; a tap gives back the activity's key.
 */
import type { GroupShape } from "@shaperoute/shared-types";
import activities from "@shaperoute/shared-types/fixtures/activities.json";
import fixture from "@shaperoute/shared-types/fixtures/group-shape.json";
import { fireEvent, render, screen } from "@testing-library/react-native";

import type { Activity } from "../api/activities";
import { fakeApi, SignedIn } from "../groups/testing";
import { ActivityChoice, drawingActivities, sameSport } from "./ActivityChoice";

const SHAPE = fixture as unknown as GroupShape;
const RUN = activities.activities[0] as unknown as Activity;

test("on foot and by bike are one sport each, as the API says", () => {
  expect(sameSport("running", "walking")).toBe(true);
  expect(sameSport("hiking", "running")).toBe(true);
  expect(sameSport("cycling", "mountain_biking")).toBe(true);
  expect(sameSport("running", "cycling")).toBe(false);
  expect(sameSport("swimming", "swimming")).toBe(true);
  expect(sameSport("swimming", "running")).toBe(false);
});

test("recorded with MuW, of the shape's sport, within its days", () => {
  const inside = "2026-12-10T07:00:00Z";
  const kept = drawingActivities(SHAPE, [
    { ...RUN, id: "a", started_at: inside },
    { ...RUN, id: "b", started_at: inside, activity: "walking" },
    { ...RUN, id: "c", started_at: inside, activity: "cycling" },
    { ...RUN, id: "d", started_at: inside, source: "file" },
    { ...RUN, id: "e", started_at: inside, source: "manual" },
    { ...RUN, id: "f", started_at: "2026-12-09T07:59:00Z" },
    { ...RUN, id: "g", started_at: "2026-12-16T08:01:00Z" },
    { ...RUN, id: "h", started_at: inside, source: "muw", activity: undefined },
  ]);
  expect(kept.map((one) => one.id)).toEqual(["a", "b", "h"]);
});

test("the list, empty when nothing fits, and a tap gives the key", async () => {
  const body = {
    ...activities,
    activities: [{ ...RUN, id: "inside0001", started_at: "2026-12-10T07:00:00Z" }],
  };
  const { fetchFn } = fakeApi({ "GET /me/activities?limit=50": { status: 200, body } });
  const onChosen = jest.fn();
  await render(
    <SignedIn>
      <ActivityChoice
        shape={SHAPE}
        onClose={() => {}}
        onChosen={onChosen}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SignedIn>,
  );
  expect(await screen.findByText("Use an activity I did")).toBeTruthy();
  await fireEvent.press(await screen.findByTestId("group-shape-activity-inside0001"));
  expect(onChosen).toHaveBeenCalledWith("inside0001");
});

test("none in the shape's days: «No activities yet»", async () => {
  const { fetchFn } = fakeApi({
    "GET /me/activities?limit=50": { status: 200, body: activities },
  });
  await render(
    <SignedIn>
      <ActivityChoice
        shape={SHAPE}
        onClose={() => {}}
        onChosen={() => {}}
        fetchFn={fetchFn}
        apiKey={null}
      />
    </SignedIn>,
  );
  expect(await screen.findByText("No activities yet")).toBeTruthy();
});
