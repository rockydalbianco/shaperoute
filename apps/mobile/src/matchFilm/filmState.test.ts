import {
  newTennis,
  playedSets,
  tennisGame,
  type TennisSide,
  type TennisSport,
  withTennisSetup,
} from "../match/tennisState";
import {
  BOOKMARK_LEAD_MS,
  endFilm,
  filmBookmarks,
  filmIsRecording,
  filmLengthMs,
  filmSetsAfter,
  filmSetsAt,
  flipMark,
  markAfter,
  markLive,
  type MatchFilm,
  newFilm,
  removeMark,
  unmarkLastLive,
  withFilmFile,
} from "./filmState";

// The film of a match keeps its games as marks on the video, and counts the
// score from them with the rules of the live match (TASK-663 part A1).

const T0 = 1_800_000_000_000;
const MIN = 60_000;
const SETUP = { format: "singles" as const, side: null, team: null, opponent: null };

function film(sport: TennisSport = "tennis"): MatchFilm {
  return newFilm(sport, T0, T0 + 1000, true);
}

/** The sets the live match has after these games, as plain games. */
function liveSets(sport: TennisSport, sides: readonly TennisSide[]) {
  let match = withTennisSetup(newTennis(sport, T0), SETUP, T0 + 1000);
  sides.forEach((side, index) => {
    match = tennisGame(match, side, T0 + 2000 + index * 1000);
  });
  return playedSets(match).map(({ us, them }) => ({ us, them }));
}

function sides(text: string): TennisSide[] {
  return [...text].map((letter) => (letter === "u" ? "us" : "them"));
}

test("a new film records, has no video yet and no marks", () => {
  const f = film();
  expect(filmIsRecording(f)).toBe(true);
  expect(f.file).toBeNull();
  expect(f.marks).toEqual([]);
  expect(filmSetsAfter(f, 0)).toEqual([]);
  expect(filmLengthMs(f, T0 + 1000 + 5 * MIN)).toBe(5 * MIN);
});

test("ended once, with its length and its file", () => {
  const ended = endFilm(film(), T0 + 1000 + 60 * MIN);
  expect(filmIsRecording(ended)).toBe(false);
  expect(filmLengthMs(ended, T0 + 999 * MIN)).toBe(60 * MIN);
  expect(endFilm(ended, T0 + 999 * MIN)).toBe(ended);
  expect(withFilmFile(ended, "match-1.mp4").file).toBe("match-1.mp4");
  // A clock that went back does not give a film of less than nothing.
  expect(filmLengthMs(endFilm(film(), T0), T0)).toBe(0);
});

test("a live tap is a mark at its moment of the video", () => {
  let f = markLive(film(), "us", T0 + 1000 + 3 * MIN);
  f = markLive(f, "them", T0 + 1000 + 7 * MIN);
  expect(f.marks).toEqual([
    { atMs: 3 * MIN, side: "us", after: false },
    { atMs: 7 * MIN, side: "them", after: false },
  ]);
  expect(filmSetsAfter(f, 2)).toEqual([{ us: 1, them: 1 }]);
});

test("no live mark before the film began or after it ended", () => {
  const f = film();
  expect(markLive(f, "us", T0)).toBe(f);
  const ended = endFilm(f, T0 + 1000 + MIN);
  expect(markLive(ended, "us", T0 + 1000 + 2 * MIN)).toBe(ended);
});

test("undo takes the last live mark, never one marked after", () => {
  let f = markLive(film(), "us", T0 + 1000 + MIN);
  f = markLive(f, "them", T0 + 1000 + 2 * MIN);
  f = endFilm(f, T0 + 1000 + 10 * MIN);
  f = markAfter(f, "us", 5 * MIN);
  const undone = unmarkLastLive(f);
  expect(undone.marks).toEqual([
    { atMs: MIN, side: "us", after: false },
    { atMs: 5 * MIN, side: "us", after: true },
  ]);
  expect(unmarkLastLive(unmarkLastLive(undone)).marks).toEqual([
    { atMs: 5 * MIN, side: "us", after: true },
  ]);
});

test("a game marked after goes in its place in the video", () => {
  let f = markLive(film(), "us", T0 + 1000 + 2 * MIN);
  f = markLive(f, "us", T0 + 1000 + 8 * MIN);
  f = endFilm(f, T0 + 1000 + 10 * MIN);
  f = markAfter(f, "them", 5 * MIN);
  expect(f.marks.map((mark) => mark.atMs)).toEqual([2 * MIN, 5 * MIN, 8 * MIN]);
  expect(filmSetsAt(f, 6 * MIN)).toEqual([{ us: 1, them: 1 }]);
  expect(filmSetsAt(f, 9 * MIN)).toEqual([{ us: 2, them: 1 }]);
});

test("nothing is marked after while it records, or outside the video", () => {
  const recording = film();
  expect(markAfter(recording, "us", MIN)).toBe(recording);
  const ended = endFilm(recording, T0 + 1000 + 10 * MIN);
  expect(markAfter(ended, "us", -1)).toBe(ended);
  expect(markAfter(ended, "us", 10 * MIN + 1)).toBe(ended);
  expect(markAfter(ended, "us", 10 * MIN).marks).toHaveLength(1);
});

test("a mark by mistake is taken away or given to the other side", () => {
  let f = endFilm(film(), T0 + 1000 + 10 * MIN);
  f = markAfter(markAfter(f, "us", MIN), "us", 2 * MIN);
  expect(filmSetsAfter(flipMark(f, 1), 2)).toEqual([{ us: 1, them: 1 }]);
  expect(filmSetsAfter(removeMark(f, 0), 2)).toEqual([{ us: 1, them: 0 }]);
  expect(removeMark(f, 5)).toBe(f);
  expect(removeMark(f, -1)).toBe(f);
});

// The games of whole matches: 6-4, a set to 7-5, a tie-break 7-6, a match
// that goes on after its last set.
const MATCHES: readonly [TennisSport, string][] = [
  ["tennis", "uuuutuuttt"],
  ["tennis", "ututututututu" + "ttttttuuuuuut"],
  ["tennis", "uuuuuu" + "tttttt" + "ututututututu" + "uuu"],
  ["padel", "ututututututt" + "uuuuuu" + "tututututut" + "tt"],
  ["tennis", "tututututut" + "u"],
];

test.each(MATCHES)(
  "%s: games marked on the film count as the same games played live",
  (sport, games) => {
    const played = sides(games);
    // Half tapped live, half marked afterwards, in the video's order.
    let f = film(sport);
    played.forEach((side, index) => {
      if (index % 2 === 0) {
        f = markLive(f, side, f.startedMs + (index + 1) * MIN);
      }
    });
    f = endFilm(f, f.startedMs + (played.length + 2) * MIN);
    played.forEach((side, index) => {
      if (index % 2 === 1) {
        f = markAfter(f, side, (index + 1) * MIN);
      }
    });
    expect(f.marks.map((mark) => mark.side)).toEqual(played);
    for (let count = 0; count <= played.length; count += 1) {
      expect(filmSetsAfter(f, count)).toEqual(liveSets(sport, played.slice(0, count)));
    }
  },
);

test("bookmarks start a little before the game was won, with its score", () => {
  let f = markLive(film(), "us", T0 + 1000 + 5000);
  f = markLive(f, "them", T0 + 1000 + 4 * MIN);
  expect(filmBookmarks(f)).toEqual([
    { fromMs: 0, atMs: 5000, sets: [{ us: 1, them: 0 }] },
    {
      fromMs: 4 * MIN - BOOKMARK_LEAD_MS,
      atMs: 4 * MIN,
      sets: [{ us: 1, them: 1 }],
    },
  ]);
});
