/**
 * The four entries of one's own «Profile» in the black-and-yellow look
 * (TASK-666 part H, ADR-0485): «Week», «Activities», «Drawings», «Badges»
 * under who it is and who follows; the page shows one at a time. Nothing
 * left the page: it changed place. Off, the page is as it was:
 * `ProfileHome.test.tsx` holds.
 */
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { User } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { useEffect } from "react";
import { StyleSheet, Text, type ViewStyle } from "react-native";

import { MIN_TAP_SIZE, type Palette, paletteIn, tone } from "../theme/tokens";
import { BRIGHTNESS_STEPS, DEFAULT_TONE, TONES } from "../theme/tone";
import { PILL_EDGE_CONTRAST } from "../ui/PillButton";
import { contrastOf } from "../ui/tint";
import { ProfileHome } from "./ProfileHome";
import {
  openProfileTab,
  PROFILE_TAB_FIRST,
  PROFILE_TAB_MIN_SCALE,
  PROFILE_TABS,
  PROFILE_TABS_LARGE_TEXT,
  ProfilePane,
  type ProfileTab,
  profileTabColours,
  profileTabName,
  profileTabRows,
  ProfileTabsBar,
  useProfileTab,
} from "./ProfileTabsLook";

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

// The phone's window, with the size of its text a test sets.
const mockWindow = { width: 390, height: 844, scale: 3, fontScale: 1 };
jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: () => mockWindow,
}));

// In place of «My activities»: it says how many times it was built, as
// the real one asks the API each time it is.
jest.mock("../activities/ActivitiesList", () => {
  const react = jest.requireActual<typeof import("react")>("react");
  const native = jest.requireActual<typeof import("react-native")>("react-native");
  const built = { times: 0 };
  return {
    built,
    ActivitiesList() {
      react.useEffect(() => {
        built.times += 1;
      }, []);
      return react.createElement(native.Text, null, "the list of activities");
    },
  };
});

const { turnLook } = jest.requireMock<{ turnLook: (on: boolean) => void }>(
  "../theme/blackYellow",
);
const { built } = jest.requireMock<{ built: { times: number } }>(
  "../activities/ActivitiesList",
);

const user = session.user as User;
/** Another account on the same phone. */
const OTHER = user.id + 1;
const HIDDEN = { includeHiddenElements: true };
const LOOK = profileTabColours(paletteIn(tone, true));
/** What words need on their ground. */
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

const face = (testID: string): ViewStyle =>
  StyleSheet.flatten(screen.getByTestId(testID, HIDDEN).props.style) ?? {};

function page(of: User = user) {
  return (
    <ProfileHome
      user={of}
      favorites={2}
      activities={5}
      onOpen={jest.fn()}
      onEdit={jest.fn()}
    />
  );
}

async function touch(tab: ProfileTab) {
  await fireEvent.press(screen.getByTestId(`profile-tab-${tab}`));
}

async function open(tab: ProfileTab, account = user.id) {
  await act(() => openProfileTab(tab, account));
}

/** The entries whose blocks are on screen. */
function onScreen(): ProfileTab[] {
  return PROFILE_TABS.filter(
    (tab) => screen.queryAllByTestId(`profile-pane-${tab}`).length > 0,
  );
}

/** The entries whose blocks are built, on screen or hidden. */
function builtNow(): ProfileTab[] {
  return PROFILE_TABS.filter(
    (tab) => screen.queryAllByTestId(`profile-pane-${tab}`, HIDDEN).length > 0,
  );
}

/** How many times each block was built. */
const builds = new Map<string, number>();

/** A block that says when it is built. */
function Block({ name }: { name: string }) {
  useEffect(() => {
    builds.set(name, (builds.get(name) ?? 0) + 1);
  }, [name]);
  return <Text>{name}</Text>;
}

/** Two entries of a page, as «Profile» draws them. */
function Panes() {
  const shown = useProfileTab(user.id);
  return (
    <>
      <ProfilePane of="week" shown={shown} style={{ gap: 12 }}>
        <Block name="the week" />
      </ProfilePane>
      <ProfilePane of="badges" shown={shown}>
        <Block name="the badges" />
      </ProfilePane>
      <ProfilePane of="activities" shown={shown} added>
        <Block name="the list" />
      </ProfilePane>
    </>
  );
}

beforeEach(async () => {
  turnLook(true);
  mockWindow.fontScale = 1;
  built.times = 0;
  builds.clear();
  await open(PROFILE_TAB_FIRST);
});

test("the four entries, in the board's order, «Week» first", () => {
  expect(PROFILE_TABS).toEqual(["week", "activities", "drawings", "badges"]);
  expect(PROFILE_TAB_FIRST).toBe("week");
  expect(PROFILE_TABS.map(profileTabName)).toEqual([
    "Week",
    "Activities",
    "Drawings",
    "Badges",
  ]);
});

test("the selector: four buttons, the one on screen selected and a yellow pill", async () => {
  await render(<ProfileTabsBar account={user.id} />);
  const tabs = within(screen.getByTestId("profile-tabs")).getAllByRole("button");
  expect(tabs).toHaveLength(4);
  expect(tabs.map((tab) => tab.props.testID)).toEqual(
    PROFILE_TABS.map((tab) => `profile-tab-${tab}`),
  );
  expect(
    screen.getByRole("button", { name: "Week", selected: true }),
  ).toBeOnTheScreen();
  for (const name of ["Activities", "Drawings", "Badges"]) {
    expect(screen.getByRole("button", { name, selected: false })).toBeOnTheScreen();
  }
  expect(face("profile-tab-week").backgroundColor).toBe(LOOK.open);
  expect(face("profile-tab-week").borderColor).toBe(LOOK.openEdge);
  expect(screen.getByText("Week")).toHaveStyle({ color: LOOK.openInk });
  // The others have no pill: the track shows under them.
  expect(face("profile-tab-badges").backgroundColor).toBeUndefined();
  expect(face("profile-tab-badges").borderColor).toBe(LOOK.track);
  expect(screen.getByText("Badges")).toHaveStyle({ color: LOOK.other });
  expect(face("profile-tabs").backgroundColor).toBe(LOOK.track);
});

test("a touch puts its entry on screen", async () => {
  await render(<ProfileTabsBar account={user.id} />);
  await touch("drawings");
  expect(
    screen.getByRole("button", { name: "Drawings", selected: true }),
  ).toBeOnTheScreen();
  expect(
    screen.getByRole("button", { name: "Week", selected: false }),
  ).toBeOnTheScreen();
  expect(face("profile-tab-drawings").backgroundColor).toBe(LOOK.open);
  expect(face("profile-tab-week").backgroundColor).toBeUndefined();
});

test("each place is a finger high, its name on one line that gives way to fit", async () => {
  await render(<ProfileTabsBar account={user.id} />);
  for (const tab of PROFILE_TABS) {
    expect(face(`profile-tab-${tab}`).minHeight).toBe(MIN_TAP_SIZE);
    const name = screen.getByText(profileTabName(tab));
    expect(name.props.numberOfLines).toBe(1);
    expect(name.props.adjustsFontSizeToFit).toBe(true);
    expect(name.props.minimumFontScale).toBe(PROFILE_TAB_MIN_SCALE);
  }
});

test("four in a row with the phone's text as it comes, two by two with a large one", async () => {
  expect(profileTabRows(1)).toBe(1);
  expect(profileTabRows(PROFILE_TABS_LARGE_TEXT)).toBe(1);
  expect(profileTabRows(PROFILE_TABS_LARGE_TEXT + 0.01)).toBe(2);
  expect(profileTabRows(3.1)).toBe(2);

  const { rerender } = await render(<ProfileTabsBar account={user.id} />);
  expect(face("profile-tabs").flexDirection).toBe("row");
  expect(face("profile-tabs").flexWrap).toBeUndefined();
  for (const tab of PROFILE_TABS) {
    expect(face(`profile-tab-${tab}`).flex).toBe(1);
  }

  mockWindow.fontScale = 2;
  await rerender(<ProfileTabsBar account={user.id} />);
  expect(face("profile-tabs").flexWrap).toBe("wrap");
  for (const tab of PROFILE_TABS) {
    // Half the track each: twice the room for a name twice as large.
    expect(face(`profile-tab-${tab}`).flexBasis).toBe("50%");
    expect(face(`profile-tab-${tab}`).flex).toBeUndefined();
  }
});

test.each(EVERY)(
  "%s at step %i: the names are read and the pill is found on its track",
  (_shown, _step, c: Palette) => {
    const colours = profileTabColours(c);
    expect(contrastOf(colours.other, colours.track)).toBeGreaterThanOrEqual(WORDS);
    expect(contrastOf(colours.openInk, colours.open)).toBeGreaterThanOrEqual(WORDS);
    // By its yellow where that stands out, by its dark edge where it does not.
    expect(
      Math.max(
        contrastOf(colours.open, colours.track),
        contrastOf(colours.openEdge, colours.track),
      ),
    ).toBeGreaterThanOrEqual(PILL_EDGE_CONTRAST);
  },
);

test("an entry not looked at is not built: it asks nothing", async () => {
  await render(<Panes />);
  expect(screen.getByText("the week")).toBeOnTheScreen();
  expect(screen.queryByText("the badges", HIDDEN)).toBeNull();
  expect(screen.queryByText("the list", HIDDEN)).toBeNull();
  expect([...builds.keys()]).toEqual(["the week"]);
});

test("an entry left is hidden, not taken away: no room, no touch, no screen reader", async () => {
  await render(<Panes />);
  await open("badges");
  expect(screen.getByText("the badges")).toBeOnTheScreen();
  expect(face("profile-pane-badges").display).toBeUndefined();

  // The week is there, and not shown.
  expect(screen.queryByText("the week")).toBeNull();
  expect(screen.getByText("the week", HIDDEN)).toBeOnTheScreen();
  expect(face("profile-pane-week")).toMatchObject({
    display: "none",
    pointerEvents: "none",
  });
  expect(screen.getByTestId("profile-pane-week", HIDDEN).props).toMatchObject({
    accessibilityElementsHidden: true,
    importantForAccessibility: "no-hide-descendants",
  });
  expect(screen.getByTestId("profile-pane-badges").props).toMatchObject({
    accessibilityElementsHidden: false,
    importantForAccessibility: "auto",
  });
});

test("coming back to an entry builds nothing again", async () => {
  await render(<Panes />);
  await open("activities");
  expect(screen.getByText("the list")).toBeOnTheScreen();
  await open("badges");
  await open("week");
  await open("activities");
  await open("week");
  expect(screen.getByText("the week")).toBeOnTheScreen();
  expect(Object.fromEntries(builds)).toEqual({
    "the week": 1,
    "the list": 1,
    "the badges": 1,
  });
});

test("the room between its blocks is the one its place gives", async () => {
  await render(<Panes />);
  expect(face("profile-pane-week").gap).toBe(12);
});

test("with the look off a pane is not there: its blocks stand as they did", async () => {
  turnLook(false);
  await open("badges");
  await render(<Panes />);
  // Whatever the entry: the page is whole.
  expect(screen.getByText("the week")).toBeOnTheScreen();
  expect(screen.getByText("the badges")).toBeOnTheScreen();
  expect(builtNow()).toEqual([]);
  // What the page did not have, it does not have.
  expect(screen.queryByText("the list", HIDDEN)).toBeNull();
});

test("«Profile» opens on «Week»: the page as it was, less what has its own entry", async () => {
  await render(page());
  expect(onScreen()).toEqual(["week"]);
  // Who it is and the selector over the entries.
  expect(screen.getByTestId("profile-hero")).toBeOnTheScreen();
  expect(screen.getByTestId("profile-tabs")).toBeOnTheScreen();
  // What it keeps is under «Week»; the list is an entry now, not a row.
  const kept = within(screen.getByTestId("profile-kept-card"));
  expect(kept.getByText("Favorites")).toBeOnTheScreen();
  expect(kept.queryByText("My activities")).toBeNull();
  // The other entries are not built until they are opened.
  expect(builtNow()).toEqual(["week"]);
  expect(screen.queryByText("the list of activities", HIDDEN)).toBeNull();
  expect(built.times).toBe(0);
});

test.each<ProfileTab>(["activities", "drawings", "badges"])(
  "«%s» shows its blocks alone, under who it is and the selector",
  async (tab) => {
    await render(page());
    await touch(tab);
    expect(onScreen()).toEqual([tab]);
    expect(screen.queryByTestId("profile-kept-card")).toBeNull();
    expect(screen.getByTestId("profile-hero")).toBeOnTheScreen();
    expect(screen.getByTestId("profile-tabs")).toBeOnTheScreen();
  },
);

test("«Activities» is the list of «My activities», there on the page, built once", async () => {
  await render(page());
  await touch("activities");
  expect(screen.getByText("the list of activities")).toBeOnTheScreen();
  expect(built.times).toBe(1);

  // Another entry and back: it is found as it was left, nothing asked again.
  await touch("badges");
  expect(screen.queryByText("the list of activities")).toBeNull();
  await touch("week");
  await touch("activities");
  expect(screen.getByText("the list of activities")).toBeOnTheScreen();
  expect(built.times).toBe(1);
});

test("the entry chosen is the one found coming back to «Profile»", async () => {
  const first = await render(page());
  await touch("drawings");
  expect(onScreen()).toEqual(["drawings"]);
  // A page under «Profile», or another tab: its first page is built again.
  await first.unmount();
  await render(page());
  expect(onScreen()).toEqual(["drawings"]);
  expect(builtNow()).toEqual(["drawings"]);
  expect(
    screen.getByRole("button", { name: "Drawings", selected: true }),
  ).toBeOnTheScreen();
});

test("who opens «Profile» for its badges lands on them", async () => {
  // What a link or a notification does before it shows the page.
  await open("badges");
  await render(page());
  expect(onScreen()).toEqual(["badges"]);
  expect(
    screen.getByRole("button", { name: "Badges", selected: true }),
  ).toBeOnTheScreen();
});

test("another account finds the first entry, and so does the first one coming back", async () => {
  const mine = await render(page());
  await touch("badges");
  expect(onScreen()).toEqual(["badges"]);
  await mine.unmount();

  // Signed out, and another account in: not the entry the one before chose.
  const theirs = await render(page({ ...user, id: OTHER }));
  expect(onScreen()).toEqual(["week"]);
  expect(builtNow()).toEqual(["week"]);
  expect(
    screen.getByRole("button", { name: "Week", selected: true }),
  ).toBeOnTheScreen();
  await theirs.unmount();

  // And back: the choice of before the change is let go.
  await render(page());
  expect(onScreen()).toEqual(["week"]);
});

test("with the look off the page is as it was: no selector, no entries, the row of «My activities»", async () => {
  turnLook(false);
  // Whatever was chosen while it was on.
  await open("badges");
  await render(page());
  expect(screen.queryByTestId("profile-tabs")).toBeNull();
  expect(builtNow()).toEqual([]);
  const kept = within(screen.getByTestId("profile-kept-card"));
  expect(kept.getByText("Favorites")).toBeOnTheScreen();
  expect(kept.getByText("My activities")).toBeOnTheScreen();
  expect(screen.queryByText("the list of activities", HIDDEN)).toBeNull();
  expect(built.times).toBe(0);
});
