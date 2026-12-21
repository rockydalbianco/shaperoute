import { calendarChanges, nothingToDo, signature } from "./calendarDiff";
import type { WantedEvent } from "./calendarEvents";

// TASK-635 (ADR-0482): only the differences are written.

const A: WantedEvent = {
  key: "done:a",
  title: "Run",
  notes: "",
  allDay: false,
  startMs: 1000,
  endMs: 61_000,
};
const B: WantedEvent = { ...A, key: "plan:p:2026-12-24", title: "Push", allDay: true };

test("nothing written yet: everything is created", () => {
  const changes = calendarChanges([A, B], {});
  expect(changes).toEqual({ create: [A, B], update: [], remove: [] });
});

test("written as wanted: nothing to do", () => {
  const written = {
    [A.key]: { id: "e1", sig: signature(A) },
    [B.key]: { id: "e2", sig: signature(B) },
  };
  expect(nothingToDo(calendarChanges([A, B], written))).toBe(true);
});

test("a changed event is rewritten under its id", () => {
  const written = { [A.key]: { id: "e1", sig: signature(A) } };
  const longer = { ...A, endMs: 121_000 };
  expect(calendarChanges([longer], written)).toEqual({
    create: [],
    update: [{ id: "e1", event: longer }],
    remove: [],
  });
});

test("an event not wanted any more is taken away", () => {
  const written = {
    [A.key]: { id: "e1", sig: signature(A) },
    [B.key]: { id: "e2", sig: signature(B) },
  };
  expect(calendarChanges([A], written).remove).toEqual([{ key: B.key, id: "e2" }]);
});

test("the same key twice is written once", () => {
  expect(calendarChanges([A, { ...A, title: "Other" }], {}).create).toEqual([A]);
});

test("a key named as something every object has is no event written", () => {
  const odd = { ...A, key: "constructor" };
  expect(calendarChanges([odd], {}).create).toEqual([odd]);
});
