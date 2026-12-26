import { useEffect, useState } from "react";

import { showSavedLogo } from "../intro/SavedLogo";
import { useStretchOutbox } from "../stretchSport/useStretchOutbox";
import { SessionScreen } from "./SessionScreen";
import type { PilatesSession } from "./sessions";
import { PILATES } from "./usePilatesWeek";

/**
 * A pilates session over the whole app (TASK-676 part D2, ADR-0492), from
 * «Today» and «Sessions» of the Pilates mode, as the stretching's
 * (`stretchSport/StretchSessionHost.tsx`): with «Save» it is kept on the
 * phone and goes to the API with the stretching sessions, saying `pilates`,
 * and the logo says «Saved to My activities».
 */

const listeners = new Set<(session: PilatesSession) => void>();

/** Opens `session`, unless one is on. */
export function startPilatesSession(session: PilatesSession): void {
  listeners.forEach((listener) => listener(session));
}

export function PilatesSessionHost({ fetchFn }: { fetchFn?: typeof fetch } = {}) {
  const [session, setSession] = useState<PilatesSession | null>(null);
  useEffect(() => {
    const start = (next: PilatesSession) => setSession((on) => on ?? next);
    listeners.add(start);
    return () => {
      listeners.delete(start);
    };
  }, []);
  return session === null ? null : (
    <OpenSession session={session} onLeave={() => setSession(null)} fetchFn={fetchFn} />
  );
}

/** With its own door to the file of the sessions to send, only while it is
 * open: the stretching's host sends those left from before. */
function OpenSession({
  session,
  onLeave,
  fetchFn,
}: {
  session: PilatesSession;
  onLeave: () => void;
  fetchFn?: typeof fetch;
}) {
  const { save } = useStretchOutbox(fetchFn);
  return (
    <SessionScreen
      session={session}
      onSave={(done) => {
        if (save(done, PILATES) === "kept") {
          showSavedLogo();
        }
      }}
      onLeave={onLeave}
    />
  );
}
