import { act, renderHook } from "@testing-library/react-native";
import { File, Paths } from "expo-file-system";

import {
  countDrink,
  DAY_NOTES_FILE,
  drinksCount,
  forgetNotes,
  loadNotes,
  MAX_DRINK,
  NO_NOTES,
  notesOf,
  rate,
  saveNotes,
  seasonNotesOf,
  useDayNotes,
  useNotesVersion,
} from "./dayNotesStore";

jest.mock("expo-file-system", () => {
  const files = new Map<string, string>();
  class File {
    uri: string;
    constructor(directory: { uri: string }, name: string) {
      this.uri = `${directory.uri}${name}`;
    }
    get exists(): boolean {
      return files.has(this.uri);
    }
    create(): void {
      files.set(this.uri, "");
    }
    write(text: string): void {
      files.set(this.uri, text);
    }
    textSync(): string {
      return files.get(this.uri) ?? "";
    }
    delete(): void {
      files.delete(this.uri);
    }
  }
  return { File, Paths: { document: { uri: "file:///documents/" } } };
});

// The rating and the après-ski of a day (TASK-549 part E), on the phone only.

const file = () => new File(Paths.document, DAY_NOTES_FILE);

beforeEach(() => {
  if (file().exists) {
    file().delete();
  }
  forgetNotes();
});

test("a day without notes has none, and nothing is written for it", () => {
  expect(loadNotes("k1")).toEqual(NO_NOTES);
  saveNotes("k1", NO_NOTES);
  expect(JSON.parse(file().textSync())).toEqual({});
});

test("the notes of a day are kept in the phone's file, by the day's key", () => {
  saveNotes("k1", { rating: 4, apres: true, drinks: { beer: 2, hot_chocolate: 1 } });
  forgetNotes();
  expect(loadNotes("k1")).toEqual({
    rating: 4,
    apres: true,
    drinks: { beer: 2, hot_chocolate: 1 },
  });
  expect(loadNotes("k2")).toEqual(NO_NOTES);
});

test("a file's entry: wrong values are dropped, an empty day is no day", () => {
  expect(
    notesOf({
      rating: 9,
      apres: "yes",
      drinks: { beer: 2, water: 3, wine: -1, shot: 99 },
    }),
  ).toBeNull();
  expect(notesOf({ rating: 3, drinks: { beer: 2.5, shot: 99 } })).toEqual({
    rating: 3,
    apres: null,
    drinks: { shot: MAX_DRINK },
  });
  expect(notesOf("4 stars")).toBeNull();
});

test("a broken file is an empty one", () => {
  file().create();
  file().write("{not json");
  expect(loadNotes("k1")).toEqual(NO_NOTES);
});

test("the same star twice takes the rating away", () => {
  const four = rate(NO_NOTES, 4);
  expect(four.rating).toBe(4);
  expect(rate(four, 2).rating).toBe(2);
  expect(rate(four, 4).rating).toBeNull();
});

test("a counter goes between 0 and its most, and a 0 leaves the list", () => {
  let notes = countDrink(NO_NOTES, "beer", 1);
  notes = countDrink(notes, "beer", 1);
  expect(notes.drinks).toEqual({ beer: 2 });
  notes = countDrink(countDrink(notes, "beer", -1), "beer", -1);
  expect(notes.drinks).toEqual({});
  expect(countDrink(NO_NOTES, "wine", -1).drinks).toEqual({});
  let many = NO_NOTES;
  for (let at = 0; at < MAX_DRINK + 5; at += 1) {
    many = countDrink(many, "spritz", 1);
  }
  expect(many.drinks.spritz).toBe(MAX_DRINK);
});

test("drinks count only with «yes»", () => {
  const drinks = { beer: 2, wine: 1 };
  expect(drinksCount({ rating: null, apres: true, drinks })).toBe(3);
  expect(drinksCount({ rating: null, apres: false, drinks })).toBe(0);
});

test("the season: the average, the best day, the evenings and the drinks", () => {
  saveNotes("d1", { rating: 3, apres: true, drinks: { beer: 2 } });
  saveNotes("d2", { rating: 5, apres: false, drinks: {} });
  saveNotes("d3", { rating: 5, apres: true, drinks: { hot_chocolate: 1, beer: 1 } });
  saveNotes("other", { rating: 1, apres: true, drinks: { shot: 4 } });
  expect(seasonNotesOf(["d1", "d2", "d3", "d4"])).toEqual({
    average: 13 / 3,
    // The latest of the two fives: the keys come the latest first.
    bestKey: "d2",
    bestRating: 5,
    evenings: 2,
    drinks: 4,
  });
  expect(seasonNotesOf([])).toEqual({
    average: null,
    bestKey: null,
    bestRating: null,
    evenings: 0,
    drinks: 0,
  });
});

test("the hook gives the day's notes and changes them; every change is counted", async () => {
  const notes = await renderHook(() => useDayNotes("k1"));
  const version = await renderHook(() => useNotesVersion());
  const before = version.result.current;
  await act(async () => notes.result.current[1](rate(NO_NOTES, 4)));
  expect(notes.result.current[0].rating).toBe(4);
  expect(version.result.current).toBe(before + 1);
});
