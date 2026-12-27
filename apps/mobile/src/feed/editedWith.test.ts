import { editedWith } from "./editedWith";

test("a drawing on the water is edited as a paddle, one on the streets as a run", () => {
  expect(editedWith("paddling", "running", true)).toBe("paddle");
  expect(editedWith("swimming", "cycling", true)).toBe("paddle");
  expect(editedWith("running", "paddling", true)).toBe("run");
});

test("a sport that can draw it stays", () => {
  expect(editedWith("cycling", "running", true)).toBeNull();
  expect(editedWith("running", "walking", true)).toBeNull();
  expect(editedWith("paddling", "paddling", true)).toBeNull();
  // An API of before says no activity.
  expect(editedWith(undefined, "paddling", true)).toBeNull();
  // Out of MuW for routes only the editor keeps the sport chosen.
  expect(editedWith("paddling", "running", false)).toBeNull();
});
