import { render, screen } from "@testing-library/react-native";

import { BadgeRow } from "./BadgeRow";
import { BadgesSection, listedBadges } from "./BadgesSection";

// The badges of golf (TASK-552 part G5): in «Badges» only after a round of
// golf, or once one is earned, with how it is earned; a round counts as a
// match. The API says `golf` among the sports only to an app that says
// `golf_badges` (reads.ts, with GOLF_ON).

const DRAWN = ["first_drawing", "ten_drawings", "long_drawing"];
const ANY = ["first_match", "ten_matches", "fifty_matches"];
const RACKET = ["first_set", "ten_aces"];
const GOLF = ["first_par", "first_birdie", "under_hundred", "under_ninety"];

test("without a round, no badge of golf", async () => {
  expect(listedBadges(new Set(), false, [])).toEqual(DRAWN);
  expect(listedBadges(new Set(), true, null)).not.toContain("first_par");
  await render(<BadgesSection badges={[]} playsMatches matchSports={["tennis"]} />);
  expect(screen.queryByTestId("badges-first_par")).toBeNull();
});

test("after a round, those of golf and those of every match", () => {
  expect(listedBadges(new Set(), false, ["golf"])).toEqual([...DRAWN, ...ANY, ...GOLF]);
  expect(listedBadges(new Set(), false, ["padel", "golf"])).toEqual([
    ...DRAWN,
    ...ANY,
    ...RACKET,
    ...GOLF,
  ]);
});

test("a badge of golf earned shows its group, from an API of before too", () => {
  expect(listedBadges(new Set(["under_ninety"]), null, null)).toEqual([
    ...DRAWN,
    ...GOLF,
  ]);
  expect(listedBadges(new Set(["first_birdie"]), false, [])).toEqual([
    ...DRAWN,
    ...GOLF,
  ]);
});

test("the four, each with how it is earned", async () => {
  await render(
    <BadgesSection badges={["first_match", "first_par"]} matchSports={["golf"]} />,
  );
  expect(screen.getByTestId("badges-first_par")).toHaveTextContent(
    "⛳First parPublish a round of golf with a hole at par or better.",
  );
  expect(screen.getByTestId("badges-first_birdie")).toHaveTextContent(
    "First birdiePublish a round of golf with a hole under par.",
  );
  expect(screen.getByTestId("badges-under_hundred")).toHaveTextContent(
    "Under 100Publish a full round of 18 holes in fewer than 100 strokes.",
  );
  expect(screen.getByTestId("badges-under_ninety")).toHaveTextContent(
    "Under 90Publish a full round of 18 holes in fewer than 90 strokes.",
  );
  expect(
    screen.getByLabelText(
      "Not earned yet: Under 90. Publish a full round of 18 holes in fewer than 90 strokes.",
    ),
  ).toBeOnTheScreen();
});

test("under the name, only the earned ones, in their order", async () => {
  await render(
    <BadgeRow
      winner={false}
      badges={["under_ninety", "first_match", "first_birdie"]}
    />,
  );
  expect(screen.getByTestId("badge-row")).toHaveTextContent(
    "⚽First match🐦First birdie🏆Under 90",
  );
});
