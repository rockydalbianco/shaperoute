import { readdirSync, readFileSync, statSync } from "node:fs";
import { join, relative } from "node:path";

// The swipe between the pages (TASK-379, ADR-0323) never takes a finger that
// starts on something of a page that slides sideways itself: a row of cards,
// the photos of a post. On iOS a scroll inside the strip of the pages keeps
// the finger that starts on it while it can move, and at its ends as long as
// it bounces; one that does not bounce hands the finger on at its end. The
// source is what is checked, so a row added or changed later is caught too.

const SRC = join(__dirname, "..");

/** Every horizontal scroll of the app but the strip itself and the card
 * below. Most lie in the pages; the others keep the same rule, so they may
 * move into one. */
const ROWS = [
  // In «Feed»: the photos of a post, and of the posts of a contest; the
  // filters of the lens «Style» (TASK-384).
  "feed/FeedPost.tsx",
  "contest/ContestGallery.tsx",
  // And the photos of a post of photos only (TASK-312 part C2).
  "feed/PhotoFeedPost.tsx",
  "feed/StyleLens.tsx",
  // And the row «Group runs» under «Live» (TASK-309 part B2).
  "groupRuns/GroupRunsRow.tsx",
  // In «Draw»: «NEAR YOU».
  "route/NearYou.tsx",
  // And, for the sport «Stretching», the moments of the day on the
  // stretching home (TASK-520 part D1).
  "stretch/StretchHome.tsx",
  // In «Explore», on land and on the water, and its search.
  "explore/CityWords.tsx",
  "explore/ExploreTools.tsx",
  "explore/IdeasFromEurope.tsx",
  "explore/NearbyTowns.tsx",
  "explore/RecommendedRow.tsx",
  "explore/RideItYourself.tsx",
  // The shapes of the season (TASK-595).
  "explore/SeasonRow.tsx",
  "paddle/PaddleExplore.tsx",
  // And, at the very end of «Explore», the groups near you (TASK-495 D).
  "groups/ExploreGroups.tsx",
  "search/SearchScreen.tsx",
  "search/StartState.tsx",
  // Out of the pages: on the map («Draw on the map», a card over the map,
  // the photos of a themed route), in the game, in the route's panel.
  "mapdraw/FigureTiles.tsx",
  "social/DrawingCard.tsx",
  "explore/StopPhotos.tsx",
  "game/NewChallenge.tsx",
  "route/WhileRouting.tsx",
  // In «Share your run»: the animals of the video (TASK-408).
  "share/CharacterRow.tsx",
  // In the video's «Emoji» panel: the emoji of the video (TASK-408 C1).
  "share/VideoEmojiRow.tsx",
  // In the search's «Ski»: the hours of a resort's weather (TASK-406 C).
  "ski/ResortWeather.tsx",
  // In the gym's guide, over the whole screen: the tabs of a week of more
  // than four workouts (TASK-433 C).
  "gym/GymPlanWizard.tsx",
  // In «My plans», over the whole screen: the tabs of a plan's workouts and
  // its weeks beyond four in the table (TASK-506 A).
  "gym/PlanTable.tsx",
  // In the activity calendar, over the whole screen: the chips of the
  // sports (TASK-462 B).
  "activities/ActivityCalendar.tsx",
  // «Recent» on top of «+ Exercise», over the whole screen, and in the page
  // «Workouts» of the training mode (TASK-653).
  "gym/RecentExercisesRow.tsx",
  // The flight screen, over the whole screen in its own Modal: its pages of
  // widgets (TASK-479 B1).
  "air/FlightScreen.tsx",
  // The page of a user's recipe, over the whole screen: its photos
  // (TASK-564 part C1).
  "nutrition/userRecipes/UserRecipeSheet.tsx",
  // A post over the whole screen, in its own Modal: its pages, the photos
  // and the activity (TASK-671 part A).
  "feed/PostViewer.tsx",
  // The page of a post, over the whole screen in its own Modal: its pages
  // at the top, the photos and the map (TASK-671 part D).
  "feed/PostPagePages.tsx",
  // On the map of takeoffs, also the «Takeoffs» page of the paragliding
  // mode: the row of «My takeoffs» under its title (TASK-639 part B).
  "takeoffs/MyTakeoffsRow.tsx",
  // The weight page, over the whole screen in its sheet: the columns of
  // the «Monthly table» of the measurements (TASK-674 part C).
  "nutrition/MeasureTablePage.tsx",
];

/** The one that hands the finger on: the drawing, then the photo, of a card
 * (TASK-350), and the rows that hold such cards and keep it. */
const HANDS_ON = "explore/RouteCard.tsx";
const PHOTO_ROWS = ["explore/IdeasFromEurope.tsx", "explore/NearbyTowns.tsx"];

function sources(dir: string): string[] {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) {
      return sources(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

/** The opening tags of `tag` in `code`, with their props: up to the `>`
 * that closes the tag, not one of an arrow or inside braces. */
function openingTags(code: string, tag: string): string[] {
  const tags: string[] = [];
  const start = new RegExp(`<${tag.replace(".", "\\.")}(?![\\w.])`, "g");
  for (const found of code.matchAll(start)) {
    let depth = 0;
    let end = found.index + found[0].length;
    for (; end < code.length; end += 1) {
      const char = code[end];
      if (char === "{") {
        depth += 1;
      } else if (char === "}") {
        depth -= 1;
      } else if (char === ">" && depth === 0 && code[end - 1] !== "=") {
        break;
      }
    }
    tags.push(code.slice(found.index, end + 1));
  }
  return tags;
}

function horizontalScrolls(code: string): string[] {
  return ["ScrollView", "FlatList", "Animated.ScrollView", "Animated.FlatList"]
    .flatMap((tag) => openingTags(code, tag))
    .filter((props) => /\bhorizontal\b(?!=\{false\})/.test(props));
}

const read = (file: string) => readFileSync(join(SRC, file), "utf8");

test.each(ROWS)("%s keeps the finger that starts on it, at its ends too", (file) => {
  const scrolls = horizontalScrolls(read(file));
  // ContestGallery holds posts of the Feed: their photos are FeedPost's.
  if (file === "contest/ContestGallery.tsx") {
    expect(read(file)).toMatch(/<FeedPost\b/);
    return;
  }
  expect(scrolls.length).toBeGreaterThan(0);
  for (const props of scrolls) {
    expect(props).not.toMatch(/bounces=\{false\}/);
    expect(props).not.toMatch(/alwaysBounceHorizontal=\{false\}/);
  }
});

test("every horizontal scroll of the app is in the list", () => {
  const theStrip = "tabs/TabShell.tsx";
  const found = sources(SRC)
    .map((path) => relative(SRC, path))
    .filter(
      (file) => horizontalScrolls(readFileSync(join(SRC, file), "utf8")).length > 0,
    )
    .filter((file) => file !== theStrip && file !== HANDS_ON);
  expect(found.sort()).toEqual(
    ROWS.filter((file) => file !== "contest/ContestGallery.tsx").sort(),
  );
});

test("the drawing-then-photo card hands the finger on only inside a row that keeps it", () => {
  const [pages] = horizontalScrolls(read(HANDS_ON));
  expect(pages).toMatch(/pagingEnabled/);
  expect(pages).toMatch(/bounces=\{false\}/);
  // Only rows give a card its photo, so past the photo the row moves.
  const withPhoto = sources(SRC)
    .map((path) => relative(SRC, path))
    .filter((file) =>
      openingTags(readFileSync(join(SRC, file), "utf8"), "RouteCard").some((props) =>
        /\bphoto=/.test(props),
      ),
    );
  expect(withPhoto.sort()).toEqual(PHOTO_ROWS);
  for (const row of PHOTO_ROWS) {
    expect(horizontalScrolls(read(row)).length).toBeGreaterThan(0);
  }
});

test("no map to drag lies in a page: the map takes the whole screen, without the bar", () => {
  const withMap = sources(SRC)
    .map((path) => relative(SRC, path))
    .filter((file) =>
      /from "(\.\.\/map|\.)\/MapView"/.test(readFileSync(join(SRC, file), "utf8")),
    )
    .filter((file) => !file.startsWith("map/"));
  // The canvas of «Draw on the map» only drives the map App lays under it;
  // the live view (TASK-468) is a Modal over the whole screen, never a page;
  // so is the form of a group run, under the meeting point's map (TASK-495
  // part C2); and the run's views wrap the map App lays under everything
  // (TASK-504).
  expect(withMap).toEqual([
    "groupRuns/MeetingPointMap.tsx",
    "liveShare/LiveViewScreen.tsx",
    "mapdraw/useMapCanvas.ts",
    "navigation/LiveRunViews.tsx",
  ]);
  expect(read("liveShare/LiveViewScreen.tsx")).toMatch(/<Modal\b/);
  expect(read("groupRuns/GroupRunForm.tsx")).toMatch(/<Modal\b/);
  expect(read("groupRuns/GroupRunForm.tsx")).toMatch(/<MeetingPointMap\b/);
  expect(read("mapdraw/useMapCanvas.ts")).not.toMatch(/<MapView\b/);
});
