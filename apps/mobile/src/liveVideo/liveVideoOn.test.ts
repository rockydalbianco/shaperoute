/**
 * The video of a live in the app (TASK-667): off until part E, with the
 * user's yes.
 */
import { LIVE_VIDEO_ON, liveVideoOn } from "./liveVideoOn";

test("the video of a live is off", () => {
  expect(LIVE_VIDEO_ON).toBe(false);
  expect(liveVideoOn()).toBe(false);
});
