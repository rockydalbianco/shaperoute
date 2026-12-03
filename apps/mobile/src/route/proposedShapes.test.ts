/**
 * The shapes the app no longer proposes (TASK-551, ADR-0434): the fox, the
 * medal and the bell stay in the catalogue and leave what is offered.
 */
import { SHAPES } from "@shaperoute/shared-types";

import {
  HIDDEN_SHAPES,
  isHiddenShape,
  PROPOSED_SHAPES,
  proposedWith,
} from "./proposedShapes";

test("the three hidden shapes are still shapes of the catalogue", () => {
  expect([...HIDDEN_SHAPES].sort()).toEqual(["bell", "fox_head", "medal"]);
  for (const shape of HIDDEN_SHAPES) {
    expect(SHAPES).toContain(shape);
    expect(isHiddenShape(shape)).toBe(true);
  }
});

test("what is proposed is the catalogue without them, in its order", () => {
  expect(PROPOSED_SHAPES).toHaveLength(SHAPES.length - HIDDEN_SHAPES.length);
  expect(PROPOSED_SHAPES).toEqual(SHAPES.filter((s) => !HIDDEN_SHAPES.includes(s)));
  expect(PROPOSED_SHAPES.slice(0, 3)).toEqual(SHAPES.slice(0, 3));
  expect(isHiddenShape("heart")).toBe(false);
});

test("a hidden shape already chosen stays in sight, after the others", () => {
  expect(proposedWith(null)).toBe(PROPOSED_SHAPES);
  expect(proposedWith("heart")).toBe(PROPOSED_SHAPES);
  expect(proposedWith("fox_head")).toEqual([...PROPOSED_SHAPES, "fox_head"]);
});

test("a sport's own shapes get a hidden one chosen only when they lack it", () => {
  const four = ["heart", "circle", "star", "moon"] as const;
  expect(proposedWith("heart", four)).toBe(four);
  expect(proposedWith("bell", four)).toEqual([...four, "bell"]);
  expect(proposedWith("bell", SHAPES)).toBe(SHAPES);
});
