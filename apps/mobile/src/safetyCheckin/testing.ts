import checkin from "@shaperoute/shared-types/fixtures/safety-checkin.json";
import type { SafetyCheckin } from "@shaperoute/shared-types";
import { act } from "@testing-library/react-native";
import { Alert, type AlertButton } from "react-native";

/** What the tests of the check-in share (TASK-597 part C2). */

export const API = "http://api";
export const SHARE = "3c4d5e6f-7a8b-4c9d-8e0f-1a2b3c4d5e6f";
export const ARMED = checkin as SafetyCheckin;
export const ASKING: SafetyCheckin = {
  ...ARMED,
  state: "asking",
  reason: "late",
  asked_at: "2026-12-08T17:31:00Z",
};
export const ALERTED: SafetyCheckin = {
  ...ASKING,
  state: "alerted",
  alerted_at: "2026-12-08T17:36:00Z",
};
export const ENDED: SafetyCheckin = { ...ARMED, state: "ended" };

export type Answer = { status: number; body?: unknown } | "offline";

/** An API that answers each «METHOD path» with its list, the last answer
 * again once the others are used. */
export function server(routes: Record<string, Answer | Answer[]>) {
  const all = new Map(
    Object.entries(routes).map(([route, given]) => [
      route,
      Array.isArray(given) ? [...given] : [given],
    ]),
  );
  return jest.fn(async (url: string, init?: RequestInit) => {
    const path = url.replace(API, "").split("?")[0];
    const route = `${init?.method ?? "GET"} ${path}`;
    const list = all.get(route);
    if (list === undefined) {
      throw new Error(`No answer for ${route}`);
    }
    const next = list.length > 1 ? list.shift() : list[0];
    if (next === undefined || next === "offline") {
      throw new Error("Offline");
    }
    return next.body === undefined
      ? new Response(null, { status: next.status })
      : Response.json(next.body, { status: next.status });
  });
}

/** The requests sent, «METHOD path». */
export function sent(fetchFn: jest.Mock): string[] {
  return (fetchFn.mock.calls as [string, RequestInit | undefined][]).map(
    ([url, init]) => `${init?.method ?? "GET"} ${url.replace(API, "")}`,
  );
}

/** The body of the last «METHOD path» sent. */
export function bodyOf(fetchFn: jest.Mock, route: string): unknown {
  const call = (fetchFn.mock.calls as [string, RequestInit][])
    .filter(([url, init]) => `${init.method} ${url.replace(API, "")}` === route)
    .at(-1);
  return call === undefined ? undefined : JSON.parse(String(call[1].body));
}

/** The alerts said, and their buttons pressed by their text. */
export function alerts() {
  const spy = jest.spyOn(Alert, "alert").mockImplementation(() => {});
  return {
    said: () => spy.mock.calls.map(([title, text]) => text ?? title),
    press: async (label: string) => {
      const buttons = (spy.mock.calls.at(-1)?.[2] ?? []) as AlertButton[];
      const button = buttons.find(({ text }) => text === label);
      if (button === undefined) {
        throw new Error(`No button «${label}»`);
      }
      await act(async () => {
        button.onPress?.();
      });
      await settle();
    },
  };
}

/** The requests under way are answered. */
export async function settle(): Promise<void> {
  await act(async () => {
    for (let i = 0; i < 12; i += 1) {
      await Promise.resolve();
    }
    await new Promise((resolve) => setImmediate(resolve));
  });
}
