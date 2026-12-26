/**
 * The round of a waiting list (TASK-572, ADR-0449): one item the API will
 * not take now does not keep those after it waiting; no network, the
 * session ended or the API failing twice in a row stop it.
 */
import type { AccountOutcome } from "./accounts";
import { sendWaitingRound } from "./sendWaitingRound";

const OK: AccountOutcome<unknown> = { kind: "ok", value: null };
const SERVER: AccountOutcome<unknown> = { kind: "bad_answer", status: 500 };
const ODD: AccountOutcome<unknown> = { kind: "bad_answer", status: 200 };
const OFFLINE: AccountOutcome<unknown> = { kind: "unreachable", url: "http://api" };

function apiError(code: string): AccountOutcome<unknown> {
  return {
    kind: "api_error",
    code,
    message: code,
    retryAfterS: null,
  } as AccountOutcome<unknown>;
}

/** Sends each item with the answer given for it; records what happened. */
async function round(answers: Record<string, AccountOutcome<unknown>>) {
  const asked: string[] = [];
  const sent: string[] = [];
  const refused: string[] = [];
  const result = await sendWaitingRound(
    Object.keys(answers),
    async (item) => {
      asked.push(item);
      return answers[item];
    },
    {
      sent: (item) => sent.push(item),
      refused: (item, why) => refused.push(`${item} ${why.code}`),
    },
  );
  return { asked, sent, refused, result };
}

test("every item goes when the API takes them all", async () => {
  const { asked, sent, result } = await round({ a: OK, b: OK, c: OK });
  expect(asked).toEqual(["a", "b", "c"]);
  expect(sent).toEqual(["a", "b", "c"]);
  expect(result).toEqual({ sent: 3, end: "done" });
});

test("a 500 on one item does not keep those after it waiting", async () => {
  const { asked, sent, result } = await round({ a: SERVER, b: OK, c: OK });
  expect(asked).toEqual(["a", "b", "c"]);
  expect(sent).toEqual(["b", "c"]);
  expect(result).toEqual({ sent: 2, end: "done" });
});

test("an answer the app does not know waits too, and the round goes on", async () => {
  const { asked, sent } = await round({ a: ODD, b: apiError("new_code"), c: OK });
  expect(asked).toEqual(["a", "b", "c"]);
  expect(sent).toEqual(["c"]);
});

test("two server failures in a row stop the round", async () => {
  const { asked, sent, result } = await round({ a: SERVER, b: SERVER, c: OK });
  expect(asked).toEqual(["a", "b"]);
  expect(sent).toEqual([]);
  expect(result).toEqual({ sent: 0, end: "server_trouble" });
});

test("a sent item starts the count of failures again", async () => {
  const { asked, sent, result } = await round({
    a: SERVER,
    b: OK,
    c: SERVER,
    d: OK,
  });
  expect(asked).toEqual(["a", "b", "c", "d"]);
  expect(sent).toEqual(["b", "d"]);
  expect(result.end).toBe("done");
});

test("with no network the round stops at the first item", async () => {
  const { asked, result } = await round({ a: OFFLINE, b: OK });
  expect(asked).toEqual(["a"]);
  expect(result).toEqual({ sent: 0, end: "rest" });
});

test("an API asking to slow down stops the round", async () => {
  const { asked, result } = await round({
    a: OK,
    b: apiError("too_many_requests"),
    c: OK,
  });
  expect(asked).toEqual(["a", "b"]);
  expect(result).toEqual({ sent: 1, end: "rest" });
});

test("an ended session stops the round", async () => {
  const { asked, result } = await round({ a: apiError("session_expired"), b: OK });
  expect(asked).toEqual(["a"]);
  expect(result.end).toBe("session_ended");
});

test("a refusal for good marks the item and goes on", async () => {
  const { asked, sent, refused, result } = await round({
    a: apiError("invalid_request"),
    b: apiError("http_error"),
    c: OK,
  });
  expect(asked).toEqual(["a", "b", "c"]);
  expect(refused).toEqual(["a invalid_request", "b http_error"]);
  expect(sent).toEqual(["c"]);
  expect(result).toEqual({ sent: 1, end: "done" });
});

test("an API without the route refuses nothing: the item waits (TASK-705)", async () => {
  const said = (message: string) =>
    ({ ...apiError("http_error"), message }) as AccountOutcome<unknown>;
  const { asked, sent, refused, result } = await round({
    a: said("Not Found"),
    b: said("Method Not Allowed"),
    c: said("This key is of a run, not of a swim in a pool."),
    d: OK,
  });
  expect(asked).toEqual(["a", "b", "c", "d"]);
  expect(refused).toEqual(["c http_error"]);
  expect(sent).toEqual(["d"]);
  expect(result).toEqual({ sent: 1, end: "done" });
});
