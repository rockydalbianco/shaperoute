/**
 * «Who was there» on the outing's page (TASK-612 part B, ADR-0476): the
 * people, the count, the lines on the map, «Was this the outing?» with «Yes»
 * and «No», «I was there» with the choice, removing; nothing when off, for
 * an outsider, before the start.
 */
import asking from "@shaperoute/shared-types/fixtures/group-run-attended-asking.json";
import attended from "@shaperoute/shared-types/fixtures/group-run-attended.json";
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import type { GroupOutingDetail, GroupRunAttended } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, waitFor } from "@testing-library/react-native";
import { Alert } from "react-native";

import { answers, apiError } from "../../account/testing";
import type { PersonLine } from "../../map/messages";
import {
  AttendedCard,
  attendedLines,
  attendedProblem,
  useWhoWasThere,
  WhoWasThere,
} from "./WhoWasThere";

const mockMapProps = jest.fn();
jest.mock("../../map/MapView", () => {
  const { View } = jest.requireActual("react-native");
  return {
    MapView: (props: object) => {
      mockMapProps(props);
      return <View testID="map" />;
    },
  };
});

const OVER = { ...outing, status: "over" } as unknown as GroupOutingDetail;
const ATTENDED = attended as unknown as GroupRunAttended;
const ASKING = asking as unknown as GroupRunAttended;
const PATH = `/group-runs/${OVER.id}/attended`;

type Shown = {
  run?: GroupOutingDetail;
  asked?: boolean;
  on?: boolean;
  onOpenProfile?: jest.Mock;
  onOpenPost?: jest.Mock;
  onSessionEnded?: jest.Mock;
};

/** The outing's page as far as «Who was there» goes: the card at the top,
 * something between, the section below. */
function Page({
  fetchFn,
  run,
  asked,
  on,
  onOpenProfile,
  onOpenPost,
  onSessionEnded,
}: Required<Shown> & { fetchFn: jest.Mock }) {
  const who = useWhoWasThere({
    run,
    apiUrl: "http://api",
    token: "t",
    asked,
    // A new function at each render, as the page gives.
    onSessionEnded: () => onSessionEnded(),
    on,
    fetchFn,
    apiKey: null,
  });
  return (
    <>
      <AttendedCard who={who} />
      <WhoWasThere who={who} onOpenProfile={onOpenProfile} onOpenPost={onOpenPost} />
    </>
  );
}

async function show(
  fetchFn: jest.Mock,
  {
    run = OVER,
    asked = false,
    on = true,
    onOpenProfile = jest.fn(),
    onOpenPost = jest.fn(),
    onSessionEnded = jest.fn(),
  }: Shown = {},
) {
  await render(
    <Page
      fetchFn={fetchFn}
      run={run}
      asked={asked}
      on={on}
      onOpenProfile={onOpenProfile}
      onOpenPost={onOpenPost}
      onSessionEnded={onSessionEnded}
    />,
  );
  return { onOpenProfile, onOpenPost, onSessionEnded };
}

const calls = (fetchFn: jest.Mock) =>
  fetchFn.mock.calls.map(([url, init]: [string, RequestInit | undefined]) => [
    url.replace("http://api", ""),
    init?.method ?? "GET",
  ]);

beforeEach(() => mockMapProps.mockClear());
afterEach(() => jest.restoreAllMocks());

test("the members see who was there, their lines on the map, in colours", async () => {
  const fetchFn = answers({ status: 200, body: attended });
  const { onOpenProfile, onOpenPost } = await show(fetchFn);
  expect(await screen.findByText("2 were there")).toBeTruthy();
  expect(screen.getByText("anna")).toBeTruthy();
  expect(screen.getByText("luca")).toBeTruthy();
  const props = mockMapProps.mock.calls.at(-1)[0];
  expect(props.start).toEqual(OVER.start);
  // Without a route, only the meeting point under the lines.
  expect(props.route).toBeNull();
  expect(props.people).toEqual(attendedLines(ATTENDED.people));
  expect(new Set(props.people.map((one: { colour: string }) => one.colour)).size).toBe(
    2,
  );
  // Never a time: the activities say their sport and distance only.
  expect(screen.queryByText(/09:05|9:05/)).toBeNull();

  await fireEvent.press(screen.getByLabelText("anna's profile"));
  expect(onOpenProfile).toHaveBeenCalledWith(ATTENDED.people[0].person);
  // Anna's post is in who looks' Feed; Luca's is not.
  await fireEvent.press(
    screen.getByTestId(`who-was-there-${ATTENDED.people[0].person.public_id}`),
  );
  expect(onOpenPost).toHaveBeenCalledWith(ATTENDED.people[0].post_id);
  await fireEvent.press(
    screen.getByTestId(`who-was-there-${ATTENDED.people[1].person.public_id}`),
  );
  expect(onOpenPost).toHaveBeenCalledTimes(1);
});

test("off, before the start, or not of a group: nothing is asked, nothing shows", async () => {
  const fetchFn = answers({ status: 200, body: attended });
  await show(fetchFn, { on: false });
  await show(fetchFn, { run: { ...OVER, status: "upcoming" } });
  await show(fetchFn, { run: { ...OVER, status: "cancelled" } });
  await show(fetchFn, { run: { ...OVER, group_id: null } });
  expect(screen.queryByTestId("who-was-there")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("an outsider, or an API of before, sees nothing", async () => {
  const fetchFn = answers({ status: 404, body: apiError("http_error", "Not Found") });
  await show(fetchFn);
  await waitFor(() => expect(fetchFn).toHaveBeenCalled());
  expect(screen.queryByTestId("who-was-there")).toBeNull();
});

test("a session that ended is told", async () => {
  const fetchFn = answers({ status: 401, body: apiError("session_expired") });
  const { onSessionEnded } = await show(fetchFn);
  await waitFor(() => expect(onSessionEnded).toHaveBeenCalled());
});

test("who went is asked «Was this the outing?»: «Yes» adds the activity", async () => {
  const fetchFn = answers(
    { status: 200, body: asking },
    { status: 200, body: { ...attended, may_add: false } },
  );
  await show(fetchFn, { asked: true, run: { ...OVER, status: "started" } });
  expect(await screen.findByText("Was this the outing?")).toBeTruthy();
  expect(screen.getByText("Nobody has added an activity yet.")).toBeTruthy();
  expect(
    screen.getByText(
      `The members of ${OVER.group_name} will see your name, your photo and this activity's sport, distance and line on the outing. Never your times or pace.`,
    ),
  ).toBeTruthy();
  expect(screen.queryByTestId("i-was-there")).toBeNull();
  await fireEvent.press(screen.getByTestId("attended-yes"));
  expect(await screen.findByText("2 were there")).toBeTruthy();
  expect(screen.queryByTestId("was-this-the-outing")).toBeNull();
  expect(calls(fetchFn)).toEqual([
    [PATH, "GET"],
    [PATH, "PUT"],
  ]);
  expect(JSON.parse(String(fetchFn.mock.calls[1][1]?.body))).toEqual({
    key: ASKING.fitting[0].key,
  });
});

test("«No» does not offer it again, and adds nothing", async () => {
  const fetchFn = answers({ status: 200, body: asking }, { status: 204 });
  await show(fetchFn, { asked: true });
  await fireEvent.press(await screen.findByTestId("attended-no"));
  await waitFor(() => expect(screen.queryByTestId("was-this-the-outing")).toBeNull());
  expect(calls(fetchFn)).toEqual([
    [PATH, "GET"],
    [`${PATH}/no`, "POST"],
  ]);
  // «I was there» still lets who changed their mind choose.
  expect(screen.getByTestId("i-was-there")).toBeTruthy();
});

test("who did not say «I'm going» has «I was there» and chooses the activity", async () => {
  const fetchFn = answers(
    { status: 200, body: asking },
    { status: 200, body: attended },
  );
  await show(fetchFn, { asked: false });
  await fireEvent.press(await screen.findByTestId("i-was-there"));
  expect(screen.getByText("Choose your activity")).toBeTruthy();
  await fireEvent.press(screen.getByTestId(`attended-choose-${ASKING.fitting[0].key}`));
  expect(await screen.findByText("2 were there")).toBeTruthy();
  expect(calls(fetchFn).at(-1)).toEqual([PATH, "PUT"]);
});

test("no fitting activity: «I was there» says so", async () => {
  const fetchFn = answers({ status: 200, body: { ...asking, fitting: [] } });
  await show(fetchFn, { asked: true });
  await fireEvent.press(await screen.findByTestId("i-was-there"));
  expect(
    screen.getByText("None of your activities fits this outing's day and place."),
  ).toBeTruthy();
});

test("an activity the API refuses says why, in the approved words", async () => {
  const used = apiError("http_error", "This activity is already on another outing.");
  const fetchFn = answers({ status: 200, body: asking }, { status: 409, body: used });
  await show(fetchFn, { asked: true });
  await fireEvent.press(await screen.findByTestId("attended-yes"));
  expect(
    await screen.findByText("This activity is already on another outing."),
  ).toBeTruthy();
  expect(
    attendedProblem({
      kind: "api_error",
      retryAfterS: null,
      code: "invalid_request",
      message: "This activity doesn't fit the outing's day and place.",
      suggested_distance_m: null,
    }),
  ).toBe("This activity doesn't fit the outing's day and place.");
});

test("the owner removes their own, after a question", async () => {
  const alert = jest.spyOn(Alert, "alert");
  const fetchFn = answers(
    { status: 200, body: attended },
    { status: 204 },
    { status: 200, body: { ...attended, count: 1, people: [attended.people[0]] } },
  );
  await show(fetchFn);
  const mine = ATTENDED.people[1];
  await fireEvent.press(
    await screen.findByTestId(`who-was-there-remove-${mine.person.public_id}`),
  );
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe("Remove my activity");
  expect(message).toBe(
    `Remove your activity from ${OVER.title}? The members won't see it here any more.`,
  );
  await act(async () => buttons?.at(-1)?.onPress?.());
  expect(await screen.findByText("1 was there")).toBeTruthy();
  expect(calls(fetchFn)).toEqual([
    [PATH, "GET"],
    [PATH, "DELETE"],
    [PATH, "GET"],
  ]);
});

test("the admin removes another's from the outing", async () => {
  const alert = jest.spyOn(Alert, "alert");
  const other = { ...attended.people[0], may_remove: true };
  const fetchFn = answers(
    { status: 200, body: { ...attended, people: [other, attended.people[1]] } },
    { status: 204 },
    { status: 200, body: { ...attended, count: 1, people: [attended.people[1]] } },
  );
  await show(fetchFn);
  await fireEvent.press(
    await screen.findByTestId(`who-was-there-remove-${other.person.public_id}`),
  );
  expect(screen.getAllByText("Remove from the outing").length).toBeGreaterThan(0);
  const [title, message, buttons] = alert.mock.calls[0];
  expect(title).toBe("Remove from the outing");
  expect(message).toBe(`Remove anna's activity from ${OVER.title}?`);
  await act(async () => buttons?.at(-1)?.onPress?.());
  await screen.findByText("1 was there");
  expect(calls(fetchFn)[1]).toEqual([`${PATH}/${other.person.public_id}`, "DELETE"]);
});

test("each line ends in the face: the photo read from its address, or the initial", async () => {
  const withPhoto = {
    ...attended,
    people: [
      {
        ...attended.people[0],
        person: { ...attended.people[0].person, photo_url: "/p/anna" },
      },
      attended.people[1],
    ],
  };
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    if (url.endsWith("/p/anna")) {
      expect(init?.headers).toMatchObject({ Authorization: "Bearer t" });
      return new Response(new Uint8Array([1, 2, 3]), {
        status: 200,
        headers: { "Content-Type": "image/jpeg" },
      });
    }
    return new Response(JSON.stringify(withPhoto), {
      status: 200,
      headers: { "Content-Type": "application/json" },
    });
  });
  await show(fetchFn as unknown as jest.Mock);
  await screen.findByText("2 were there");
  await waitFor(() =>
    expect(
      mockMapProps.mock.calls.at(-1)[0].people.map((one: PersonLine) => one.face),
    ).toEqual([
      { photo: "data:image/jpeg;base64,AQID", initial: "A" },
      { photo: null, initial: "L" },
    ]),
  );
  // Read once: a new render does not ask again.
  expect(fetchFn.mock.calls.filter(([url]) => url.endsWith("/p/anna"))).toHaveLength(1);
});
