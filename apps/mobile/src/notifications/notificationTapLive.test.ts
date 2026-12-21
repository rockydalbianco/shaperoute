/** The push of a planned live that started opens its live view (TASK-468
 * part B2b1). */
import push from "@shaperoute/shared-types/fixtures/planned-live-push-data.json";

import { tapTarget } from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";

test("«… is live» opens the live view of its share", () => {
  expect(tapTarget(push)).toEqual({
    kind: "live",
    shareId: push.share_id,
    plannedLiveId: push.planned_live_id,
  });
  expect(tapTarget({ ...push, share_id: "" })).toBeNull();
  expect(tapTarget({ kind: push.kind })).toBeNull();
});

test("the live target goes to openLive, and to nothing without it", () => {
  const openLive = jest.fn();
  const opens: Opens = {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
    openLive,
  };
  openTarget({ kind: "live", shareId: "s", plannedLiveId: "p" }, opens);
  expect(openLive).toHaveBeenCalledWith("s", "p");
  const { openLive: _none, ...without } = opens;
  expect(() =>
    openTarget({ kind: "live", shareId: "s", plannedLiveId: "p" }, without),
  ).not.toThrow();
  expect(opens.openPlay).not.toHaveBeenCalled();
});

// The cheers (TASK-592 part E2): the thanks opens the profile of who says
// it; a cheer carries only its live, and opens the app as it is.
test("the thanks for a cheer opens who says it; a cheer opens nothing", () => {
  const person = "8c1f7a52-3d4e-4b9a-9f61-2a7c0e5d9b13";
  expect(
    tapTarget({ kind: "live_cheer_thanks", public_id: person, username: "Ada_runs" }),
  ).toEqual({
    kind: "profile",
    person: { public_id: person, username: "Ada_runs", photo: null },
  });
  const share = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
  expect(tapTarget({ kind: "live_cheer", share_id: share })).toBeNull();
  expect(tapTarget({ kind: "live_cheer_many", share_id: share })).toBeNull();
});

// «{name} started: {sport}» (TASK-592 part E3): the live view of its share,
// with no planned live.
test("«… started» opens the live view of its share", () => {
  const share = "3f2b1c4d-5e6f-4a7b-8c9d-0e1f2a3b4c5d";
  expect(tapTarget({ kind: "live_started", share_id: share })).toEqual({
    kind: "live",
    shareId: share,
    plannedLiveId: null,
  });
  expect(tapTarget({ kind: "live_started", share_id: "nope" })).toBeNull();
  expect(tapTarget({ kind: "live_started" })).toBeNull();
  const openLive = jest.fn();
  openTarget(
    { kind: "live", shareId: share, plannedLiveId: null },
    {
      openDrawing: jest.fn(),
      openProfile: jest.fn(),
      openPlay: jest.fn(),
      openChallenge: jest.fn(),
      openLive,
    },
  );
  expect(openLive).toHaveBeenCalledWith(share, null);
});
