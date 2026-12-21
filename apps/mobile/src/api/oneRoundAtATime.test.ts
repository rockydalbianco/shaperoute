/**
 * One round at a time, none skipped (TASK-569): calls made during a round
 * make it go once more, with the last arguments; nothing loops by itself.
 */
import { oneRoundAtATime } from "./oneRoundAtATime";

/** A round held until the test lets it go, one gate per round. */
function gated() {
  const gates: (() => void)[] = [];
  const seen: string[] = [];
  const round = jest.fn(
    (name: string) =>
      new Promise<void>((resolve) => {
        seen.push(name);
        gates.push(resolve);
      }),
  );
  return { round, seen, open: () => gates.shift()?.() };
}

async function settle(): Promise<void> {
  for (let i = 0; i < 5; i += 1) {
    await Promise.resolve();
  }
}

test("one call, one round", async () => {
  const { round, open } = gated();
  const send = oneRoundAtATime(round);
  const done = send("a");
  open();
  await done;
  expect(round).toHaveBeenCalledTimes(1);
});

test("calls during a round make one more round, with the last arguments", async () => {
  const { round, seen, open } = gated();
  const send = oneRoundAtATime(round);
  const first = send("a");
  const second = send("b");
  const third = send("c");
  expect(second).toBe(first);
  expect(third).toBe(first);
  expect(seen).toEqual(["a"]);
  open();
  await settle();
  expect(seen).toEqual(["a", "c"]);
  open();
  await first;
  expect(round).toHaveBeenCalledTimes(2);
});

test("a call made during the second round makes a third", async () => {
  const { round, seen, open } = gated();
  const send = oneRoundAtATime(round);
  const done = send("a");
  void send("b");
  open();
  await settle();
  void send("c");
  open();
  await settle();
  open();
  await done;
  expect(seen).toEqual(["a", "b", "c"]);
});

test("after the rounds end, the next call starts afresh", async () => {
  const { round, seen, open } = gated();
  const send = oneRoundAtATime(round);
  const first = send("a");
  open();
  await first;
  const second = send("b");
  expect(second).not.toBe(first);
  open();
  await second;
  expect(seen).toEqual(["a", "b"]);
});

test("a round that throws ends it, and frees the next call", async () => {
  const round = jest
    .fn<Promise<void>, [string]>()
    .mockRejectedValueOnce(new Error("no"))
    .mockResolvedValue(undefined);
  const send = oneRoundAtATime(round);
  const first = send("a");
  void send("b").catch(() => {});
  await expect(first).rejects.toThrow("no");
  await send("c");
  expect(round.mock.calls).toEqual([["a"], ["c"]]);
});
