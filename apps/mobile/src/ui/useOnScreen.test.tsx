import { act, renderHook } from "@testing-library/react-native";
import type { ReactNode } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { OnScreenContext } from "./backLayers";
import { useOnScreen } from "./useOnScreen";

// Whether an endless animation may run (TASK-557 part A): its page on
// screen and the app in front.

let listeners: ((next: AppStateStatus) => void)[] = [];
function goTo(next: AppStateStatus) {
  return act(async () => listeners.forEach((listener) => listener(next)));
}

beforeEach(() => {
  listeners = [];
  jest.spyOn(AppState, "addEventListener").mockImplementation((_type, listener) => {
    listeners.push(listener as (next: AppStateStatus) => void);
    return {
      remove: () => {
        listeners = listeners.filter((other) => other !== listener);
      },
    } as ReturnType<typeof AppState.addEventListener>;
  });
});
afterEach(() => jest.restoreAllMocks());

function page(onScreen: boolean) {
  return function Page({ children }: { children: ReactNode }) {
    return (
      <OnScreenContext.Provider value={onScreen}>{children}</OnScreenContext.Provider>
    );
  };
}

test("outside the tab bar, with the app in front, it is on screen", async () => {
  const { result } = await renderHook(() => useOnScreen());
  expect(result.current).toBe(true);
});

test("a tab's page out of sight is not on screen", async () => {
  const { result } = await renderHook(() => useOnScreen(), { wrapper: page(false) });
  expect(result.current).toBe(false);
});

test("behind another app nothing is on screen; back in front it is again", async () => {
  const { result, unmount } = await renderHook(() => useOnScreen(), {
    wrapper: page(true),
  });
  await goTo("background");
  expect(result.current).toBe(false);
  // The app switcher still shows the app.
  await goTo("inactive");
  expect(result.current).toBe(true);
  await goTo("background");
  await goTo("active");
  expect(result.current).toBe(true);
  await unmount();
  expect(listeners).toHaveLength(0);
});
