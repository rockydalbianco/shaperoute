import { useState } from "react";
import { StyleSheet, View } from "react-native";

import { ActivityCalendarSheet } from "../activities/ActivityCalendar";
import { useActivitiesDoor } from "../activities/activitiesDoor";
import { hasBests } from "../api/flightBests";
import { LastFlight } from "../sportmode/LastFlight";
import { space } from "../theme/tokens";
import { TakeoffsButton } from "../takeoffs/TakeoffsButton";
import { Cascade } from "../ui/Cascade";
import { useUnits } from "../units/useUnits";
import { FlightBests } from "./FlightBests";
import { FlightsMonth } from "./FlightsMonth";
import { Logbook } from "./LogbookCard";
import { LOGBOOK_ON } from "./logbookSwitch";
import { PREFLIGHT_ON } from "./preflightSwitch";
import { ReadyToFly } from "./ReadyToFly";
import { useFlightData } from "./useFlightData";
import {
  type GpsState,
  gpsLine,
  useGpsAccuracy,
  type WatchAccuracy,
} from "./useGpsAccuracy";

type Props = {
  /** For the tests: the API asked with this, and the GPS read with this. */
  fetchFn?: typeof fetch;
  watch?: WatchAccuracy;
  /**
   * «Last flight» under «Ready to fly»: on «Today» of the paragliding mode
   * (TASK-526 part C), not in «Draw».
   */
  last?: boolean;
  /**
   * The «Takeoffs» row: not in the paragliding mode,
   * where «Takeoffs» is a tab of its own (TASK-526 part C).
   */
  takeoffs?: boolean;
};

/**
 * What «Draw» shows under «Record your flight» (TASK-305 part R5b, the
 * user's choices of 2026-11-12): «Ready to fly» first, what matters before
 * the start; then «Your flights», the month, the «Logbook» under it
 * (TASK-617, while its switch is on) and «Your best flights». The
 * month and the bests need an account; the GPS does not. The blocks come
 * in one after the other (`Cascade`, TASK-523 part G4). «Today» of the
 * paragliding mode shows the same page with «Last flight» and without the
 * «Takeoffs» row (TASK-526 part C, ADR-0421).
 */
export function FlightPage({ fetchFn, watch, last = false, takeoffs = true }: Props) {
  const data = useFlightData(fetchFn);
  const gps: GpsState = useGpsAccuracy(true, watch);
  const units = useUnits();
  const activities = useActivitiesDoor();
  const [open, setOpen] = useState(false);
  // A block with nothing to show gets no place: an empty one would still
  // take a gap of the page.
  // With the pre-flight check (TASK-628) «Ready to fly» always has it.
  const ready = PREFLIGHT_ON || gpsLine(gps) !== null || data !== null;
  return (
    <View style={styles.page} testID="flight-page">
      {ready && (
        <Cascade index={0}>
          <ReadyToFly gps={gps} signedIn={data !== null} />
        </Cascade>
      )}
      {last && data !== null && (
        <Cascade index={1}>
          <LastFlight
            month={data.month}
            units={units}
            onOpen={(id) => activities.open({ id })}
            fetchFn={fetchFn}
          />
        </Cascade>
      )}
      {takeoffs && (
        <Cascade index={1}>
          <TakeoffsButton fetchFn={fetchFn} />
        </Cascade>
      )}
      {data?.month && (
        <Cascade index={2}>
          <FlightsMonth calendar={data.month} onOpen={() => setOpen(true)} />
        </Cascade>
      )}
      {/* Its own Cascade: nothing at all until its flights are read. */}
      {LOGBOOK_ON && data !== null && <Logbook fetchFn={fetchFn} cascade={3} />}
      {data?.bests && hasBests(data.bests) && (
        <Cascade index={3}>
          <FlightBests
            bests={data.bests}
            units={units}
            onOpen={(id) => activities.open({ id })}
          />
        </Cascade>
      )}
      <ActivityCalendarSheet
        visible={open}
        onClose={() => setOpen(false)}
        sport="paragliding"
        fetchFn={fetchFn}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: space.md,
  },
});
