/** A group shape's push, or its line in the bell, opens the shape over its
 * group's page; switched off, the group's page as for the group's other
 * pushes (TASK-602 part C1). */
import type { GroupShapePushData } from "@shaperoute/shared-types";

import { askedGroup, closeGroupPage } from "../groups/groupDoor";
import { tapTarget } from "./notificationTap";
import { type Opens, openTarget } from "./openTarget";

let mockShapesOn = false;
jest.mock("../groupShapes/groupShapesOn", () => ({
  get GROUP_SHAPES_ON() {
    return mockShapesOn;
  },
}));

const GROUP = "0b4c1a52-6a1e-4c4e-9a43-3b1f1d2e7c10";
const SHAPE = "7f3e2d1c-5b4a-4f6e-8d9c-0a1b2c3d4e5f";

const KINDS: GroupShapePushData["kind"][] = [
  "group_shape_new",
  "group_shape_piece_done",
  "group_shape_done",
  "group_shape_ending",
];

function push(kind: GroupShapePushData["kind"]): GroupShapePushData {
  return { kind, group_shape_id: SHAPE, group_id: GROUP };
}

function opens(): Opens & { openGroup: jest.Mock } {
  return {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
    openGroup: jest.fn(),
  };
}

afterEach(() => {
  mockShapesOn = false;
  closeGroupPage();
});

test("each of the four pushes names the shape and its group", () => {
  for (const kind of KINDS) {
    expect(tapTarget(push(kind))).toEqual({
      kind: "group_shape",
      id: SHAPE,
      group: GROUP,
    });
  }
});

test("switched on, the shape opens over its group's page", () => {
  mockShapesOn = true;
  for (const kind of KINDS) {
    closeGroupPage();
    const all = opens();
    const target = tapTarget(push(kind));
    if (target !== null) openTarget(target, all);
    expect(askedGroup()).toEqual({ id: GROUP, shape: SHAPE });
    expect(all.openGroup).not.toHaveBeenCalled();
    expect(all.openPlay).not.toHaveBeenCalled();
  }
});

test("switched off, the group's page as today, no shape", () => {
  for (const kind of KINDS) {
    closeGroupPage();
    const all = opens();
    const target = tapTarget(push(kind));
    if (target !== null) openTarget(target, all);
    expect(all.openGroup).toHaveBeenCalledWith(GROUP);
    expect(askedGroup()).toBeNull();
    expect(all.openPlay).not.toHaveBeenCalled();
  }
});

test("switched off without openGroup, nothing opens and nothing breaks", () => {
  const none: Opens = {
    openDrawing: jest.fn(),
    openProfile: jest.fn(),
    openPlay: jest.fn(),
    openChallenge: jest.fn(),
  };
  expect(() =>
    openTarget({ kind: "group_shape", id: SHAPE, group: GROUP }, none),
  ).not.toThrow();
  expect(none.openPlay).not.toHaveBeenCalled();
  expect(askedGroup()).toBeNull();
});

test("a shape id that is not one opens the group's page alone", () => {
  mockShapesOn = true;
  for (const bad of ["", "not-an-id", `${SHAPE}x`]) {
    expect(
      tapTarget({ kind: "group_shape_new", group_shape_id: bad, group_id: GROUP }),
    ).toEqual({ kind: "group", id: GROUP });
  }
  expect(tapTarget({ kind: "group_shape_done", group_id: GROUP })).toEqual({
    kind: "group",
    id: GROUP,
  });
  expect(
    tapTarget({ kind: "group_shape_done", group_shape_id: 7, group_id: GROUP }),
  ).toEqual({
    kind: "group",
    id: GROUP,
  });
});

test("without a good group, nothing at all", () => {
  // The API sends "" when the group is missing (push.py, _data).
  for (const group of ["", "not-an-id", null, 12]) {
    expect(
      tapTarget({
        kind: "group_shape_piece_done",
        group_shape_id: SHAPE,
        group_id: group,
      }),
    ).toBeNull();
  }
  expect(tapTarget({ kind: "group_shape_ending", group_shape_id: SHAPE })).toBeNull();
});
