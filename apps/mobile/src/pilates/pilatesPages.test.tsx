import calendar from "@shaperoute/shared-types/fixtures/activity-calendar.json";
import { act, fireEvent, render, screen } from "@testing-library/react-native";

import { setCurrentOwner } from "../account/currentOwner";
import { answers } from "../account/testing";
import { Doors } from "../sportmode/testing";
import { forgetReadTools, ownedTools } from "./equipment";
import { PilatesSessions } from "./PilatesSessions";
import { PilatesToday } from "./PilatesToday";
import { SESSIONS, sessionsWith } from "./sessions";
import { detailLine } from "./sessionText";
import { suggestedSession } from "./suggested";
import { sessionName } from "./texts";

// TASK-676 part D2: the two pages of the Pilates mode.

jest.mock(
  "react-native-safe-area-context",
  () => jest.requireActual("react-native-safe-area-context/jest/mock").default,
);
jest.mock("expo-secure-store", () =>
  jest
    .requireActual<typeof import("../account/testing")>("../account/testing")
    .memorySecureStore(),
);
jest.mock("expo-file-system", () => jest.requireActual("../match/memoryFiles.testing"));
jest.mock("./PilatesSessionHost", () => ({ startPilatesSession: jest.fn() }));

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const { startPilatesSession } = jest.requireMock<{ startPilatesSession: jest.Mock }>(
  "./PilatesSessionHost",
);

/** A Thursday; the week began on Monday the 30th of November. */
const NOW = new Date(2026, 11, 3, 18);

beforeEach(() => {
  files.clear();
  setCurrentOwner(null);
  forgetReadTools();
  startPilatesSession.mockClear();
});

const press = (testID: string) =>
  act(async () => {
    fireEvent.press(screen.getByTestId(testID));
  });

async function today(signedIn: boolean, fetchFn: jest.Mock = jest.fn()) {
  await render(
    <Doors signedIn={signedIn}>
      <PilatesToday now={NOW} fetchFn={fetchFn as unknown as typeof fetch} />
    </Doors>,
  );
  await act(async () => {});
}

/** A month of the calendar, with these activities of the 2nd of December. */
function month(name: string, sports: readonly string[]) {
  return {
    status: 200,
    body: {
      ...calendar,
      month: name,
      days: [
        {
          day: 2,
          activities: sports.map((activity, n) => ({
            ...calendar.days[0].activities[0],
            id: `ab00000000000${200 + n}`,
            activity,
            started_at: new Date(2026, 11, 2, 9 + n).toISOString(),
            duration_s: 900,
            tracked: false,
          })),
        },
      ],
    },
  };
}

describe("«Today»", () => {
  it("signed out, proposes today's session and asks nothing", async () => {
    const fetchFn = jest.fn();
    await today(false, fetchFn);
    const session = suggestedSession(NOW, []);
    expect(screen.getByRole("header", { name: "Today" })).toBeOnTheScreen();
    expect(
      screen.getByLabelText(
        `Suggested: ${sessionName(session.key)}, ${detailLine(session)}`,
      ),
    ).toBeOnTheScreen();
    expect(screen.queryByTestId("stretch-week")).toBeNull();
    expect(screen.queryByTestId("pilates-last")).toBeNull();
    expect(fetchFn).not.toHaveBeenCalled();
    await press("pilates-suggested-start");
    expect(startPilatesSession).toHaveBeenCalledWith(session);
  });

  it("signed in, counts the week of pilates alone and shows the last one", async () => {
    await today(
      true,
      answers(
        { status: 200, body: { ...calendar, month: "2026-11", days: [] } },
        month("2026-12", ["pilates", "yoga"]),
      ) as unknown as jest.Mock,
    );
    expect(screen.getByLabelText("This week: 1 session · 15 min")).toBeOnTheScreen();
    expect(screen.getByText("Yesterday · 15 min")).toBeOnTheScreen();
  });
});

describe("«Sessions»", () => {
  const shown = () =>
    screen
      .getAllByTestId(/^pilates-session-/)
      .map(({ props }) => String(props.testID).replace("pilates-session-", ""));

  it("has the sessions on the mat, and with a tool also the tool's", async () => {
    await render(<PilatesSessions />);
    expect(screen.getByRole("header", { name: "Sessions" })).toBeOnTheScreen();
    expect(shown()).toEqual(sessionsWith([]).map(({ key }) => key));
    const ring = screen.getByRole("checkbox", { name: "Ring" });
    expect(ring).not.toBeChecked();
    await press("pilates-tool-ring");
    expect(screen.getByRole("checkbox", { name: "Ring" })).toBeChecked();
    expect(ownedTools()).toEqual(["ring"]);
    expect(shown()).toContain("pilates_ring");
    expect(shown()).not.toContain("pilates_reformerBasics");
    await press("pilates-tool-ring");
    expect(shown()).toEqual(sessionsWith([]).map(({ key }) => key));
  });

  it("opens the one touched", async () => {
    await render(<PilatesSessions />);
    await press("pilates-session-pilates_core");
    expect(startPilatesSession).toHaveBeenCalledWith(
      SESSIONS.find(({ key }) => key === "pilates_core"),
    );
  });
});
