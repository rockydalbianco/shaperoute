import { sessionsWith } from "./sessions";
import { suggestedSession } from "./suggested";

// TASK-676 part D2: what «Today» of the Pilates mode proposes.

const day = (n: number, hour = 9) => new Date(2026, 11, n, hour);

test("the same all day long, another one the day after", () => {
  expect(suggestedSession(day(3, 0), [])).toBe(suggestedSession(day(3, 23), []));
  expect(suggestedSession(day(4), [])).not.toBe(suggestedSession(day(3), []));
});

test("only what can be done with the tools one has, and never an intense one", () => {
  const over = (owned: Parameters<typeof suggestedSession>[1]) =>
    new Set(Array.from({ length: 31 }, (_, n) => suggestedSession(day(n + 1), owned)));
  const onMat = [...over([])];
  expect(onMat.every(({ tool }) => tool === "mat")).toBe(true);
  expect(onMat.some(({ level }) => level === "intense")).toBe(false);
  const withRing = sessionsWith(["ring"]).filter(({ level }) => level !== "intense");
  expect(over(["ring"])).toEqual(new Set(withRing));
});
