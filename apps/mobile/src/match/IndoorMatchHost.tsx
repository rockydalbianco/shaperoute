import { Modal } from "react-native";
import { initialWindowMetrics, SafeAreaProvider } from "react-native-safe-area-context";

import { useSignUpAside } from "../gym/useSignUpAside";
import type { DistanceReader } from "../health/distanceReader";
import type { HeartReader } from "../health/heartSamples";
import { IndoorMatchEnd } from "./IndoorMatchEnd";
import { IndoorMatchScreen } from "./IndoorMatchScreen";
import { useIndoorMatch } from "./useIndoorMatch";
import { useIndoorOutbox } from "./useIndoorOutbox";

/**
 * A match indoors over the whole app (TASK-552 part B6b), from «Done» on
 * the sheet with «Indoors» on until «Save» or «Discard»; an app opened
 * again with one under way opens on it. As the swim in a pool
 * (pool/PoolSwimHost.tsx), with its own safe area. The matches saved go to
 * the API from here, those left from before too. Signed out, «Sign up or
 * log in» at its end shows the page of the profile, the match aside and
 * kept. `fetchFn`, `distance` and `heart` are for the tests.
 */
export function IndoorMatchHost({
  fetchFn,
  distance,
  heart,
}: {
  fetchFn?: typeof fetch;
  distance?: DistanceReader | null;
  heart?: HeartReader | null;
} = {}) {
  const { indoor, nowMs } = useIndoorMatch();
  const { save } = useIndoorOutbox(fetchFn);
  const { aside, signIn } = useSignUpAside();
  if (indoor === null) {
    return null;
  }
  return (
    <Modal
      visible={!aside}
      animationType="slide"
      statusBarTranslucent
      onRequestClose={() => {}}
    >
      <SafeAreaProvider initialMetrics={initialWindowMetrics}>
        {indoor.match.endedMs === null ? (
          <IndoorMatchScreen key={indoor.key} indoor={indoor} nowMs={nowMs} />
        ) : (
          <IndoorMatchEnd
            indoor={indoor}
            onSave={save}
            onSignIn={signIn}
            {...(distance === undefined ? {} : { distance })}
            {...(heart === undefined ? {} : { heart })}
          />
        )}
      </SafeAreaProvider>
    </Modal>
  );
}
