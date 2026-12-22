import { setCurrentOwner } from "../account/currentOwner";
import { endFilm, markLive, type MatchFilm, newFilm, withFilmFile } from "./filmState";
import {
  forgetFilmOf,
  forgetFilmsOf,
  isMatchFilm,
  loadFilmOf,
  loadFilms,
  MATCH_FILMS_FILE,
  saveFilm,
} from "./filmStore";

// The films of the matches stay on the phone, each account its own, and a
// film forgotten takes its video with it (TASK-663 part A1, ADR-0488).

jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));

const { files: written } = jest.requireMock<{ files: Map<string, string> }>(
  "expo-file-system",
);
const T0 = 1_800_000_000_000;
const DOCUMENTS = "file:///documents/";

function filmOf(matchStartedMs: number, file: string | null): MatchFilm {
  const film = markLive(
    newFilm("tennis", matchStartedMs, matchStartedMs + 1000, true),
    "us",
    matchStartedMs + 61_000,
  );
  const ended = endFilm(film, matchStartedMs + 3_601_000);
  return file === null ? ended : withFilmFile(ended, file);
}

function video(name: string): void {
  written.set(`${DOCUMENTS}${name}`, "video");
}

beforeEach(() => {
  written.clear();
  setCurrentOwner(7);
});

test("kept, read again as it was, one film for each match", () => {
  const first = filmOf(T0, "a.mp4");
  expect(saveFilm(first)).toBe(true);
  expect([...written.keys()].some((key) => key.endsWith(MATCH_FILMS_FILE))).toBe(true);
  expect(loadFilmOf(T0)).toEqual(first);
  const again = withFilmFile(first, "b.mp4");
  saveFilm(again);
  saveFilm(filmOf(T0 + 5, null));
  expect(loadFilms()).toEqual([again, filmOf(T0 + 5, null)]);
  expect(loadFilmOf(T0 + 9)).toBeNull();
});

test("forgetting a film deletes its video and leaves the others", () => {
  video("a.mp4");
  video("b.mp4");
  saveFilm(filmOf(T0, "a.mp4"));
  saveFilm(filmOf(T0 + 5, "b.mp4"));
  forgetFilmOf(T0);
  expect(written.has(`${DOCUMENTS}a.mp4`)).toBe(false);
  expect(written.has(`${DOCUMENTS}b.mp4`)).toBe(true);
  expect(loadFilms()).toEqual([filmOf(T0 + 5, "b.mp4")]);
  // A match with no film, or a video already gone: nothing happens.
  forgetFilmOf(T0 + 99);
  written.delete(`${DOCUMENTS}b.mp4`);
  forgetFilmOf(T0 + 5);
  expect(loadFilms()).toEqual([]);
});

test("another account's films wait hidden, and go with their account", () => {
  video("mine.mp4");
  video("theirs.mp4");
  saveFilm(filmOf(T0, "mine.mp4"));
  setCurrentOwner(8);
  expect(loadFilms()).toEqual([]);
  saveFilm(filmOf(T0, "theirs.mp4"));
  // The same match time under another account is another film.
  forgetFilmOf(T0 + 1);
  setCurrentOwner(7);
  expect(loadFilmOf(T0)).toEqual(filmOf(T0, "mine.mp4"));
  forgetFilmsOf(8);
  expect(written.has(`${DOCUMENTS}theirs.mp4`)).toBe(false);
  expect(written.has(`${DOCUMENTS}mine.mp4`)).toBe(true);
  expect(loadFilmOf(T0)).toEqual(filmOf(T0, "mine.mp4"));
  forgetFilmsOf(8);
  setCurrentOwner(8);
  expect(loadFilms()).toEqual([]);
});

test("what is not a film is not read as one", () => {
  const good = filmOf(T0, "a.mp4");
  expect(isMatchFilm(good)).toBe(true);
  expect(isMatchFilm(null)).toBe(false);
  expect(isMatchFilm({ ...good, sport: "basketball" })).toBe(false);
  expect(isMatchFilm({ ...good, endedMs: "later" })).toBe(false);
  expect(isMatchFilm({ ...good, withSound: 1 })).toBe(false);
  expect(
    isMatchFilm({ ...good, marks: [{ atMs: -1, side: "us", after: false }] }),
  ).toBe(false);
  expect(isMatchFilm({ ...good, marks: [{ atMs: 1, side: "me", after: false }] })).toBe(
    false,
  );
});

test("a video's name is never a path out of the documents", () => {
  const good = filmOf(T0, "a.mp4");
  for (const file of ["../a.mp4", "/etc/passwd", "dir/a.mp4", "..", "", "a\\b.mp4"]) {
    expect(isMatchFilm({ ...good, file })).toBe(false);
  }
});
