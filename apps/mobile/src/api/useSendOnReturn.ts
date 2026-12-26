import { useEffect, useRef } from "react";
import { AppState } from "react-native";

/**
 * What waits on the phone goes when the app comes back to the front too
 * (TASK-705): the network may be back, and the app is seldom started anew.
 * As the runs do (activities/activitiesDoor.ts, TASK-252). `send` is called
 * only when `waits` says that something is left; it is to be one round at a
 * time (oneRoundAtATime.ts), as another may be on its way.
 */
export function useSendOnReturn(send: () => void, waits: () => boolean): void {
  const latest = useRef({ send, waits });
  useEffect(() => {
    latest.current = { send, waits };
  });
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active" && latest.current.waits()) {
        latest.current.send();
      }
    });
    return () => subscription.remove();
  }, []);
}
