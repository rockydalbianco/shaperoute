import { bringing, editedWith, goingBack } from "./editedWith";

test("a drawing on the water is edited as a paddle, one on the streets as itself", () => {
  expect(editedWith("paddling", "running", true)).toBe("paddle");
  expect(editedWith("swimming", "cycling", true)).toBe("paddle");
  expect(editedWith("running", "paddling", true)).toBe("run");
  expect(editedWith("cycling", "paddling", true)).toBe("bike");
  expect(editedWith("hiking", "paddling", true)).toBe("walk");
  // None of the four follows it: a run, as for a new user.
  expect(editedWith("wheelchair", "paddling", true)).toBe("run");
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

test("nothing drawn, the sport of before comes back", () => {
  const kept = bringing(null, "run", "paddle");
  expect(goingBack(kept, "paddle")).toBe("run");
  // Another canoe opened from there: still the run.
  expect(goingBack(bringing(kept, "paddle", "paddle"), "paddle")).toBe("run");
});

test("a sport chosen since is left alone, and nothing brought gives nothing", () => {
  expect(goingBack(bringing(null, "run", "paddle"), "bike")).toBeNull();
  expect(goingBack(null, "run")).toBeNull();
  expect(bringing({ before: "run", brought: "paddle" }, "bike", "paddle").before).toBe(
    "bike",
  );
});
