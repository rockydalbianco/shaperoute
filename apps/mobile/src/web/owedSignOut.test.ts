import type { Kept } from "./keptSecrets";
import {
  type Clock,
  OTHERS_TRY_MS,
  OWED_KEY,
  owedSignOut,
  RETRY_AFTER_MS,
  TRY_LIMIT_MS,
} from "./owedSignOut";

function memory(): Kept & { all: Map<string, string> } {
  const all = new Map<string, string>();
  return {
    all,
    getItem: (key) => all.get(key) ?? null,
    setItem: (key, value) => void all.set(key, value),
    removeItem: (key) => void all.delete(key),
  };
}

/** A clock the test moves: what was to run later runs when its time comes. */
function clock(): Clock & { pass(ms: number): void; waiting(): number } {
  let at = 1_000_000;
  let timers: { due: number; run: () => void }[] = [];
  return {
    now: () => at,
    later(ms, run) {
      const timer = { due: at + ms, run };
      timers.push(timer);
      return () => void (timers = timers.filter((one) => one !== timer));
    },
    pass(ms) {
      at += ms;
      const due = timers.filter((timer) => timer.due <= at);
      timers = timers.filter((timer) => timer.due > at);
      due.forEach((timer) => timer.run());
    },
    waiting: () => timers.length,
  };
}

/** A sign-out the test answers when it wants. */
function pending(): {
  send: jest.Mock<Promise<boolean>, [AbortSignal]>;
  answer(answered: boolean): void;
  fail(): void;
} {
  const waiting: { resolve(value: boolean): void; reject(error: Error): void }[] = [];
  return {
    send: jest.fn(
      (_signal: AbortSignal) =>
        new Promise<boolean>((resolve, reject) => waiting.push({ resolve, reject })),
    ),
    answer: (answered) => waiting.shift()?.resolve(answered),
    fail: () => waiting.shift()?.reject(new TypeError("Network request failed")),
  };
}

describe("a sign-out the API has not heard", () => {
  it("is owed from before it leaves until the API answers it", async () => {
    const kept = memory();
    const signOut = owedSignOut(kept, clock());
    expect(signOut.owed()).toBe(false);

    signOut.owe();
    expect(signOut.owed()).toBe(true);
    expect(kept.all.has(OWED_KEY)).toBe(true);

    await expect(signOut.during(Promise.resolve(true))).resolves.toBe(true);
    expect(signOut.owed()).toBe(false);
    expect(kept.all.size).toBe(0);
  });

  it("stays owed when the request fails or nobody of the API answered", async () => {
    const signOut = owedSignOut(memory(), clock());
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
    owedSignOut(kept, clock()).owe();
    expect(owedSignOut(kept, clock()).owed()).toBe(true);
  });

  it("keeps in its mark when it was written, and nothing of the account", () => {
    const kept = memory();
    const time = clock();
    owedSignOut(kept, time).owe();
    expect([...kept.all.entries()]).toEqual([[OWED_KEY, String(time.now())]]);
  });
});

describe("settle", () => {
  it("sends nothing when nothing is owed", async () => {
    const { send } = pending();
    const signOut = owedSignOut(memory(), clock());
    await expect(signOut.settle(send)).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it("sends what is owed, and it is owed no more once answered", async () => {
    const sign = pending();
    const signOut = owedSignOut(memory(), clock());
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
    const signOut = owedSignOut(memory(), clock());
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
    const signOut = owedSignOut(memory(), clock());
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
    const signOut = owedSignOut(memory(), time);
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
    const signOut = owedSignOut(memory(), clock());
    signOut.owe();
    const settled = signOut.settle(() => {
      throw new Error("no fetch");
    });
    await expect(settled).resolves.toBe(false);
    expect(signOut.owed()).toBe(true);
  });
});

describe("a try that neither answers nor fails", () => {
  it("is given up after TRY_LIMIT_MS: who waited goes on, and it counts as failed", async () => {
    const time = clock();
    const sign = pending();
    const signOut = owedSignOut(memory(), time);
    signOut.owe();
    const first = signOut.settle(sign.send);
    const second = signOut.settle(sign.send);
    let done = false;
    void first.then(() => (done = true));

    time.pass(TRY_LIMIT_MS - 1);
    await Promise.resolve();
    expect(done).toBe(false);
    expect(sign.send.mock.calls[0]?.[0].aborted).toBe(false);

    time.pass(1);
    await expect(Promise.all([first, second])).resolves.toEqual([false, false]);
    expect(signOut.owed()).toBe(true);
    // The request is called off, not left hanging in the browser.
    expect(sign.send.mock.calls[0]?.[0].aborted).toBe(true);

    // As any try that failed: the next one after RETRY_AFTER_MS.
    await expect(signOut.settle(sign.send)).resolves.toBe(false);
    expect(sign.send).toHaveBeenCalledTimes(1);
    time.pass(RETRY_AFTER_MS);
    void signOut.settle(sign.send);
    expect(sign.send).toHaveBeenCalledTimes(2);
  });

  it("the app's own sign-out has the same limit", async () => {
    const time = clock();
    const signOut = owedSignOut(memory(), time);
    signOut.owe();
    const giveUp = jest.fn();
    const hanging = signOut.during(new Promise<boolean>(() => {}), giveUp);
    const waiting = signOut.settle(pending().send);
    time.pass(TRY_LIMIT_MS);
    await expect(Promise.all([hanging, waiting])).resolves.toEqual([false, false]);
    expect(giveUp).toHaveBeenCalledTimes(1);
    expect(signOut.owed()).toBe(true);
  });

  it("still pays when the answer comes after all", async () => {
    const time = clock();
    const signOut = owedSignOut(memory(), time);
    signOut.owe();
    let answer: (answered: boolean) => void = () => {};
    const slow = signOut.during(new Promise<boolean>((resolve) => (answer = resolve)));
    time.pass(TRY_LIMIT_MS);
    await expect(slow).resolves.toBe(false);
    expect(signOut.owed()).toBe(true);
    answer(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(signOut.owed()).toBe(false);
  });

  it("leaves no timer behind a try that ended in time", async () => {
    const time = clock();
    const sign = pending();
    const signOut = owedSignOut(memory(), time);
    signOut.owe();
    const settled = signOut.settle(sign.send);
    expect(time.waiting()).toBe(1);
    sign.answer(true);
    await settled;
    expect(time.waiting()).toBe(0);
    expect(sign.send.mock.calls[0]?.[0].aborted).toBe(false);
    // And the limit of a try long over stops nothing later.
    time.pass(TRY_LIMIT_MS * 2);
    expect(signOut.owed()).toBe(false);
  });
});

describe("the pages of one browser", () => {
  it("owe together what one of them marked", async () => {
    const kept = memory();
    const one = owedSignOut(kept, clock());
    const other = owedSignOut(kept, clock());
    one.owe();
    expect(other.owed()).toBe(true);
  });

  it("owe nothing once one of them got it through: never sent over a new session", async () => {
    const kept = memory();
    const time = clock();
    const one = owedSignOut(kept, time);
    const other = owedSignOut(kept, time);
    const sign = pending();
    one.owe();
    const first = other.settle(sign.send);
    // The page that owes it was not answered in its moment.
    time.pass(OTHERS_TRY_MS);
    await Promise.resolve();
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
      const signOut = owedSignOut(kept, clock());
      signOut.owe();
      expect(signOut.owed()).toBe(true);
      await signOut.during(Promise.resolve(true));
      expect(signOut.owed()).toBe(false);
    }
  });

  it("reads a store that throws as nothing owed", () => {
    expect(owedSignOut(refusing(), clock()).owed()).toBe(false);
  });
});

function refusing(): Kept {
  const refuse = (): never => {
    throw new Error("SecurityError");
  };
  return { getItem: refuse, setItem: refuse, removeItem: refuse };
}

describe("a mark that was there when the page opened (C3)", () => {
  it("is left a moment to the page that wrote it, and not sent when that page was answered", async () => {
    const kept = memory();
    const time = clock();
    // Another tab signed out; its request is on its way.
    owedSignOut(kept, time).owe();
    const { send } = pending();
    const here = owedSignOut(kept, time);

    const settled = here.settle(send);
    // Who asks meanwhile waits for the same answer.
    expect(here.settle(send)).toBe(settled);
    time.pass(OTHERS_TRY_MS - 1);
    expect(send).not.toHaveBeenCalled();

    // The other tab's sign-out is answered: its mark goes.
    kept.removeItem(OWED_KEY);
    time.pass(1);
    await expect(settled).resolves.toBe(true);
    expect(send).not.toHaveBeenCalled();
  });

  it("is sent from here when that page was not answered in time", async () => {
    const kept = memory();
    const time = clock();
    owedSignOut(kept, time).owe();
    const { send, answer } = pending();
    const here = owedSignOut(kept, time);

    const settled = here.settle(send);
    time.pass(OTHERS_TRY_MS);
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
    answer(true);
    await expect(settled).resolves.toBe(true);
    expect(here.owed()).toBe(false);
  });

  it("waits only what is left of the moment", async () => {
    const kept = memory();
    const time = clock();
    owedSignOut(kept, time).owe();
    const { send } = pending();
    const here = owedSignOut(kept, time);
    time.pass(OTHERS_TRY_MS - 500);

    void here.settle(send);
    time.pass(499);
    expect(send).not.toHaveBeenCalled();
    time.pass(1);
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("does not wait for a mark older than the moment, nor for the page's own", () => {
    const kept = memory();
    const time = clock();
    owedSignOut(kept, time).owe();
    const old = owedSignOut(kept, time);
    time.pass(OTHERS_TRY_MS);
    const first = pending();
    void old.settle(first.send);
    expect(first.send).toHaveBeenCalledTimes(1);

    // This page's own sign-out, over a mark it found: sent again at once
    // when its try has failed and the pause is over.
    const mine = owedSignOut(kept, time);
    mine.owe();
    const second = pending();
    void mine.settle(second.send);
    expect(second.send).toHaveBeenCalledTimes(1);
  });

  it("does not wait longer because the clock was set back", () => {
    const kept = memory();
    const time = clock();
    owedSignOut(kept, time).owe();
    const here = owedSignOut(kept, time);
    time.pass(-60_000);
    const { send } = pending();
    void here.settle(send);
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("has its moment when it comes after the page opened, too (A2b review, 2)", async () => {
    const kept = memory();
    const time = clock();
    const here = owedSignOut(kept, time);
    time.pass(60_000);
    // Another tab signs out now; this page has not been started again yet.
    owedSignOut(kept, time).owe();
    const { send } = pending();

    void here.settle(send);
    time.pass(OTHERS_TRY_MS - 1);
    expect(send).not.toHaveBeenCalled();
    time.pass(1);
    await Promise.resolve();
    expect(send).toHaveBeenCalledTimes(1);
  });

  it("holds no page back when it was left long before (A2b review, 3)", () => {
    const kept = memory();
    const time = clock();
    // A sign-out made without a network, hours ago.
    owedSignOut(kept, time).owe();
    time.pass(3 * 3_600_000);
    for (let opening = 0; opening < 2; opening += 1) {
      const { send } = pending();
      void owedSignOut(kept, time).settle(send);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });

  it("is not waited for when it does not say when it was written", () => {
    for (const value of ["1", "", " ", "soon", "NaN", "Infinity"]) {
      const kept = memory();
      kept.setItem(OWED_KEY, value);
      const { send } = pending();
      void owedSignOut(kept, clock()).settle(send);
      expect(send).toHaveBeenCalledTimes(1);
    }
  });
});

describe("what the page wrote itself", () => {
  it("is told after the mark is written and after it is taken away", async () => {
    const kept = memory();
    const time = clock();
    // Told after: what the browser keeps is already what it is told.
    const seen: [string | null, string | null][] = [];
    const signOut = owedSignOut(kept, time, (mark) =>
      seen.push([mark, kept.getItem(OWED_KEY)]),
    );
    signOut.owe();
    const mark = String(time.now());
    expect(seen).toEqual([[mark, mark]]);
    await signOut.during(Promise.resolve(true));
    expect(seen).toEqual([
      [mark, mark],
      [null, null],
    ]);
  });

  it("is told nothing where the browser keeps nothing: nothing was written", () => {
    for (const kept of [null, refusing()]) {
      const written = jest.fn();
      const signOut = owedSignOut(kept, clock(), written);
      signOut.owe();
      signOut.paid();
      expect(written).not.toHaveBeenCalled();
    }
  });

  it("a listener that throws stops no sign-out", () => {
    const kept = memory();
    const signOut = owedSignOut(kept, clock(), () => {
      throw new Error("no");
    });
    expect(() => signOut.owe()).not.toThrow();
    expect(signOut.owed()).toBe(true);
    expect(() => signOut.paid()).not.toThrow();
    expect(signOut.owed()).toBe(false);
  });
});
