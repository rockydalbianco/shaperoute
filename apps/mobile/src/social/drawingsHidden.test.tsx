import myDrawing from "@shaperoute/shared-types/fixtures/my-drawing.json";
import session from "@shaperoute/shared-types/fixtures/session.json";
import type { Session, Visibility } from "@shaperoute/shared-types";
import { act, renderHook } from "@testing-library/react-native";

import { apiError } from "../account/testing";
import type { Account } from "../account/useAccount";
import { type DrawingChoice, NOT_CHOSEN } from "../api/drawings";
import { loadDrawingOutbox, sendWaitingDrawings } from "./drawingOutbox";
import { keepPhoto, photosOnPhone, removePhoto } from "./drawingPhotos";
import { useDrawingsOf } from "./drawingsDoor";

/**
 * No run seen by more people than its owner chose last (TASK-705): the form
 * and the rounds, as they are, against an API that answers late, fails or
 * loses its answer, with choices and photos changed while others go. The
 * turns are drawn from a fixed seed: a failure says which, and comes back.
 */

// The phone's documents folder, in memory.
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

const { files } = jest.requireMock<{ files: Map<string, string> }>("expo-file-system");
const URL = "http://api";
const signedIn = session as Session;
const OWNER = signedIn.user.id;
const account = {
  state: { status: "signedIn", session: signedIn },
  sessionEnded: () => {},
} as unknown as Account;
const doors = { onOpened: () => {}, onBack: () => {} };
const KEYS = ["a", "b"];
const SEEN_BY: Visibility[] = ["only_me", "followers", "everyone"];
const GAMES = 100;

/** Numbers from 0 to 1, the same for the same seed (mulberry32). */
function drawn(seed: number): () => number {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** An API that keeps who sees each run; what it is asked counts at once. */
function api() {
  const seen = new Map<string, Visibility>(KEYS.map((key) => [key, "everyone"]));
  const photos = new Map<string, Map<string, string>>(
    KEYS.map((key) => [key, new Map<string, string>()]),
  );
  function take(method: string, path: string, body: string): Response {
    const [key, , part, n] = path.split("/");
    if (part === undefined) {
      const { visibility } = JSON.parse(body) as { visibility: Visibility };
      seen.set(key, visibility);
      if (visibility === "only_me") {
        photos.get(key)?.clear();
      }
      return Response.json({
        ...myDrawing,
        key,
        visibility,
        public: visibility === "everyone",
        photos: [],
        order: null,
      });
    }
    if (method === "DELETE") {
      photos.get(key)?.delete(n);
      return new Response(null, { status: 204 });
    }
    if (seen.get(key) === "only_me") {
      return Response.json(apiError("http_error", "Only you see it."), { status: 409 });
    }
    if (part === "photos") {
      photos.get(key)?.set(n, (JSON.parse(body) as { image: string }).image);
    }
    return Response.json({ ...myDrawing, key });
  }
  return { seen, photos, take };
}

/** One game; what each run ended as, and what its owner chose last. */
async function game(seed: number) {
  files.clear();
  const next = drawn(seed);
  const pick = <T,>(list: readonly T[]): T => list[Math.floor(next() * list.length)];
  const { seen, photos, take } = api();
  const chosen = new Map<string, Visibility>(seen);
  const shown: DrawingChoice = { ...NOT_CHOSEN, visibility: "everyone" };
  const last = new Map<string, DrawingChoice>();
  const calls: string[] = [];
  const going: Promise<unknown>[] = [];
  let trouble = true;
  let rounds = 0;
  let title = 0;

  const fetchFn = jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.slice(`${URL}/me/activities/`.length);
    const roll = trouble ? next() : 1;
    const answer =
      roll < 0.15 ? null : take(init?.method ?? "GET", path, String(init?.body));
    calls.push(`${init?.method} ${path} ${roll < 0.15 ? "lost" : ""}`);
    if (trouble && next() < 0.5) {
      move();
    }
    for (let i = trouble ? Math.floor(next() * 12) : 0; i > 0; i -= 1) {
      await Promise.resolve();
    }
    // Not asked, or asked and the answer lost on the way.
    if (answer === null || roll < 0.3) {
      throw new TypeError("Network request failed");
    }
    return roll < 0.45
      ? Response.json(apiError("accounts_unavailable"), { status: 503 })
      : answer;
  }) as unknown as typeof fetch;
  const options = { fetchFn, key: null };
  const { result, unmount } = await renderHook(() =>
    useDrawingsOf(URL, account, doors, options),
  );
  const round = async () => {
    // The runs' round and the gym's, beside each other.
    if (rounds < 2) {
      rounds += 1;
      await sendWaitingDrawings(URL, signedIn.token, OWNER, options);
      rounds -= 1;
    }
  };

  function move(): void {
    const key = pick(KEYS);
    const what = next();
    if (what < 0.5) {
      const visibility = pick(SEEN_BY);
      title += 1;
      const choice: DrawingChoice = { ...NOT_CHOSEN, title: `${title}`, visibility };
      chosen.set(key, visibility);
      last.set(key, choice);
      calls.push(`  chosen ${key} ${visibility}`);
      going.push(result.current.choose(key, choice));
    } else if (what < 0.75) {
      going.push(round());
    } else {
      title += 1;
      if (what < 0.9) {
        keepPhoto(OWNER, key, pick([1, 2, 3]), `${title}`);
      } else {
        removePhoto(OWNER, key, pick([1, 2, 3]));
      }
      calls.push(`  photos of ${key} changed`);
      // As the form does, while others see the run (PublicRow.tsx).
      if (chosen.get(key) !== "only_me") {
        going.push(result.current.choose(key, last.get(key) ?? shown));
      }
    }
  }

  await act(async () => {
    for (let i = 0; i < 8; i += 1) {
      move();
      await Promise.resolve();
    }
    while (going.length > 0) {
      await going.shift();
    }
    // The network is back for good.
    trouble = false;
    await round();
    await round();
  });
  await unmount();
  return { seen, photos, chosen, calls, left: loadDrawingOutbox() };
}

test("no run ends seen by more than its owner chose last", async () => {
  for (let seed = 1; seed <= GAMES; seed += 1) {
    const { seen, photos, chosen, calls, left } = await game(seed);
    for (const key of KEYS) {
      const [is, was] = [seen.get(key), chosen.get(key)];
      if (is !== was) {
        throw new Error(
          [`seed ${seed}: ${key} is ${is}, chosen ${was}`, ...calls].join("\n"),
        );
      }
      // Of one others see, the photos are those of the phone.
      const there = [...(photos.get(key) ?? [])].sort().join(" ");
      const here = photosOnPhone(OWNER, key).map(({ n, base64 }) => `${n},${base64}`);
      if (is !== "only_me" && there !== here.join(" ")) {
        throw new Error(
          [`seed ${seed}: ${key} has ${there}, here ${here.join(" ")}`, ...calls].join(
            "\n",
          ),
        );
      }
    }
    expect(left).toEqual([]);
  }
}, 20_000);
