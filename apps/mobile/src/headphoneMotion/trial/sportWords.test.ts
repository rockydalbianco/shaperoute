import { metricsOf, SPORTS } from "../sports/report";
import { motion } from "../sports/testMotion";
import { series } from "../sports/testSeries";
import { sportWords } from "./sportWords";

// A sport's numbers in words (TASK-627).

const TURN = (2 * Math.PI) / 4;

test("a ski descent in words", () => {
  const samples = motion(40, (t) => ({
    rollDeg: 30 * Math.sin(TURN * t),
    headingDeg: (-40 / TURN) * Math.cos(TURN * t),
  }));
  const lines = sportWords("ski", metricsOf("ski", samples));
  expect(lines[0]).toBe("Turns from the lean: 20 (10 left · 10 right) · 30.0 a minute");
  expect(lines[1]).toMatch(/^Lean left: \d+\.\d° mean · \d+\.\d° most$/);
  expect(lines[3]).toMatch(
    /^Left and right told by the turning · symmetry (1\.00|0\.9\d)$/,
  );
  expect(lines[4]).toMatch(
    /^Rhythm: 2\.0 s a turn · evenness (1\.00|0\.9\d) · side to side at \d+°\/s$/,
  );
  expect(lines[5]).toMatch(
    /^Turns from the heading: 20 \(10 left · 10 right\) · \d+° each$/,
  );
  expect(lines[7]).toBe("Jumps: 0 · 0.0 s in the air · longest 0.0 s");
});

test("a boot tilted by hand says that the sides are not known", () => {
  const samples = motion(40, (t) => ({ rollDeg: 25 * Math.sin(TURN * t) }));
  const lines = sportWords("ski", metricsOf("ski", samples));
  expect(lines[3]).toMatch(/^Left and right NOT known \(no turning to tell them\)/);
});

test("every sport has its lines, with nothing recorded too", () => {
  for (const sport of SPORTS) {
    const lines = sportWords(sport, metricsOf(sport, series(10)));
    expect(lines.length).toBeGreaterThan(0);
    for (const line of lines) {
      expect(line).not.toMatch(/NaN|undefined|Infinity/);
    }
  }
  expect(sportWords("paddle", metricsOf("paddle", series(10)))).toEqual([
    "Strokes: 0 (0 left · 0 right) · 0 a minute",
  ]);
  expect(sportWords("paraglide", metricsOf("paraglide", series(10)))[0]).toBe(
    "Turned left: 0° · 0 circles",
  );
  expect(sportWords("gym", metricsOf("gym", series(10)))).toEqual([
    "Repetitions: 0 · 0.0 s each",
    "Speed upwards: 0.00 m/s mean · 0.00 m/s best",
    "The last one 0% slower than the best",
  ]);
});
