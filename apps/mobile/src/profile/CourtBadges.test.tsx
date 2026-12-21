import { render, screen } from "@testing-library/react-native";

import { BadgeRow } from "./BadgeRow";
import { BadgesSection, listedBadges } from "./BadgesSection";

// The badges of basketball, tennis and padel (TASK-552 part G4): each group
// in «Badges» only after a match of its sports, or once one of it is
// earned, with how it is earned; from an API or an app without them
// (`matchSports` null) «Badges» is the one of before.

const DRAWN = ["first_drawing", "ten_drawings", "long_drawing"];
const ANY = ["first_match", "ten_matches", "fifty_matches"];
const FOOTBALL = ["first_goal", "hat_trick", "ten_km_match"];
const BASKETBALL = ["twenty_points", "first_three"];
const RACKET = ["first_set", "ten_aces"];

test("without the badges of a court, «Badges» is the one of before", async () => {
  expect(listedBadges(new Set(), false, null)).toEqual(DRAWN);
  expect(listedBadges(new Set(), true, null)).toEqual([...DRAWN, ...ANY, ...FOOTBALL]);
  expect(listedBadges(new Set(), true)).toEqual([...DRAWN, ...ANY, ...FOOTBALL]);
  await render(<BadgesSection badges={[]} playsMatches />);
  expect(screen.queryByTestId("badges-twenty_points")).toBeNull();
  expect(screen.queryByTestId("badges-first_set")).toBeNull();
});

test("each group after a match of its sports", () => {
  expect(listedBadges(new Set(), false, [])).toEqual(DRAWN);
  expect(listedBadges(new Set(), false, ["basketball"])).toEqual([
    ...DRAWN,
    ...ANY,
    ...BASKETBALL,
  ]);
  expect(listedBadges(new Set(), false, ["padel"])).toEqual([
    ...DRAWN,
    ...ANY,
    ...RACKET,
  ]);
  expect(listedBadges(new Set(), true, ["futsal", "tennis"])).toEqual([
    ...DRAWN,
    ...ANY,
    ...FOOTBALL,
    ...RACKET,
  ]);
});

test("a badge earned shows its group", () => {
  expect(listedBadges(new Set(["first_three"]), null, null)).toEqual([
    ...DRAWN,
    ...BASKETBALL,
  ]);
  expect(listedBadges(new Set(["ten_aces"]), false, [])).toEqual([...DRAWN, ...RACKET]);
});

test("the four, each with how it is earned", async () => {
  await render(
    <BadgesSection
      badges={["first_match", "twenty_points"]}
      playsMatches={false}
      matchSports={["basketball", "tennis"]}
    />,
  );
  expect(screen.getByTestId("badges-twenty_points")).toHaveTextContent(
    "🏀20 points in a matchPublish a basketball match with 20 points of yours.",
  );
  expect(screen.getByTestId("badges-first_three")).toHaveTextContent(
    "First three-pointerPublish a basketball match with a three-pointer of yours.",
  );
  expect(screen.getByTestId("badges-first_set")).toHaveTextContent(
    "First set wonPublish a tennis or padel match with a set won.",
  );
  expect(screen.getByTestId("badges-ten_aces")).toHaveTextContent(
    "10 acesPublish tennis or padel matches with 10 aces of yours in all.",
  );
  expect(screen.queryByTestId("badges-first_goal")).toBeNull();
  expect(
    screen.getByLabelText(
      "Not earned yet: 10 aces. Publish tennis or padel matches with 10 aces of yours in all.",
    ),
  ).toBeOnTheScreen();
});

test("under the name, only the earned ones, in their order", async () => {
  await render(
    <BadgeRow winner={false} badges={["ten_aces", "first_match", "first_three"]} />,
  );
  expect(screen.getByTestId("badge-row")).toHaveTextContent(
    "⚽First match🎯First three-pointer⚡10 aces",
  );
});
