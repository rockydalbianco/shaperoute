/**
 * The page of a group (TASK-495 part B): the top for everybody, the button
 * of who looks («Join», «Requested», «Accept invite», «Mute», «Leave
 * group»), the admin's «Edit», «Requests» and «Invite», then the sections;
 * the members and the activity only for the members; 404 as not there.
 */
import feed from "@shaperoute/shared-types/fixtures/feed.json";
import detail from "@shaperoute/shared-types/fixtures/group.json";
import members from "@shaperoute/shared-types/fixtures/group-members.json";
import outings from "@shaperoute/shared-types/fixtures/group-outings.json";
import shape from "@shaperoute/shared-types/fixtures/group-shape.json";
import shapes from "@shaperoute/shared-types/fixtures/group-shapes.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { GroupDetail, Session } from "@shaperoute/shared-types";
import { act, fireEvent, render, screen, within } from "@testing-library/react-native";
import { Alert } from "react-native";
import { SafeAreaProvider } from "react-native-safe-area-context";

import type { AccountState } from "../account/useAccount";
import { DrawingsContext, type DrawingsDoor } from "../social/drawingsDoor";
import { FollowsContext } from "../social/followsDoor";
import { askedGroup, closeGroupPage } from "./groupDoor";
import { GroupPage } from "./GroupPage";

// The group shapes (TASK-602 part B) are off until their switch-on part; the
// tests that try them turn the switch on.
let mockShapesOn = false;
jest.mock("../groupShapes/groupShapesOn", () => ({
  get GROUP_SHAPES_ON() {
    return mockShapesOn;
  },
}));

// A card of «Feed» is tried in its own tests: here, its title.
jest.mock("../feed/FeedPost", () => {
  const { Text } = jest.requireActual("react-native");
  return {
    FeedPost: ({ post, onOpen }: { post: { id: string }; onOpen: () => void }) => (
      <Text testID={`post-${post.id}`} onPress={onOpen}>
        {post.id}
      </Text>
    ),
  };
});

const ADMIN = detail as unknown as GroupDetail;
const ID = ADMIN.id;
const OUTSIDE: GroupDetail = { ...ADMIN, me: "none" };

type Answer = { status: number; body?: unknown };
type Call = { path: string; method: string };

/** A fake API: the group as `groups` say, one after the other; the other
 * addresses as `others` say, or 204. */
function api(groups: (GroupDetail | Answer)[], others: Record<string, Answer> = {}) {
  const calls: Call[] = [];
  let next = 0;
  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const method = init?.method ?? "GET";
    const path = url.replace("http://api", "");
    calls.push({ path, method });
    const key = `${method} ${path}`;
    let answer: Answer;
    if (key === `GET /groups/${ID}`) {
      const one = groups[Math.min(next, groups.length - 1)]!;
      next += 1;
      answer = "status" in one ? one : { status: 200, body: one };
    } else {
      answer = others[key] ?? (method === "GET" ? { status: 404 } : { status: 204 });
    }
    return answer.status === 204
      ? new Response(null, { status: 204 })
      : Response.json(answer.body ?? {}, { status: answer.status });
  });
  return { fetchFn: fetchFn as unknown as typeof fetch, calls };
}

const INSIDE: Record<string, Answer> = {
  [`GET /groups/${ID}/members?limit=5`]: { status: 200, body: members },
  [`GET /groups/${ID}/activity?limit=3`]: { status: 200, body: feed },
  [`GET /groups/${ID}/requests?limit=1`]: {
    status: 200,
    body: { people: [members.members[2]], next: null, total: 2 },
  },
};

async function shown(
  fetchFn: typeof fetch,
  {
    onBack = jest.fn(),
    open = jest.fn(),
    shapeId,
  }: { onBack?: jest.Mock; open?: jest.Mock; shapeId?: string } = {},
) {
  const state: AccountState = { status: "signedIn", session: session as Session };
  await render(
    <SafeAreaProvider
      initialMetrics={{
        frame: { x: 0, y: 0, width: 390, height: 844 },
        insets: { top: 0, left: 0, right: 0, bottom: 0 },
      }}
    >
      <FollowsContext.Provider
        value={{
          apiUrl: "http://api",
          account: { state, sessionEnded: () => {} },
          openProfile: () => {},
        }}
      >
        <DrawingsContext.Provider value={{ open } as unknown as DrawingsDoor}>
          <GroupPage
            groupId={ID}
            shapeId={shapeId}
            onBack={onBack}
            fetchFn={fetchFn}
            apiKey={null}
          />
        </DrawingsContext.Provider>
      </FollowsContext.Provider>
    </SafeAreaProvider>,
  );
  return { onBack, open };
}

test("the admin sees the group, its members with roles, the activity and its buttons", async () => {
  const { fetchFn } = api([ADMIN], INSIDE);
  const { onBack, open } = await shown(fetchFn);
  expect(await screen.findByText(ADMIN.name)).toBeTruthy();
  expect(screen.getByText(ADMIN.description!)).toBeTruthy();
  expect(screen.getByText(/Trento · 3 members/)).toBeTruthy();
  // At the top only «Chat» and «Invite»; the rest in the «⋯» (U6).
  expect(screen.getByTestId("group-open-chat")).toBeTruthy();
  expect(screen.getByTestId("group-open-invite")).toBeTruthy();
  expect(screen.queryByTestId("group-edit")).toBeNull();
  // The requests waiting show on the «⋯».
  expect(await screen.findByTestId("group-menu-count")).toHaveTextContent("2");
  await fireEvent.press(screen.getByTestId("group-menu"));
  expect(screen.getByTestId("group-edit")).toBeTruthy();
  expect(screen.getByText("Requests (2)")).toBeTruthy();
  expect(screen.getByTestId("group-mute")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("group-menu-cancel"));
  expect(screen.getByText("Next outings")).toBeTruthy();
  expect(screen.getByText("Past outings")).toBeTruthy();
  expect(screen.getAllByText("No outings yet.")).toHaveLength(2);
  expect(screen.getByText("ada")).toBeTruthy();
  expect(screen.getByText("Admin")).toBeTruthy();
  expect(screen.getByText("Co-admin")).toBeTruthy();
  expect(screen.getByText("All members (3)")).toBeTruthy();
  // The admin does not report their own group.
  expect(screen.queryByTestId("group-report")).toBeNull();
  // «Leave group» and «Delete group» at the bottom.
  expect(screen.getByTestId("group-leave")).toBeTruthy();
  expect(screen.getByTestId("group-delete")).toBeTruthy();
  const [post] = feed.posts;
  await fireEvent.press(screen.getByTestId(`post-${post!.id}`));
  expect(onBack).toHaveBeenCalled();
  expect(open).toHaveBeenCalledWith({ id: post!.id });
});

test("who is not in a group one asks to join sees only the top, and «Join» asks", async () => {
  const { fetchFn, calls } = api([OUTSIDE, { ...OUTSIDE, me: "requested" }], {
    [`PUT /groups/${ID}/membership`]: { status: 200, body: { me: "requested" } },
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-join"));
  expect(screen.queryByText("Members")).toBeNull();
  expect(screen.queryByText("Recent activity")).toBeNull();
  expect(screen.queryByText("Next outings")).toBeNull();
  // «Report» is in the «⋯», alone for who is not in.
  await fireEvent.press(screen.getByTestId("group-menu"));
  expect(screen.getByTestId("group-report")).toBeTruthy();
  expect(screen.queryByTestId("group-mute")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-menu-cancel"));
  await fireEvent.press(await screen.findByTestId("group-requested"));
  expect(calls.map((c) => `${c.method} ${c.path}`)).toEqual([
    `GET /groups/${ID}`,
    `PUT /groups/${ID}/membership`,
    `GET /groups/${ID}`,
    `DELETE /groups/${ID}/membership`,
    `GET /groups/${ID}`,
  ]);
});

test("a public group shows its outings to who is not in it", async () => {
  const { fetchFn } = api([{ ...OUTSIDE, access: "public" }]);
  await shown(fetchFn);
  expect(await screen.findByText("Next outings")).toBeTruthy();
  expect(screen.queryByText("Members")).toBeNull();
});

test("the outings fill «Next outings» and «Past outings»; a member adds one (TASK-495 C2)", async () => {
  const { fetchFn } = api([{ ...ADMIN, me: "member" }], {
    ...INSIDE,
    [`GET /groups/${ID}/outings`]: { status: 200, body: outings },
  });
  const alert = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  await shown(fetchFn);
  const [next] = outings.upcoming;
  expect(await screen.findByTestId(`group-runs-card-${next!.id}`)).toBeTruthy();
  for (const run of [...outings.upcoming, ...outings.past]) {
    expect(screen.getByTestId(`group-runs-card-${run.id}`)).toBeTruthy();
  }
  await fireEvent.press(screen.getByTestId("group-new-outing"));
  const buttons = alert.mock.calls[0]![2]!;
  expect(buttons.map((button) => button.text)).toEqual([
    "With a route",
    "Without a route",
    "Not now",
  ]);
  // «Without a route»: the form of an outing of this group.
  await act(async () => buttons[1]!.onPress!());
  expect(screen.getByTestId("group-run-destination")).toBeTruthy();
  expect(screen.getByTestId("group-run-sport-hiking")).toBeTruthy();
  alert.mockRestore();
});

test("who is not a member sees the outings of a public group, without «New outing»", async () => {
  const { fetchFn } = api([{ ...OUTSIDE, access: "public" }], {
    [`GET /groups/${ID}/outings`]: { status: 200, body: outings },
  });
  await shown(fetchFn);
  expect(
    await screen.findByTestId(`group-runs-card-${outings.upcoming[0]!.id}`),
  ).toBeTruthy();
  expect(screen.queryByTestId("group-new-outing")).toBeNull();
});

test("an invite is accepted or declined; declined by invite only, the page goes", async () => {
  const invited: GroupDetail = { ...ADMIN, me: "invited", access: "invite" };
  const { fetchFn, calls } = api([invited]);
  const { onBack } = await shown(fetchFn);
  expect(await screen.findByTestId("group-accept")).toBeTruthy();
  await fireEvent.press(screen.getByTestId("group-decline"));
  expect(calls[1]).toEqual({ path: `/groups/${ID}/membership`, method: "DELETE" });
  expect(onBack).toHaveBeenCalled();
});

test("a member mutes the group, and leaves it after a question", async () => {
  const member: GroupDetail = { ...ADMIN, me: "member" };
  const { fetchFn, calls } = api([member], INSIDE);
  const alert = jest.spyOn(Alert, "alert");
  await shown(fetchFn);
  expect(await screen.findByText("Members")).toBeTruthy();
  expect(screen.queryByTestId("group-open-invite")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-menu"));
  expect(screen.queryByTestId("group-edit")).toBeNull();
  await fireEvent.press(screen.getByTestId("group-mute"));
  expect(calls.some((c) => c.method === "PUT" && c.path === `/groups/${ID}/mute`)).toBe(
    true,
  );
  // Only that changes: the page reads nothing again (O13).
  await fireEvent.press(screen.getByTestId("group-menu"));
  expect(await screen.findByText("Unmute")).toBeTruthy();
  expect(calls.filter((c) => c.path === `/groups/${ID}`)).toHaveLength(1);
  await fireEvent.press(screen.getByTestId("group-menu-cancel"));
  await fireEvent.press(screen.getByTestId("group-leave"));
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(
    calls.some((c) => c.method === "DELETE" && c.path === `/groups/${ID}/membership`),
  ).toBe(true);
  alert.mockRestore();
});

test("the admin of others names a new admin first: «Choose admin» opens the members", async () => {
  const { fetchFn, calls } = api([ADMIN], {
    ...INSIDE,
    [`GET /groups/${ID}/members?limit=20`]: { status: 200, body: members },
  });
  const alert = jest.spyOn(Alert, "alert");
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-leave"));
  expect(alert.mock.calls[0][1]).toBe(
    "Before you leave, make another member the admin.",
  );
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(await screen.findByTestId("group-members")).toBeTruthy();
  expect(calls.some((c) => c.method === "DELETE")).toBe(false);
  alert.mockRestore();
});

test("the admin alone is told leaving deletes the group; then the page goes", async () => {
  const alone: GroupDetail = { ...ADMIN, members: 1 };
  const { fetchFn, calls } = api([alone], INSIDE);
  const alert = jest.spyOn(Alert, "alert");
  const { onBack } = await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-leave"));
  expect(alert.mock.calls[0][1]).toBe(
    `You're the only member: leaving deletes ${ADMIN.name}. This can't be undone.`,
  );
  expect(alert.mock.calls[0][2]![1]!.text).toBe("Leave and delete");
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(
    calls.some((c) => c.method === "DELETE" && c.path === `/groups/${ID}/membership`),
  ).toBe(true);
  expect(onBack).toHaveBeenCalled();
  alert.mockRestore();
});

test("«See all activity» opens the whole activity, page after page (O13)", async () => {
  const { fetchFn, calls } = api([ADMIN], {
    ...INSIDE,
    [`GET /groups/${ID}/activity`]: { status: 200, body: { ...feed, next: null } },
  });
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-all-activity"));
  expect(await screen.findByTestId("group-activity")).toBeTruthy();
  expect(calls.map((c) => c.path)).toContain(`/groups/${ID}/activity`);
});

test("a group nobody may see is not available", async () => {
  const { fetchFn } = api([
    {
      status: 404,
      body: {
        error: {
          code: "http_error",
          message: "No group with this id.",
          suggested_distance_m: null,
          reason: null,
        },
      },
    },
  ]);
  await shown(fetchFn);
  expect(await screen.findByText("This group isn't available.")).toBeTruthy();
});

test("the admin deletes the group after a question, and the page goes", async () => {
  const { fetchFn, calls } = api([ADMIN], INSIDE);
  const alert = jest.spyOn(Alert, "alert");
  const onBack = jest.fn();
  await shown(fetchFn, { onBack });
  await fireEvent.press(await screen.findByTestId("group-delete"));
  expect(alert.mock.calls[0][1]).toBe(
    `Delete ${ADMIN.name}? Its members, requests and invites go with it. This can't be undone.`,
  );
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(calls.some((c) => c.method === "DELETE" && c.path === `/groups/${ID}`)).toBe(
    true,
  );
  expect(onBack).toHaveBeenCalled();
  alert.mockRestore();
});

test("only the admin sees «Delete group»", async () => {
  const coadmin: GroupDetail = { ...ADMIN, me: "coadmin" };
  const { fetchFn } = api([coadmin], INSIDE);
  await shown(fetchFn);
  expect(await screen.findByTestId("group-open-invite")).toBeTruthy();
  expect(screen.queryByTestId("group-delete")).toBeNull();
});

test("an API without «Delete group» keeps the group and says so", async () => {
  const { fetchFn } = api([ADMIN], {
    ...INSIDE,
    [`DELETE /groups/${ID}`]: {
      status: 405,
      body: {
        error: {
          code: "http_error",
          message: "Method Not Allowed",
          suggested_distance_m: null,
          reason: null,
        },
      },
    },
  });
  const alert = jest.spyOn(Alert, "alert");
  const onBack = jest.fn();
  await shown(fetchFn, { onBack });
  await fireEvent.press(await screen.findByTestId("group-delete"));
  await act(async () => {
    await alert.mock.calls[0][2]![1]!.onPress!();
  });
  expect(await screen.findByText("Something went wrong.")).toBeTruthy();
  expect(onBack).not.toHaveBeenCalled();
  alert.mockRestore();
});

test("a member's «Chat» asks for the group's chat, and «Mute» says it silences it (TASK-495 E)", async () => {
  const { fetchFn } = api([ADMIN], INSIDE);
  await shown(fetchFn);
  await fireEvent.press(await screen.findByTestId("group-open-chat"));
  expect(askedGroup()).toEqual({ id: ID, chat: "alone" });
  closeGroupPage();
  await fireEvent.press(screen.getByTestId("group-menu"));
  expect(screen.getByTestId("group-mute")).toHaveProp(
    "accessibilityHint",
    "Mute stops the news of new outings and of the chat.",
  );
});

test("who is outside the group has no «Chat»", async () => {
  const { fetchFn } = api([OUTSIDE]);
  await shown(fetchFn);
  await screen.findByTestId("group-join");
  expect(screen.queryByTestId("group-open-chat")).toBeNull();
});

describe("the group shapes (TASK-602 part B)", () => {
  const SHAPES: Record<string, Answer> = {
    ...INSIDE,
    [`GET /groups/${ID}/shapes`]: { status: 200, body: shapes },
    [`GET /group-shapes/${shape.id}`]: { status: 200, body: shape },
  };

  afterEach(() => {
    mockShapesOn = false;
  });

  test("off, the page asks nothing of them and shows nothing", async () => {
    const { fetchFn, calls } = api([ADMIN], SHAPES);
    await shown(fetchFn);
    await screen.findByText(ADMIN.name);
    expect(screen.queryByText("Group shape")).toBeNull();
    expect(calls.some((c) => c.path.includes("shapes"))).toBe(false);
  });

  test("on, a member sees the group's shape, and its card opens it over the page", async () => {
    mockShapesOn = true;
    const { fetchFn } = api([ADMIN], SHAPES);
    await shown(fetchFn);
    expect(await screen.findByText("Group shape")).toBeTruthy();
    await fireEvent.press(
      await screen.findByTestId(`group-shape-card-${shapes.shapes[0].id}`),
    );
    expect(await screen.findByTestId("group-shape-page")).toBeTruthy();
    expect(await screen.findByText("Done by bob")).toBeTruthy();
  });

  test("on, who is not a member sees no shape", async () => {
    mockShapesOn = true;
    const { fetchFn, calls } = api([OUTSIDE], SHAPES);
    await shown(fetchFn);
    await screen.findByTestId("group-join");
    expect(screen.queryByText("Group shape")).toBeNull();
    expect(calls.some((c) => c.path.includes("shapes"))).toBe(false);
  });

  test("back from the map, the page opens with the shape over it", async () => {
    mockShapesOn = true;
    const { fetchFn } = api([ADMIN], SHAPES);
    await shown(fetchFn, { shapeId: shape.id });
    const page = await screen.findByTestId("group-shape-page");
    expect(await within(page).findByText(shape.title)).toBeTruthy();
  });
});
