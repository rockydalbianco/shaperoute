/// <reference types="node" />

import { readdirSync, readFileSync, statSync } from "fs";
import { join, relative } from "path";
import ts from "typescript";

/**
 * Two checks on how the app's code calls `t` (TASK-590 A), beside the
 * tables' own in `tables.test.ts`:
 *
 * - a number before a plural noun, «{n} sets», goes through `tPlural`: with
 *   `t` it reads «1 sets», and French wants the singular for 0 too;
 * - `t(row.title)` shows a text marked with `tLater` where it is written: a
 *   `title: "…"` in the same file without it is an English text no table
 *   has.
 */

const APP = join(__dirname, "..", "..");

function sourceFiles(directory: string): string[] {
  return readdirSync(directory).flatMap((name) => {
    const path = join(directory, name);
    if (statSync(path).isDirectory()) {
      return sourceFiles(path);
    }
    return /\.tsx?$/.test(name) && !/\.test\.tsx?$/.test(name) ? [path] : [];
  });
}

const FILES = [join(APP, "App.tsx"), ...sourceFiles(join(APP, "src"))].map((path) => ({
  where: relative(APP, path),
  file: ts.createSourceFile(
    path,
    readFileSync(path, "utf8"),
    ts.ScriptTarget.Latest,
    true,
    path.endsWith(".tsx") ? ts.ScriptKind.TSX : ts.ScriptKind.TS,
  ),
}));

function isText(
  node: ts.Node,
): node is ts.StringLiteral | ts.NoSubstitutionTemplateLiteral {
  return ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node);
}

function each(node: ts.Node, visit: (node: ts.Node) => void): void {
  visit(node);
  ts.forEachChild(node, (child) => each(child, visit));
}

/** `t(…)`, as the app calls it: a plain name `t`. */
function tCall(node: ts.Node): ts.CallExpression | null {
  return ts.isCallExpression(node) &&
    ts.isIdentifier(node.expression) &&
    node.expression.text === "t" &&
    node.arguments.length > 0
    ? node
    : null;
}

// «{n} sets»: a mark before an English plural. Marks that are words, not
// numbers, stay out: «{name} wants», «{distance} runs».
const PLURAL = /\{(\w+)\} ([A-Za-z]+s)\b/g;
const NOT_NUMBERS = new Set(["name", "distance", "exercise", "muscle"]);

// The texts of this kind already in the app on 2026-12-07: values that are
// fixed or always more than one (the reading of 2026-12-05), or a choice
// made by hand before them. A new one goes through `tPlural` instead.
const PLURAL_WITH_T = new Set([
  // account/fields.ts
  "A password is at least {min} characters.",
  "A password is at most {max} characters.",
  // account/messages.ts
  "Too many tries. Wait {minutes} minutes and try again.",
  // api/comments.ts
  "A comment is at most {max} characters.",
  // api/messages.ts
  "A message is at most {max} characters.",
  // coach/tipText.ts
  "You did all your reps at {old} twice in a row. Add weight and start again from {min} reps.",
  "You stopped below {min} reps twice in a row. A little less weight helps you finish your sets.",
  "Your estimated max hasn't moved in 3 workouts. Try {min2}–{max2} reps for the next weeks.",
  "{muscle} got {sets} sets this week. Above 20 adds tiredness more than muscle.",
  "You trained it hard {hours} hours ago. Today pick another muscle, or keep it light.",
  "{weeks} weeks of steady work. Do about half the sets this week, same weights.",
  "You've been away {days} days. Start this week at about 85% of your weights.",
  // engine/OfflineMapsSetting.tsx
  "Up to {count} places.",
  // explore/ExploreHero.tsx
  "{count} drawings in {cities} city · the nearest first",
  "{count} drawings in {cities} cities · the nearest first",
  "{count} drawings · the nearest first",
  // game/ChallengeView.tsx
  "{count} pieces · {goal} each",
  "{done} of {total} pieces done",
  // game/CollectionList.tsx
  "{name}, {unlocked} of {total} shapes",
  // game/CollectionPage.tsx
  "{unlocked} of {total} shapes",
  // game/PrizesPage.tsx
  "Your profile shows up to {count} badges.",
  // game/UnlockLayer.tsx
  "You met its goal in {count} runs.",
  // game/prizesText.ts
  "{runs} of {need} runs for gold",
  "{runs} of {need} runs for silver",
  // gear/GearPicker.tsx
  "Up to {count} items on an activity.",
  // groups/ExploreGroups.tsx
  "Write at least {count} letters of a group's name.",
  // gym/GymCalendar.tsx
  "{n} times · {time}",
  // gym/GymDrawGuide.tsx
  "This month: {n} times",
  "{n} plans",
  // gym/GymPlanWizard.tsx
  "The whole body, {n} times a week. Touch an exercise to change it.",
  "About {n} minutes",
  "A cycle of {n} weeks, then again with the new weights.",
  "A cycle of {n} weeks, then it starts again from where you got to.",
  // gym/GymPlans.tsx
  "{n} exercises",
  // gym/HistoryChart.tsx
  "From {low} to {high}, {count} workouts",
  // gym/RestPanel.tsx
  "{seconds} seconds less rest",
  "{seconds} seconds more rest",
  // gym/RunnerStep.tsx
  "{n} minutes",
  // gym/TargetSteps.tsx
  "The plan counts the weeks by itself: {n} weeks",
  "In {have} weeks you get to {reach}.",
  "For {target} you need {needed} weeks, you have {have}.",
  "At most {n} weeks: choose a nearer date.",
  "{n} weeks. The climb grows by a tenth, every 4th lighter, the last day is the trip.",
  "{n} weeks. The long one grows by a tenth, every 4th lighter, the last day is the race.",
  // gym/WorkoutScreen.tsx
  "Plan: {done}/{total} sets",
  // gym/planWizardWeeks.ts
  "+{n} reps",
  // mapdraw/DrawOnMap.tsx
  "Angle, {deg} degrees. Double tap to type it",
  // messages/ConversationScreen.tsx
  "This video is longer than {seconds} seconds. Choose a shorter one.",
  // nutrition/Celebration.tsx
  "{count} days in your diary",
  // nutrition/WeightPage.tsx
  "Of your starting weight, in {count} weeks",
  "{change} in {count} weeks",
  "Same {count} weeks",
  // profile/EditProfile.tsx
  "{length} of {max} characters",
  // profile/profileFields.ts
  "A bio is at most {max} characters.",
  // route/ShapeGrid.tsx
  "See all {count} shapes",
  // route/wordInput.ts
  "At most {most} letters.",
  "At most {most} letters: each needs {each} mi, and the app goes up to {highest} mi.",
  "At most {most} letters: each needs {each} km, and the app goes up to {highest} km.",
  // screens/RunDashboard.tsx
  "{metres} metres: {pace}",
  // share/SharePost.tsx
  "Your post has {count} photos already. Remove one first.",
  // social/DrawingComments.tsx
  "{count} of {max} characters",
  // social/SkiNamesList.tsx
  "{name}, {times} times",
  // stretch/MorningStretchSetting.tsx
  "MuW can't read your phone's alarm. Set here the time it rings: {minutes} minutes later a reminder opens your Morning routine.",
  // stretch/TodayCard.tsx
  "{count} exercises",
  "See the {count} exercises",
  // stretch/morning.ts
  "{minutes} minutes to wake up your body. Tap to start.",
  // swim/turns.ts
  "The same turns every lap, {laps} laps, then back to the shore.",
  // takeoffs/TakeoffSheet.tsx
  "{flights} flights by {pilots} pilots",
  // trainingmode/TrainingWorkoutsPage.tsx
  "{n} times",
  // yoga/CoursePage.tsx
  "{done} of {days} days",
  // yoga/YogaPractice.tsx
  "{count} poses",
  // yoga/classes/ClassPage.tsx
  "{left} of {seats} seats left",
  // yoga/courseText.ts
  "{days} days",
  // groupShapes/ (TASK-602 part B): a shape has 2 to 20 pieces, never 1.
  "Time is up: {done} of {total} pieces drawn.",
]);

test("a number before a plural noun goes through tPlural", () => {
  const found: string[] = [];
  for (const { where, file } of FILES) {
    each(file, (node) => {
      const call = tCall(node);
      const text = call === null ? null : call.arguments[0];
      if (text === null || !isText(text)) {
        return;
      }
      const numbers = [...text.text.matchAll(PLURAL)].filter(
        (match) => !NOT_NUMBERS.has(match[1]),
      );
      if (numbers.length > 0 && !PLURAL_WITH_T.has(text.text)) {
        const line = file.getLineAndCharacterOfPosition(text.getStart()).line + 1;
        found.push(`${where}:${line} ${text.text}`);
      }
    });
  }
  expect(found).toEqual([]);
});

test("the list of plurals written with t has only texts still in the app", () => {
  const texts = new Set<string>();
  for (const { file } of FILES) {
    each(file, (node) => {
      const call = tCall(node);
      if (call !== null && isText(call.arguments[0])) {
        texts.add(call.arguments[0].text);
      }
    });
  }
  expect([...PLURAL_WITH_T].filter((text) => !texts.has(text))).toEqual([]);
});

test("a field shown with t(row.field) is marked with tLater where it is written", () => {
  const found: string[] = [];
  for (const { where, file } of FILES) {
    const fields = new Set<string>();
    each(file, (node) => {
      const call = tCall(node);
      if (call !== null && ts.isPropertyAccessExpression(call.arguments[0])) {
        fields.add(call.arguments[0].name.text);
      }
    });
    if (fields.size === 0) {
      continue;
    }
    each(file, (node) => {
      if (
        ts.isPropertyAssignment(node) &&
        (ts.isIdentifier(node.name) || ts.isStringLiteral(node.name)) &&
        fields.has(node.name.text) &&
        isText(node.initializer)
      ) {
        const line = file.getLineAndCharacterOfPosition(node.getStart()).line + 1;
        found.push(`${where}:${line} ${node.name.text}: "${node.initializer.text}"`);
      }
    });
  }
  expect(found).toEqual([]);
});

test("the checks see the app's calls", () => {
  // A plural through tPlural is not a t call, so it is not found here.
  const plural = FILES.find(({ where }) =>
    where.endsWith(join("stretch", "ExercisePage.tsx")),
  );
  expect(plural).toBeDefined();
  expect(PLURAL_WITH_T.has("{n} times")).toBe(true);
});
