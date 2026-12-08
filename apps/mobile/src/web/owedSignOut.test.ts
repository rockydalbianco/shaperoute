import type { Kept } from "./keptSecrets";
import { OWED_KEY, owedSignOut, RETRY_AFTER_MS } from "./owedSignOut";

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

/** A clock the test moves. */
function clock(): { now: () => number; pass(ms: number): void } {
  let at = 1_000_000;
  return { now: () => at, pass: (ms) => void (at += ms) };
}

/** A sign-out the test answers when it wants. */
function pending(): {
  send: jest.Mock<Promise<boolean>, []>;
  answer(answered: boolean): void;
  fail(): void;
} {
  const waiting: { resolve(value: boolean): void; reject(error: Error): void }[] = [];
  return {
    send: jest.fn(
      () =>
        new Promise<boolean>((resolve, reject) => waiting.push({ resolve, reject })),
    ),
    answer: (answered) => waiting.shift()?.resolve(answered),
    fail: () => waiting.shift()?.reject(new TypeError("Network request failed")),
  };
}

describe("a sign-out the API has not heard", () => {
  it("is owed from before it leaves until the API answers it", async () => {
    const kept = memory();
    const signOut = owedSignOut(kept, clock().now);
    expect(signOut.owed()).toBe(false);

    signOut.owe();
    expect(signOut.owed()).toBe(true);
    expect(kept.all.has(OWED_KEY)).toBe(true);

    await expect(signOut.during(Promise.resolve(true))).resolves.toBe(true);
    expect(signOut.owed()).toBe(false);
    expect(kept.all.size).toBe(0);
  });

  it("stays owed when the request fails or nobody of the API answered", async () => {
    const signOut = owedSignOut(memory(), clock().now);
    signOut.owe();
    await expect(
      signOut.during(Promise.reject(new TypeError("Network request failed"))),
    ).resolves.toBe(false);
    expect(signOut.owed()).toBe(true);
    await expect(signOut.during(Promise.resolve(false))).resolves.toBe(false);
    expect(signOut.owed()).toBe(true);
  });

  it("outlives the page: the next opening of the browser still owes it", () => {
    const kept = memory();
    owedSignOut(kept, clock().now).owe();
    expect(owedSignOut(kept, clock().now).owed()).toBe(true);
  });

  it("keeps in its mark nothing of the account", () => {
    const kept = memory();
    owedSignOut(kept, clock().now).owe();
    expect([...kept.all.entries()]).toEqual([[OWED_KEY, "1"]]);
  });
});

describe("settle", () => {
  it("sends nothing when nothing is owed", async () => {
    const { send } = pending();
    const signOut = owedSignOut(memory(), clock().now);
    await expect(signOut.settle(send)).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends what is owed, and it is owed no more once answered", async () => {
    const sign = pending();
    const signOut = owedSignOut(memory(), clock().now);
    signOut.owe();
    const settled = signOut.settle(sign.send);
    expect(signOut.owed()).toBe(true);
    sign.answer(true);
    await expect(settled).resolves.toBe(true);
    expect(signOut.owed()).toBe(false);
    expect(sign.send).toHaveBeenCalledTimes(1);
  });

  it("is one try at a time: who asks meanwhile waits for the same one", async () => {
    const sign = pending();
    const signOut = owedSignOut(memory(), clock().now);
    signOut.owe();
    const all = [
      signOut.settle(sign.send),
      signOut.settle(sign.send),
      signOut.settle(sign.send),
    ];
    expect(sign.send).toHaveBeenCalledTimes(1);
    sign.answer(true);
    await expect(Promise.all(all)).resolves.toEqual([true, true, true]);
  });

  it("waits for the sign-out the app itself is sending", async () => {
    const sign = pending();
    const signOut = owedSignOut(memory(), clock().now);
    signOut.owe();
    let answer: (answered: boolean) => void = () => {};
    void signOut.during(new Promise<boolean>((resolve) => (answer = resolve)));
    const waiting = signOut.settle(sign.send);
    expect(sign.send).not.toHaveBeenCalled();
    answer(true);
    await expect(waiting).resolves.toBe(true);
    expect(sign.send).not.toHaveBeenCalled();
  });

  it("after a try that failed waits RETRY_AFTER_MS before the next", async () => {
    const time = clock();
    const sign = pending();
    const signOut = owedSignOut(memory(), time.now);
    signOut.owe();

    const first = signOut.settle(sign.send);
    sign.fail();
    await expect(first).resolves.toBe(false);

    time.pass(RETRY_AFTER_MS - 1);
    await expect(signOut.settle(sign.send)).resolves.toBe(false);
    expect(sign.send).toHaveBeenCalledTimes(1);

    time.pass(1);
    const again = signOut.settle(sign.send);
    expect(sign.send).toHaveBeenCalledTimes(2);
    sign.answer(false);
    await expect(again).resolves.toBe(false);

    time.pass(RETRY_AFTER_MS);
    const last = signOut.settle(sign.send);
    sign.answer(true);
    await expect(last).resolves.toBe(true);
    expect(signOut.owed()).toBe(false);
    // Paid: the next one owed is tried at once.
    signOut.owe();
    void signOut.settle(sign.send);
    expect(sign.send).toHaveBeenCalledTimes(4);
  });

  it("takes a send that throws as a try that failed", async () => {
    const signOut = owedSignOut(memory(), clock().now);
    signOut.owe();
    const settled = signOut.settle(() => {
      throw new Error("no fetch");
    });
    await expect(settled).resolves.toBe(false);
    expect(signOut.owed()).toBe(true);
  });
});

describe("the pages of one browser", () => {
  it("owe together what one of them marked", async () => {
    const kept = memory();
    const one = owedSignOut(kept, clock().now);
    const other = owedSignOut(kept, clock().now);
    one.owe();
    expect(other.owed()).toBe(true);
  });

  it("owe nothing once one of them got it through: never sent over a new session", async () => {
    const kept = memory();
    const one = owedSignOut(kept, clock().now);
    const other = owedSignOut(kept, clock().now);
    const sign = pending();
    one.owe();
    const first = other.settle(sign.send);
    sign.answer(true);
    await first;
    expect(one.owed()).toBe(false);
    await expect(one.settle(sign.send)).resolves.toBe(true);
    expect(sign.send).toHaveBeenCalledTimes(1);
  });
});

describe("a browser that keeps nothing for the page", () => {
  it("owes it as long as the page lives", async () => {
    for (const kept of [null, refusing()]) {
      const signOut = owedSignOut(kept, clock().now);
      signOut.owe();
      expect(signOut.owed()).toBe(true);
      await signOut.during(Promise.resolve(true));
      expect(signOut.owed()).toBe(false);
    }
  });

  it("reads a store that throws as nothing owed", () => {
    expect(owedSignOut(refusing(), clock().now).owed()).toBe(false);
  });
});

function refusing(): Kept {
  const refuse = (): never => {
    throw new Error("SecurityError");
  };
  return { getItem: refuse, setItem: refuse, removeItem: refuse };
}
