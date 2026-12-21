import { render, screen } from "@testing-library/react-native";

import { BadgeRow } from "./BadgeRow";
import { BadgesSection, listedBadges } from "./BadgesSection";

// The badges of a match (TASK-552 part G3): in «Badges» only after the
// first match recorded, or once one is earned (the user's choice of
// 2026-12-08), each with how it is earned; under the name only the earned
// ones, as the others.

const DRAWN = ["first_drawing", "ten_drawings", "long_drawing"];

test("who never recorded a match sees only the badges of the drawings", async () => {
  expect(listedBadges(new Set(), false)).toEqual(DRAWN);
  expect(listedBadges(new Set(), null)).toEqual(DRAWN);
  await render(<BadgesSection badges={[]} playsMatches={false} />);
  expect(screen.queryByTestId("badges-first_match")).toBeNull();
  // An older API says nothing: the same.
  await render(<BadgesSection badges={[]} />);
  expect(screen.queryByTestId("badges-first_match")).toBeNull();
});

test("after the first match the six are there, each with how it is earned", async () => {
  expect(listedBadges(new Set(), true)).toHaveLength(9);
  await render(<BadgesSection badges={["first_drawing"]} playsMatches />);
  expect(screen.getByTestId("badges-first_match")).toHaveTextContent(
    "First matchRecord a match with MuW and publish it.",
  );
  expect(screen.getByTestId("badges-ten_matches")).toHaveTextContent(
    "10 matchesPublish 10 matches recorded with MuW.",
  );
  expect(screen.getByTestId("badges-fifty_matches")).toHaveTextContent(
    "50 matchesPublish 50 matches recorded with MuW.",
  );
  expect(screen.getByTestId("badges-first_goal")).toHaveTextContent(
    "First goalPublish a match with a goal of yours.",
  );
  expect(screen.getByTestId("badges-hat_trick")).toHaveTextContent(
    "Hat-trickPublish a match with 3 goals of yours.",
  );
  expect(screen.getByTestId("badges-ten_km_match")).toHaveTextContent(
    "10 km in a matchPublish a match of 10 km or more, recorded outdoors.",
  );
  expect(
    screen.getByLabelText(
      "Not earned yet: Hat-trick. Publish a match with 3 goals of yours.",
    ),
  ).toBeOnTheScreen();
});

test("a badge of a match already earned shows them, from any API", async () => {
  expect(listedBadges(new Set(["first_match"]), null)).toHaveLength(9);
  await render(<BadgesSection badges={["first_match", "first_goal"]} />);
  expect(screen.getByTestId("badges-first_goal")).toHaveTextContent(/^🥅/);
  expect(
    screen.getByTestId("badge-lock-hat_trick", { includeHiddenElements: true }),
  ).toBeTruthy();
});

test("under the name, only the earned ones, in their order", async () => {
  await render(
    <BadgeRow winner={false} badges={["hat_trick", "first_drawing", "first_match"]} />,
  );
  expect(screen.getByTestId("badge-row")).toHaveTextContent(
    "✏️First drawing⚽First match🎩Hat-trick",
  );
});
