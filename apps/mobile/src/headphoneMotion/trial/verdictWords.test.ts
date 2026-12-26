import { flowQuality } from "../sports/quality";
import { motion } from "../sports/testMotion";
import { counted, verdictWords } from "./verdictWords";

// The flow of a recording in words (TASK-627).

const alive = (seconds: number) =>
  motion(seconds, (t) => ({
    rollDeg: 5 * Math.sin(t * 1.7),
    headingDeg: 4 * Math.sin(t * 0.9),
  }));

test("one hole, three holes", () => {
  expect(counted(1, "hole")).toBe("1 hole");
  expect(counted(3, "hole")).toBe("3 holes");
  expect(counted(0, "time")).toBe("0 times");
});

test("nothing recorded, and too little", () => {
  expect(verdictWords(flowQuality([]))).toEqual({
    verdict: "empty",
    title: "No samples",
    lines: [
      "The headphones sent nothing. Are they connected, and is one of them out of its case?",
    ],
  });
  const short = verdictWords(flowQuality(alive(4)));
  expect(short.title).toBe("Too short to say");
  expect(short.lines).toEqual([
    "101 samples in 4.0 s · 25.0 a second",
    "Record for at least ten seconds.",
  ]);
});

test("a good flow says what was good", () => {
  expect(verdictWords(flowQuality(alive(60)))).toEqual({
    verdict: "good",
    title: "Good flow",
    lines: [
      "1501 samples in 60.0 s · 25.0 a second",
      "No holes: the headphone sent all the time.",
    ],
  });
});

test("holes: how many, how long, and when the first one came", () => {
  const words = verdictWords(
    flowQuality(alive(60).filter((sample) => !(sample.t > 20 && sample.t < 22))),
  );
  expect(words.verdict).toBe("holes");
  expect(words.title).toBe("Flow with holes");
  expect(words.lines[1]).toBe("1 hole: the longest 2.0 s, the first after 20.0 s.");
});

test("a broken flow: every trouble, worst first", () => {
  const samples = alive(60)
    .filter((sample) => sample.t < 10 || sample.t > 50)
    .map((sample, index) => ({
      ...sample,
      side: index < 100 ? ("left" as const) : ("right" as const),
    }));
  const words = verdictWords(flowQuality(samples));
  expect(words.verdict).toBe("broken");
  expect(words.title).toBe("Broken flow");
  expect(words.lines.slice(1)).toEqual([
    "Only 33% of the time has samples.",
    "1 hole: the longest 40.1 s, the first after 10.0 s.",
    "The headphone read changed 1 time (left, right): the numbers before and after do not go together.",
  ]);
  const slow = verdictWords(
    flowQuality(alive(60).filter((_, index) => index % 5 === 0)),
  );
  expect(slow.lines[1]).toBe("Only 5.0 samples a second: about 25 are expected.");
});
