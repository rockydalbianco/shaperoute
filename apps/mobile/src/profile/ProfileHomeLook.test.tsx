/**
 * «Profile» in the black-and-yellow look (TASK-666 part E, ADR-0485): the
 * card at its top and what it did in the look's yellow, the heart still
 * red, and «Edit profile» as the look's quiet pill. Off, the page is as it
 * was: `ProfileHome.test.tsx` holds.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { User } from "@shaperoute/shared-types";
import { fireEvent, render, screen, within } from "@testing-library/react-native";
import { type StyleProp, StyleSheet, type ViewStyle } from "react-native";

import { color, paletteIn, tone } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { PILL_EDGE_CONTRAST, pillColours } from "../ui/PillButton";
import { contrastOf, tintOver } from "../ui/tint";
import { ProfileHome } from "./ProfileHome";

// The look on when the file is read, so the tokens are the look's; a test
// turns it off for what asks the switch while it draws.
jest.mock("../theme/blackYellow", () => {
  const look = { on: true };
  return {
    get BLACK_YELLOW_ON() {
      return look.on;
    },
    turnLook(on: boolean) {
      look.on = on;
    },
  };
});

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);

const user = session.user as User;
const HIDDEN = { includeHiddenElements: true };
/** What words need on their ground: 4.5:1. */
const WORDS = 4.5;
const STEPS = Array.from({ length: BRIGHTNESS_STEPS }, (_, step) => step);
/** The look's colours in every tone, at every step of its brightness. */
const EVERY = TONES.flatMap((shown) =>
  STEPS.map(
    (step) =>
      [
        shown,
        step,
        paletteIn({ ...DEFAULT_TONE, tone: shown, [shown]: step }, true),
      ] as const,
  ),
);

async function show() {
  const onEdit = jest.fn();
  await render(
    <ProfileHome
      user={user}
      favorites={2}
      activities={5}
      onOpen={jest.fn()}
      onEdit={onEdit}
    />,
  );
  return onEdit;
}

const face = (host: { props: { style?: StyleProp<ViewStyle> } }): ViewStyle =>
  StyleSheet.flatten(host.props.style) ?? {};

beforeEach(() => {
  turnLook(true);
});

test("the card at the top and its halo are the look's yellow", async () => {
  await show();
  // One yellow for every section (the user's choice of 2026-12-22).
  expect(color.section.profile).toBe(color.section.feed);
  expect(screen.getByTestId("profile-hero")).toHaveStyle({
    backgroundColor: tintOver(color.section.profile, color.surface),
  });
  expect(screen.getByTestId("profile-hero-halo", HIDDEN)).toHaveStyle({
    backgroundColor: tintOver(color.section.profile, color.surface, HERO_HALO_SHARE),
  });
});

test("«Edit profile» is the look's quiet pill on that card, and opens its page", async () => {
  const onEdit = await show();
  const hero = within(screen.getByTestId("profile-hero"));
  const edit = hero.getByRole("button", { name: "Edit profile" });
  const colours = pillColours("neutral", paletteIn(tone, true));
  expect(face(edit).borderColor).toBe(colours.edge);
  expect(hero.getByText("Edit profile")).toHaveStyle({ color: colours.ink });
  await fireEvent.press(edit);
  expect(onEdit).toHaveBeenCalledTimes(1);
});

test("the heart keeps its red; «My activities» is an entry of the page, not a row", async () => {
  await show();
  const card = within(screen.getByTestId("profile-kept-card"));
  // A datum's colour, not a section's: it stays.
  expect(card.getByTestId("profile-square-favorites", HIDDEN)).toHaveStyle({
    backgroundColor: color.hue.red,
  });
  // Since part H the list is under the selector (`ProfileTabsLook.test.tsx`).
  expect(card.queryByTestId("profile-square-activities", HIDDEN)).toBeNull();
});

test.each(EVERY)(
  "%s at step %i: the pill is found on the card, and its words are read",
  (_shown, _step, c) => {
    const { fill, edge, ink } = pillColours("neutral", c);
    // The card's veil: what the pill stands on, and what shows through it
    // where it is glass.
    const veil = tintOver(c.section.profile, c.surface);
    expect(contrastOf(edge, veil)).toBeGreaterThanOrEqual(PILL_EDGE_CONTRAST);
    expect(contrastOf(ink, veil)).toBeGreaterThanOrEqual(WORDS);
    expect(contrastOf(ink, fill ?? veil)).toBeGreaterThanOrEqual(WORDS);
  },
);

test("with the look off «Edit profile» is the card's own pill, as it was", async () => {
  turnLook(false);
  const onEdit = await show();
  const edit = screen.getByRole("button", { name: "Edit profile" });
  expect(face(edit).backgroundColor).toBe(
    tintOver(color.section.profile, color.surface, HERO_HALO_SHARE),
  );
  expect(face(edit).borderColor).not.toBe(
    pillColours("neutral", paletteIn(tone, true)).edge,
  );
  await fireEvent.press(edit);
  expect(onEdit).toHaveBeenCalledTimes(1);
});
