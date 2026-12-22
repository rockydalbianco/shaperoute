import {
  bestQualityFor,
  filmBytes,
  filmMinutesIn,
  filmRoom,
  SHORTEST_FILM_MINUTES,
  SPARE_BYTES,
} from "./filmSpace";

// Before filming the app says how much room the film takes, and does not
// start one the phone has no room for (TASK-663 part A1).

const GB = 1_000_000_000;

test("an hour of film is gigabytes, twice as many in full HD", () => {
  expect(filmBytes(60, "hd")).toBe(2.7 * GB);
  expect(filmBytes(60, "fullHd")).toBe(5.4 * GB);
  expect(filmBytes(0, "hd")).toBe(0);
  expect(filmBytes(-5, "hd")).toBe(0);
  expect(filmBytes(Number.NaN, "hd")).toBe(0);
});

test("the minutes that fit keep the spare room", () => {
  expect(filmMinutesIn(SPARE_BYTES, "hd")).toBe(0);
  expect(filmMinutesIn(SPARE_BYTES + filmBytes(60, "hd"), "hd")).toBe(60);
  expect(filmMinutesIn(SPARE_BYTES + filmBytes(60, "hd") - 1, "hd")).toBe(59);
  expect(filmMinutesIn(0, "fullHd")).toBe(0);
  expect(filmMinutesIn(Number.NaN, "hd")).toBe(0);
});

test("enough, only a shorter film, or none", () => {
  expect(filmRoom(60, "hd", 10 * GB)).toEqual({ kind: "enough", minutes: 200 });
  expect(filmRoom(90, "fullHd", 6.4 * GB)).toEqual({ kind: "short", minutes: 60 });
  const tooLittle = SPARE_BYTES + filmBytes(SHORTEST_FILM_MINUTES, "hd") - 1;
  expect(filmRoom(60, "hd", tooLittle)).toEqual({ kind: "none" });
  expect(filmRoom(60, "hd", tooLittle + 1)).toEqual({
    kind: "short",
    minutes: SHORTEST_FILM_MINUTES,
  });
});

test("the best quality the film fits at", () => {
  expect(bestQualityFor(60, 10 * GB)).toBe("fullHd");
  expect(bestQualityFor(60, 5 * GB)).toBe("hd");
  expect(bestQualityFor(60, 3 * GB)).toBeNull();
});
