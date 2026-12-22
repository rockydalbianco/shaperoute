/**
 * «Rides» on the page of an outing of a group (TASK-626 part B, ADR-0478):
 * who goes sees who drives and who needs a ride, offers or asks once, changes
 * the seats, removes its own and opens the group's chat. Off, or for who may
 * not see it, the section is nothing and asks nothing.
 */
import outing from "@shaperoute/shared-types/fixtures/group-outing.json";
import rides from "@shaperoute/shared-types/fixtures/group-run-rides.json";
import type { GroupOutingDetail, GroupRunRides } from "@shaperoute/shared-types";
import { fireEvent, render, screen } from "@testing-library/react-native";

import { apiError } from "../../account/testing";
import { RidesSection } from "./RidesSection";

const RUN = outing as unknown as GroupOutingDetail;
const RIDES = rides as unknown as GroupRunRides;
const NONE: GroupRunRides = { ...RIDES, drivers: [], looking: [], mine: null };
const LUCA = RIDES.mine?.person.public_id as string;
// «−» and «+» are hidden from a screen reader: the stepper is one element.
const HIDDEN = { includeHiddenElements: true };

type Answer = { status: number; body?: unknown } | Error;

/** The API: each request takes the next answer of its method. */
function api(answers: Partial<Record<"GET" | "PUT" | "DELETE", Answer[]>>) {
  return jest.fn(async (_url: string, init?: RequestInit) => {
    const method = (init?.method ?? "GET") as "GET" | "PUT" | "DELETE";
    const next = answers[method]?.shift();
    if (next === undefined) {
      throw new Error(`No answer left for ${method}`);
    }
    if (next instanceof Error) {
      throw next;
    }
    return next.body === undefined
      ? new Response(null, { status: next.status })
      : Response.json(next.body, { status: next.status });
  });
}

function calls(fetchFn: jest.Mock, method: string) {
  return fetchFn.mock.calls.filter(([, init]) => (init?.method ?? "GET") === method);
}

async function shown(
  fetchFn: jest.Mock,
  {
    run = RUN,
    goes = true,
    on = true,
    onOpenChat = jest.fn(),
    onOpenProfile = jest.fn(),
    onSessionEnded = jest.fn(),
  }: {
    run?: GroupOutingDetail | null;
    goes?: boolean;
    on?: boolean;
    onOpenChat?: jest.Mock;
    onOpenProfile?: jest.Mock;
    onSessionEnded?: jest.Mock;
  } = {},
) {
  const view = await render(
    <RidesSection
      run={run}
      goes={goes}
      apiUrl="http://api"
      token="the-token"
      onSessionEnded={onSessionEnded}
      onOpenProfile={onOpenProfile}
      onOpenChat={onOpenChat}
      on={on}
      fetchFn={fetchFn as unknown as typeof fetch}
      apiKey={null}
    />,
  );
  return { view, onOpenChat, onOpenProfile, onSessionEnded };
}

/** Whatever was due to come has come. */
async function settled() {
  await new Promise((resolve) => setTimeout(resolve, 0));
}

test("off, nothing shows and nothing is asked", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  await shown(fetchFn, { on: false });
  await settled();
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test("who goes sees who drives with the seats and who needs a ride", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  await shown(fetchFn);
  expect(
    await screen.findByText("2 drivers · 3 seats · 1 looking for a ride"),
  ).toBeTruthy();
  expect(screen.getByText("Rides")).toBeTruthy();
  expect(screen.getByText("Drivers")).toBeTruthy();
  expect(screen.getByText("Looking for a ride")).toBeTruthy();
  expect(screen.getByText("3 seats")).toBeTruthy();
  // 0 seats is «Full», and the row stays.
  expect(screen.getByText("Full")).toBeTruthy();
  expect(screen.getByText("marta")).toBeTruthy();
  // One's own row has «Change seats» and «Remove»; no new offer.
  expect(screen.getByTestId("ride-change-seats")).toBeTruthy();
  expect(screen.getByTestId("ride-remove")).toBeTruthy();
  expect(screen.queryByTestId("ride-drive")).toBeNull();
  expect(
    screen.getByText("Agree on times and where to meet in the group chat."),
  ).toBeTruthy();
  const [url, init] = fetchFn.mock.calls[0];
  expect(url).toBe(`http://api/group-runs/${RUN.id}/rides`);
  expect(init).toMatchObject({ method: "GET" });
});

test("the summary and the rows are only counts, names and seats", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  await shown(fetchFn);
  const summary = await screen.findByTestId("rides-summary");
  expect(summary.props.children).toMatch(
    /^(\d+ drivers?|1 driver|\d+ seats?|Full|\d+ looking for a ride)( · (\d+ drivers?|\d+ seats?|Full|\d+ looking for a ride))*$/,
  );
  for (const one of [...RIDES.drivers, ...RIDES.looking]) {
    const row = screen.getByTestId(`ride-${one.person.public_id}`);
    expect(JSON.stringify(row)).not.toMatch(/\+?\d{6,}|address|street|via /i);
  }
});

test("with no ride yet it says so and offers both", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: NONE }] });
  await shown(fetchFn);
  expect(await screen.findByText("No rides yet.")).toBeTruthy();
  expect(screen.getByText("I can drive")).toBeTruthy();
  expect(screen.getByText("I need a ride")).toBeTruthy();
});

test.each([
  ["who does not go", { goes: false }],
  ["an outing started", { run: { ...RUN, status: "started" } as GroupOutingDetail }],
  [
    "an outing cancelled",
    { run: { ...RUN, status: "cancelled" } as GroupOutingDetail },
  ],
  [
    "an outing not of a group",
    { run: { ...RUN, group_id: null } as GroupOutingDetail },
  ],
  ["the outing not read yet", { run: null }],
])("%s sees nothing and asks nothing", async (_name, props) => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  await shown(fetchFn, props);
  await settled();
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
  expect(fetchFn).not.toHaveBeenCalled();
});

test.each([403, 404])(
  "a %i (not a member, an API without rides) hides the section, no error",
  async (status) => {
    const fetchFn = api({
      GET: [{ status, body: apiError("http_error", "Not Found") }],
    });
    await shown(fetchFn);
    await settled();
    expect(fetchFn).toHaveBeenCalledTimes(1);
    expect(screen.queryByTestId("group-run-rides")).toBeNull();
    expect(screen.queryByRole("alert")).toBeNull();
  },
);

test("an answer that says it may not ride shows nothing", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: { ...NONE, may_ride: false } }] });
  await shown(fetchFn);
  await settled();
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
});

test("an ended session is told to the page", async () => {
  const fetchFn = api({
    GET: [{ status: 401, body: apiError("session_expired", "Expired.") }],
  });
  const { onSessionEnded } = await shown(fetchFn);
  await settled();
  expect(onSessionEnded).toHaveBeenCalled();
});

test("«I can drive» asks the free seats, 1 to 8 from 3, and sends them once", async () => {
  const after: GroupRunRides = {
    ...NONE,
    drivers: [{ ...RIDES.drivers[1], seats: 1 }],
    mine: { ...RIDES.drivers[1], seats: 1 },
  };
  const fetchFn = api({
    GET: [{ status: 200, body: NONE }],
    PUT: [{ status: 200, body: after }],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-drive"));
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("3 seats");
  for (let i = 0; i < 4; i++) {
    await fireEvent.press(screen.getByTestId("ride-seats-less", HIDDEN));
  }
  // A first offer has at least 1 seat.
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("1 seat");
  await fireEvent.press(screen.getByTestId("ride-offer-send"));
  expect(await screen.findByText("1 driver · 1 seat")).toBeTruthy();
  const puts = calls(fetchFn, "PUT");
  expect(puts).toHaveLength(1);
  expect(puts[0][0]).toBe(`http://api/group-runs/${RUN.id}/ride`);
  expect(JSON.parse(puts[0][1].body as string)).toEqual({ kind: "drive", seats: 1 });
  expect(screen.queryByTestId("ride-offer")).toBeNull();
});

test("the seats go up to 8 at most", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: NONE }] });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-drive"));
  for (let i = 0; i < 9; i++) {
    await fireEvent.press(screen.getByTestId("ride-seats-more", HIDDEN));
  }
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("8 seats");
});

test("a double tap on «I need a ride» sends one request", async () => {
  let answer: (response: Response) => void = () => {};
  const fetchFn = jest.fn((_url: string, init?: RequestInit) =>
    (init?.method ?? "GET") === "GET"
      ? Promise.resolve(Response.json(NONE, { status: 200 }))
      : new Promise<Response>((resolve) => {
          answer = resolve;
        }),
  );
  const asking = { ...RIDES.looking[0], mine: true };
  await shown(fetchFn as unknown as jest.Mock);
  const need = await screen.findByTestId("ride-need");
  await fireEvent.press(need);
  await fireEvent.press(need);
  expect(calls(fetchFn as unknown as jest.Mock, "PUT")).toHaveLength(1);
  answer(Response.json({ ...NONE, looking: [asking], mine: asking }, { status: 200 }));
  expect(await screen.findByText("1 looking for a ride")).toBeTruthy();
});

test("a ride refused keeps what was there and says why", async () => {
  const fetchFn = api({
    GET: [
      { status: 200, body: NONE },
      { status: 200, body: NONE },
    ],
    PUT: [{ status: 422, body: apiError("invalid_request", "Say «I'm going» first.") }],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-need"));
  expect(await screen.findByText("Say «I'm going» first.")).toBeTruthy();
  expect(screen.getByText("No rides yet.")).toBeTruthy();
  expect(screen.getByTestId("ride-need")).toBeTruthy();
});

test("no network keeps what was there and says so", async () => {
  const fetchFn = api({
    GET: [{ status: 200, body: NONE }],
    PUT: [new Error("offline")],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-need"));
  expect(await screen.findByTestId("rides-problem")).toBeTruthy();
  expect(screen.getByText("No rides yet.")).toBeTruthy();
  expect(calls(fetchFn, "GET")).toHaveLength(1);
});

test("out of the group meanwhile: the 403 takes the rides off the screen", async () => {
  const fetchFn = api({
    GET: [
      { status: 200, body: RIDES },
      {
        status: 403,
        body: apiError("http_error", "Rides are only for the group's members."),
      },
    ],
    DELETE: [
      {
        status: 403,
        body: apiError("http_error", "Rides are only for the group's members."),
      },
    ],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-remove"));
  await settled();
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
  expect(screen.queryByText("anna")).toBeNull();
});

test("«Remove» takes one's own ride away and reads the rides again", async () => {
  const after: GroupRunRides = { ...RIDES, drivers: [RIDES.drivers[0]], mine: null };
  const fetchFn = api({
    GET: [
      { status: 200, body: RIDES },
      { status: 200, body: after },
    ],
    DELETE: [{ status: 204 }],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-remove"));
  expect(
    await screen.findByText("1 driver · 3 seats · 1 looking for a ride"),
  ).toBeTruthy();
  expect(calls(fetchFn, "DELETE")).toHaveLength(1);
  expect(screen.queryByTestId(`ride-${LUCA}`)).toBeNull();
  expect(screen.getByTestId("ride-drive")).toBeTruthy();
});

test("«Change seats» goes down to «Full» and saves", async () => {
  const mine = { ...RIDES.drivers[1], seats: 2 };
  const before: GroupRunRides = { ...RIDES, drivers: [RIDES.drivers[0], mine], mine };
  const fetchFn = api({
    GET: [{ status: 200, body: before }],
    PUT: [{ status: 200, body: RIDES }],
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-change-seats"));
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("2 seats");
  for (let i = 0; i < 3; i++) {
    await fireEvent.press(screen.getByTestId("ride-seats-less", HIDDEN));
  }
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("Full");
  expect(screen.getByText("Save")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("ride-offer-send"));
  await settled();
  expect(JSON.parse(calls(fetchFn, "PUT")[0][1].body as string)).toEqual({
    kind: "drive",
    seats: 0,
  });
});

test("«Cancel» leaves the seats as they were and sends nothing", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-change-seats"));
  await fireEvent.press(screen.getByTestId("ride-seats-more", HIDDEN));
  await fireEvent.press(screen.getByTestId("ride-offer-cancel"));
  expect(screen.queryByTestId("ride-offer")).toBeNull();
  expect(calls(fetchFn, "PUT")).toHaveLength(0);
});

test("the stepper is one adjustable element for a screen reader", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: NONE }] });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("ride-drive"));
  const stepper = screen.getByTestId("ride-seats");
  expect(stepper.props.accessibilityRole).toBe("adjustable");
  expect(stepper.props.accessibilityLabel).toBe("Free seats");
  expect(stepper.props.accessibilityValue).toMatchObject({ text: "3 seats" });
  await fireEvent(stepper, "accessibilityAction", {
    nativeEvent: { actionName: "increment" },
  });
  expect(screen.getByTestId("ride-seats").props.accessibilityValue).toMatchObject({
    text: "4 seats",
  });
  await fireEvent(screen.getByTestId("ride-seats"), "accessibilityAction", {
    nativeEvent: { actionName: "decrement" },
  });
  expect(screen.getByTestId("ride-seats-value").props.children).toBe("3 seats");
});

test("«Open group chat» opens the outing's group chat; a face the profile", async () => {
  const fetchFn = api({ GET: [{ status: 200, body: RIDES }] });
  const { onOpenChat, onOpenProfile } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("rides-open-chat"));
  expect(onOpenChat).toHaveBeenCalledWith(RUN.group_id);
  await fireEvent.press(screen.getByLabelText("anna's profile"));
  expect(onOpenProfile).toHaveBeenCalledWith(RIDES.drivers[0].person);
});

test("«Not going» hides the section; going again reads the rides anew", async () => {
  const fetchFn = api({
    GET: [
      { status: 200, body: RIDES },
      { status: 200, body: NONE },
    ],
  });
  const { view, onOpenChat, onOpenProfile, onSessionEnded } = await shown(fetchFn);
  expect(await screen.findByText("anna")).toBeTruthy();
  const props = {
    run: RUN,
    apiUrl: "http://api",
    token: "the-token",
    onSessionEnded,
    onOpenProfile,
    onOpenChat,
    on: true,
    fetchFn: fetchFn as unknown as typeof fetch,
    apiKey: null,
  };
  await view.rerender(<RidesSection {...props} goes={false} />);
  expect(screen.queryByTestId("group-run-rides")).toBeNull();
  await view.rerender(<RidesSection {...props} goes />);
  expect(await screen.findByText("No rides yet.")).toBeTruthy();
  expect(calls(fetchFn, "GET")).toHaveLength(2);
});
