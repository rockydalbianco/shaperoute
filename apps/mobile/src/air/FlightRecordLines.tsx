import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { useActivitiesDoor } from "../activities/activitiesDoor";
import { EndSquare } from "../activities/EndHero";
import { loadOutbox, toDrawingOf } from "../activities/outbox";
import type { FlightBests } from "../api/flightBests";
import { t } from "../i18n";
import { durationMs, type Track } from "../navigation/trackRecorder";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { Hairline } from "../ui/Hairline";
import type { Units } from "../units/units";
import { flightBestsBefore, seeFlight } from "./flightBestsSeen";
import { bestRows } from "./FlightBests";
import { FLIGHT_ICONS } from "./flightIcons";
import { flownFlight, recordsBeaten } from "./flightRecords";

/** What a record is called at the end of the flight that beat it. */
function recordTitle(kind: keyof FlightBests): string {
  switch (kind) {
    case "highest":
      return t("Your highest flight");
    case "longest":
      return t("Your longest flight");
    case "farthest":
      return t("Your farthest flight");
    case "fastest":
      return t("Your fastest flight");
  }
}

/** The time or the distance as the card over the lines writes it. */
function onCard(
  bests: FlightBests,
  track: Track,
  units: Units,
  kind: "longest" | "farthest",
): string | undefined {
  const as = (value: number) => {
    const best = bests[kind];
    return best === null ? null : { ...best, value };
  };
  const shown: FlightBests = {
    ...bests,
    longest: as(Math.round(durationMs(track) / 1000)),
    farthest: as(Math.round(track.distanceM)),
  };
  return bestRows(shown, units).find((row) => row.key === kind)?.value;
}

type Props = {
  track: Track;
  /** The highest point and the top speed, as the end of the flight counts
   * them: a race's speed is that of its parts in the air. */
  highestM: number | null;
  topMps: number | null;
  /** The card tells the time on foot from that in the air. */
  split: boolean;
  units: Units;
  /** The colour of the air, as the rest of the flight's end. */
  colour: string;
};

/**
 * «Your highest flight 2840 m» at the end of a flight (TASK-665): a line for
 * each of the pilot's own records it beat, with the square and the value it
 * will have in «Your best flights» (FlightBests.tsx); nothing when it beat
 * none. Read once, as the flight ends: once it is saved the records are its
 * own. Nothing asked to the network, nothing kept, nothing in the post.
 *
 * A line never disagrees with the card or with the records: the time and
 * the distance are left out where the API counts them otherwise than the
 * card (fast stretches it does not believe), and where the card tells the
 * flight from the walk, as the records count both together.
 */
export function FlightRecordLines({
  track,
  highestM,
  topMps,
  split,
  units,
  colour,
}: Props) {
  const { owner, waiting } = useActivitiesDoor();
  const [{ flight, beaten }] = useState(() => {
    const ended = flownFlight(track, highestM, topMps);
    // The file of the runs is read only when some wait in it.
    const waitingIds =
      waiting === 0
        ? []
        : loadOutbox().flatMap((run) =>
            run.owner === owner && toDrawingOf(run)?.activity === "paragliding"
              ? [run.id]
              : [],
          );
    const before =
      ended === null ? null : flightBestsBefore(owner, ended.id, waitingIds);
    return {
      flight: ended,
      beaten:
        ended === null || before === null
          ? []
          : recordsBeaten(ended.bests, before, units).filter(
              ({ key, value }) =>
                (key !== "longest" && key !== "farthest") ||
                (!split && value === onCard(ended.bests, track, units, key)),
            ),
    };
  });
  // For the next flight, if this one waits on the phone by then.
  useEffect(() => {
    if (owner !== null && flight !== null) {
      seeFlight(owner, flight);
    }
  }, [owner, flight]);
  if (beaten.length === 0) {
    return null;
  }
  return (
    <Cascade index={1}>
      <View style={styles.box} testID="flight-records">
        {beaten.map((record, at) => {
          const title = recordTitle(record.key);
          return (
            <View key={record.key}>
              {at > 0 && <Hairline />}
              <View
                style={styles.row}
                accessible
                accessibilityLabel={`${title}, ${record.value}`}
                testID={`flight-record-${record.key}`}
              >
                <EndSquare
                  colour={colour}
                  source={FLIGHT_ICONS[record.key]}
                  testID={`flight-record-${record.key}-square`}
                />
                <Text style={styles.title}>{title}</Text>
                <Text style={styles.value}>{record.value}</Text>
              </View>
            </View>
          );
        })}
      </View>
    </Cascade>
  );
}

// As the race's lines on the same page (FlightFinishCard.tsx).
const styles = StyleSheet.create({
  box: {
    gap: space.xs,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingVertical: space.xs,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
  },
  value: {
    flexShrink: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    textAlign: "right",
  },
});
