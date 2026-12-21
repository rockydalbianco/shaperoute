import { useContext, useEffect, useState } from "react";
import { AppState, type AppStateStatus } from "react-native";

import { OnScreenContext } from "./backLayers";

function inFrontOf(state: AppStateStatus | null | undefined): boolean {
  // «inactive» (the app switcher, Control Center) still shows the app.
  return state !== "background";
}

/**
 * Whether what calls it can be seen: its page is the one on screen
 * (`OnScreenContext`, from `PageSlot`) and the app is not behind another
 * (TASK-557 part A). An endless animation runs only while this is true: a
 * tab out of sight, or a phone in the pocket, draws nothing.
 */
export function useOnScreen(): boolean {
  const pageOnScreen = useContext(OnScreenContext);
  const [inFront, setInFront] = useState(() => inFrontOf(AppState.currentState));
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) =>
      setInFront(inFrontOf(next)),
    );
    return () => subscription.remove();
  }, []);
  return pageOnScreen && inFront;
}
