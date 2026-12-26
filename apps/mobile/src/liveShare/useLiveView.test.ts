/**
 * A live share followed in the app (TASK-468 part B1): the rounds of GET
 * /live-shares/{id}, the pages of a long track, the end; the line under the
 * numbers.
 */
import { answers } from "../account/testing";
import { distanceLabel } from "../units/format";
import { viewLine } from "./LiveViewScreen";
import { EMPTY_VIEW, isOver, nextView } from "./useLiveView";

const API = "http://api";

function view(body: Record<string, unknown>) {
  return {
    status: 200,
    body: {
      status: "live",
      activity: "running",
      started_at: "2026-11-12T08:00:00Z",
      updated_at: "2026-11-12T08:10:00Z",
      finished_at: null,
      expires_at: "2026-11-13T08:00:00Z",
      stats: { distance_m: 3200, duration_s: 600 },
      points: [],
      last_seq: 0,
      more: false,
      ...body,
    },
  };
}

function api(fetchFn: ReturnType<typeof answers>) {
  return {
    baseUrl: API,
    token: "t",
    fetchFn: fetchFn as unknown as typeof fetch,
    key: null,
  };
}

test("the points come after the last ones, the pages at once", async () => {
  const fetchFn = answers(
    view({
      points: [
        [46.0, 11.0, 1],
        [46.1, 11.1, 2],
      ],
      last_seq: 2,
      more: true,
    }),
    view({ points: [[46.2, 11.2, 3]], last_seq: 3 }),
  );
  const { view: seen, after } = await nextView(api(fetchFn), "s1", EMPTY_VIEW, 0);
  expect(seen.points).toEqual([
    [46.0, 11.0],
    [46.1, 11.1],
    [46.2, 11.2],
  ]);
  expect(after).toBe(3);
  expect(fetchFn.mock.calls.map(([url]) => url)).toEqual([
    `${API}/live-shares/s1?after=0`,
    `${API}/live-shares/s1?after=2`,
  ]);
  const again = answers(view({ points: [], last_seq: 3 }));
  await nextView(api(again), "s1", seen, after);
  expect(again.mock.calls[0][0]).toBe(`${API}/live-shares/s1?after=3`);
});

test("one who may not see it, or gone: «Live ended»; no network: as it was", async () => {
  const gone = await nextView(
    api(answers({ status: 404, body: {} })),
    "s1",
    EMPTY_VIEW,
    0,
  );
  expect(gone.view.status).toBe("gone");
  expect(isOver(gone.view.status)).toBe(true);
  expect(viewLine(gone.view, 0)).toBe("Live ended");
  const before = { ...EMPTY_VIEW, status: "live" as const };
  const offline = await nextView(api(answers(new Error("offline"))), "s1", before, 4);
  expect(offline).toEqual({ view: before, after: 4 });
});

test("the line: updated, quiet, finished", () => {
  const at = Date.parse("2026-11-12T08:10:00Z");
  const live = {
    ...EMPTY_VIEW,
    status: "live" as const,
    updatedAt: "2026-11-12T08:10:00Z",
  };
  expect(viewLine(live, at + 10_000)).toBe("Updated 10 s ago");
  expect(viewLine(live, at + 120_000)).toMatch(/^No update since /);
  const finished = {
    ...live,
    status: "finished" as const,
    stats: { distance_m: 42195, duration_s: 12490 },
  };
  expect(viewLine(finished, at)).toBe(`Finished · ${distanceLabel(42195)} · 3:28:10`);
  expect(viewLine(EMPTY_VIEW, at)).toBeNull();
});

// TASK-667 part B: the live video its owner added, as the last answer says.
test("the video of the share comes with the view, and goes when it is taken off", async () => {
  const video = { platform: "youtube", id: "dQw4w9WgXcQ", mine: false };
  const first = await nextView(api(answers(view({ video }))), "s1", EMPTY_VIEW, 0);
  expect(first.view.video).toEqual({ platform: "youtube", videoId: "dQw4w9WgXcQ" });
  expect(first.view.videoMine).toBe(false);
  // Taken off, or hidden after a report: the next answer has none.
  const next = await nextView(api(answers(view({ video: null }))), "s1", first.view, 0);
  expect(next.view.video).toBeNull();
  // A server of before does not send the field.
  const old = await nextView(api(answers(view({}))), "s1", first.view, 0);
  expect(old.view.video).toBeNull();
});

test("who shares sees its own video as its own", async () => {
  const video = { platform: "twitch", id: "muw_live", mine: true };
  const mine = await nextView(api(answers(view({ video }))), "s1", EMPTY_VIEW, 0);
  expect(mine.view.video).toEqual({ platform: "twitch", channel: "muw_live" });
  expect(mine.view.videoMine).toBe(true);
});

test("a video that is not one of YouTube or Twitch never reaches the page", async () => {
  for (const video of [
    { platform: "youtube", id: 'x"><script>' },
    { platform: "vimeo", id: "dQw4w9WgXcQ" },
    "https://evil.example",
  ]) {
    const got = await nextView(api(answers(view({ video }))), "s1", EMPTY_VIEW, 0);
    expect(got.view.video).toBeNull();
    expect(got.view.status).toBe("live");
  }
});

test("a live that is gone has no video left", async () => {
  const before = {
    ...EMPTY_VIEW,
    status: "live" as const,
    video: { platform: "youtube" as const, videoId: "dQw4w9WgXcQ" },
  };
  const gone = await nextView(api(answers({ status: 404 })), "s1", before, 0);
  expect(gone.view.video).toBeNull();
});

test.each(["finished", "stopped", "expired"])(
  "a live that is %s shows no video",
  async (status) => {
    const video = { platform: "youtube", id: "dQw4w9WgXcQ", mine: false };
    const before = {
      ...EMPTY_VIEW,
      status: "live" as const,
      video: { platform: "youtube" as const, videoId: "dQw4w9WgXcQ" },
    };
    // Even from an answer that still carried one.
    const over = await nextView(api(answers(view({ status, video }))), "s1", before, 0);
    expect(over.view.status).toBe(status);
    expect(over.view.video).toBeNull();
    expect(over.view.videoMine).toBe(false);
  },
);

test("paused is still going on: the video stays", async () => {
  const video = { platform: "youtube", id: "dQw4w9WgXcQ", mine: true };
  const paused = await nextView(
    api(answers(view({ status: "paused", video }))),
    "s1",
    EMPTY_VIEW,
    0,
  );
  expect(paused.view.video).toEqual({ platform: "youtube", videoId: "dQw4w9WgXcQ" });
  expect(paused.view.videoMine).toBe(true);
});
