import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import type { Session, StretchRoutine } from "@shaperoute/shared-types";
import session from "@shaperoute/shared-types/fixtures/session.json";
import routines from "@shaperoute/shared-types/fixtures/stretch-routines.json";
import { Alert, type AlertButton } from "react-native";

import { ActivitiesContext, type ActivitiesDoor } from "../activities/activitiesDoor";
import { FollowsContext, type FollowsDoor } from "../social/followsDoor";

import { MY_ROUTINE_KEY, MyRoutines } from "./MyRoutines";
import { forgetRoutines, keepRoutine, mergeRoutines, routinesOf } from "./routineStore";
import { routineExercises, routineMinutes } from "./routineItems";

// TASK-466 part E: «My routines» on the stretching home, and the editor.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("../stretchSport/StretchSessionHost", () => ({
  startCategorySession: jest.fn(),
}));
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
  return { File, files, Paths: { document: { uri: "file:///documents/" } } };
});

const { startCategorySession } = jest.requireMock<{ startCategorySession: jest.Mock }>(
  "../stretchSport/StretchSessionHost",
);
const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const [DESK, LONG_RUN] = routines.routines as StretchRoutine[];
const OWNER = 7;

/** The API: the routines of the fixture, and whatever is sent kept. */
const api = jest.fn(async (url: string, init?: RequestInit) => {
  if (init?.method === "PUT") {
    const key = decodeURIComponent(url.split("/").pop() ?? "");
    return Response.json({ ...JSON.parse(String(init.body)), key }, { status: 201 });
  }
  if (init?.method === "DELETE") {
    return new Response(null, { status: 204 });
  }
  return Response.json({ routines: [DESK, LONG_RUN] }, { status: 200 });
});

function doors(signed: boolean) {
  const follows = {
    apiUrl: "http://api",
    account: {
      state: signed
        ? { status: "signedIn", session: session as Session }
        : { status: "signedOut" },
      sessionEnded: () => {},
    },
    openProfile: () => {},
  } as unknown as FollowsDoor;
  const activities = {
    signedIn: signed,
    owner: signed ? OWNER : null,
  } as unknown as ActivitiesDoor;
  return { follows, activities };
}

async function show(signed = true) {
  const { follows, activities } = doors(signed);
  await render(
    <FollowsContext.Provider value={follows}>
      <ActivitiesContext.Provider value={activities}>
        <MyRoutines fetchFn={api as unknown as typeof fetch} />
      </ActivitiesContext.Provider>
    </FollowsContext.Provider>,
  );
  // The API's list has come.
  await act(async () => {});
}

function press(testID: string) {
  return act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });
}

beforeEach(() => {
  files.clear();
  forgetRoutines();
  api.mockClear();
  startCategorySession.mockClear();
});

test("signed out, there are no routines to show", async () => {
  await show(false);
  expect(screen.queryByTestId("my-routines")).toBeNull();
  expect(api).not.toHaveBeenCalled();
});

test("the account's routines, each with its length; a touch starts it", async () => {
  await show();
  expect(screen.getByText("MY ROUTINES")).toBeOnTheScreen();
  expect(screen.getByText("Desk break")).toBeOnTheScreen();
  const { exercises } = routineExercises(LONG_RUN.items);
  const minutes = routineMinutes(exercises);
  expect(screen.getByText(`${minutes} min · 8 exercises`)).toBeOnTheScreen();

  await press(`my-routine-${LONG_RUN.key}`);
  expect(startCategorySession).toHaveBeenCalledWith(MY_ROUTINE_KEY, minutes, exercises);
  // Each exercise held for the seconds of the routine.
  const [, , given] = startCategorySession.mock.calls[0];
  expect(given[0]).toMatchObject({ key: "quad", seconds: 60 });
});

test("a new routine: exercises chosen by area, seconds, order, name", async () => {
  await show();
  await press("my-routines-new");
  expect(screen.getByRole("header", { name: "New routine" })).toBeOnTheScreen();
  // Nothing to save without exercises.
  expect(screen.getByTestId("routine-save")).toBeDisabled();

  await press("routine-add");
  expect(screen.getByTestId("routine-chooser")).toBeOnTheScreen();
  await press("routine-pick-quad");
  await press("routine-pick-hamstring");
  await press("routine-pick-calf");
  await press("routine-chooser-done");
  expect(screen.queryByTestId("routine-chooser")).toBeNull();
  expect(screen.getByTestId("routine-total")).toHaveTextContent(/· 3 exercises$/);

  await press("routine-seconds-0-45");
  await press("routine-down-0");
  await press("routine-remove-2");
  await act(async () => {
    fireEvent.changeText(screen.getByTestId("routine-name"), "  Legs  ");
  });
  await press("routine-save");
  expect(screen.queryByTestId("routine-editor")).toBeNull();

  const legs = routinesOf(OWNER).find((one) => one.name === "Legs");
  expect(legs?.items).toEqual([
    { exercise: "hamstring", seconds: expect.any(Number) },
    { exercise: "quad", seconds: 45 },
  ]);
  expect(screen.getByText("Legs")).toBeOnTheScreen();
  // Sent to the API.
  expect(api).toHaveBeenCalledWith(
    `http://api/me/stretch-routines/${legs?.key}`,
    expect.objectContaining({ method: "PUT" }),
  );
});

test("a name left empty is «My routine»", async () => {
  await show();
  await press("my-routines-new");
  await press("routine-add");
  await press("routine-pick-quad");
  await press("routine-chooser-done");
  await press("routine-save");
  expect(routinesOf(OWNER).map((one) => one.name)).toContain("My routine");
});

test("with twenty already, a new one is not made", async () => {
  mergeRoutines(OWNER, [DESK, LONG_RUN]);
  for (let n = 0; n < 18; n += 1) {
    keepRoutine(
      OWNER,
      null,
      { name: `R${n}`, items: DESK.items },
      Date.UTC(2026, 0, 1, n),
    );
  }
  await show();
  await press("my-routines-new");
  expect(screen.queryByTestId("routine-editor")).toBeNull();
  expect(
    screen.getByText("You already have 20 routines: delete one to add this."),
  ).toBeOnTheScreen();
});

test("«Edit» changes one; «Delete routine» asks, then deletes it", async () => {
  await show();
  await press(`my-routine-edit-${DESK.key}`);
  expect(screen.getByRole("header", { name: "Edit routine" })).toBeOnTheScreen();
  expect(screen.getByTestId("routine-name").props.value).toBe("Desk break");
  expect(screen.getByTestId("routine-total")).toHaveTextContent(/· 5 exercises$/);

  const alert = jest
    .spyOn(Alert, "alert")
    .mockImplementation((_title, _message, buttons?: AlertButton[]) => {
      buttons?.find((button) => button.style === "destructive")?.onPress?.();
    });
  await press("routine-delete");
  expect(alert).toHaveBeenCalledWith("Delete routine", "Desk break", expect.any(Array));
  expect(screen.queryByTestId("routine-editor")).toBeNull();
  expect(screen.queryByText("Desk break")).toBeNull();
  expect(api).toHaveBeenCalledWith(
    `http://api/me/stretch-routines/${DESK.key}`,
    expect.objectContaining({ method: "DELETE" }),
  );
  alert.mockRestore();
});

test("exercises of a newer app: said, not shown, kept when saved", async () => {
  const items = [
    { exercise: "someNewPose", seconds: 30 as const },
    { exercise: "quad", seconds: 30 as const },
  ];
  const kept = keepRoutine(OWNER, null, { name: "Newer", items });
  if (kept === "full") throw new Error("full");
  await show();
  expect(
    screen.getByText("Some exercises are from a newer MuW: update the app."),
  ).toBeOnTheScreen();

  await press(`my-routine-edit-${kept.key}`);
  expect(screen.getByTestId("routine-total")).toHaveTextContent(/· 1 exercises$/);
  await press("routine-seconds-0-60");
  await press("routine-save");
  expect(routinesOf(OWNER).find((one) => one.key === kept.key)?.items).toEqual([
    { exercise: "quad", seconds: 60 },
    { exercise: "someNewPose", seconds: 30 },
  ]);
});

test("«Post» puts the routine in the Feed: no choosing, a line, who sees it", async () => {
  await show();
  await press(`my-routine-post-${LONG_RUN.key}`);
  expect(screen.getByTestId("my-routine-posting")).toBeOnTheScreen();
  // The routine already chosen: its tile, then the line and «Post».
  expect(screen.queryByTestId("routine-post-choose")).toBeNull();
  expect(
    within(screen.getByTestId("routine-tile")).getByText(LONG_RUN.name),
  ).toBeOnTheScreen();
  await act(async () => {
    fireEvent.changeText(
      screen.getByTestId("routine-post-line"),
      "  After Sunday's run ",
    );
  });
  await press("routine-post-who");
  await press("routine-post-who-followers");
  await press("routine-post-post");
  expect(screen.queryByTestId("my-routine-posting")).toBeNull();
  const put = api.mock.calls.find(
    ([url, init]) => url.includes("/me/routine-posts/") && init?.method === "PUT",
  );
  expect(put).toBeDefined();
  // Only its name and exercises: never its key, place or time.
  expect(JSON.parse(String(put?.[1]?.body))).toEqual({
    routine: { name: LONG_RUN.name, items: LONG_RUN.items },
    description: "After Sunday's run",
    visibility: "followers",
  });
});

test("«Post» closed with ✕ posts nothing", async () => {
  await show();
  await press(`my-routine-post-${DESK.key}`);
  await press("my-routine-posting-close");
  expect(screen.queryByTestId("my-routine-posting")).toBeNull();
  expect(api.mock.calls.some(([url]) => url.includes("/me/routine-posts/"))).toBe(
    false,
  );
});
