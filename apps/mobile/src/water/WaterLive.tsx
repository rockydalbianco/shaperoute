import { useMemo, useState } from "react";
import { StyleSheet, View } from "react-native";

import { t } from "../i18n";
import type { Track } from "../navigation/trackRecorder";
import { Tile } from "../screens/RunPanel";
import { color, radius, space } from "../theme/tokens";
import { useUnits } from "../units/useUnits";
import { NM_UNIT, waterNumbersKeeper } from "./waterNumbers";
import type { WaterSport } from "./waterSport";

/**
 * An outing on the water as it goes (TASK-533 part B, ADR-0428), over the
 * numbers of the recording: the top speed held ten seconds and, for a boat,
 * the distance in nautical miles; for a surf session the waves counted so
 * far and the longest: its top speed is at the end. The speed now, the
 * average and the time are the recording's, under it, in knots where the
 * sport has them. Two to a row at most, as the flight's: «Longest wave» is
 * cut short three abreast. Worked out once per fix, and from that fix
 * alone (TASK-557 part E): nothing ticks here.
 */
export function WaterLive({ sport, track }: { sport: WaterSport; track: Track }) {
  const units = useUnits();
  // One keeper for the life of the panel: it holds what it has read.
  const [keeper] = useState(waterNumbersKeeper);
  const numbers = useMemo(
    () => keeper(sport, track, units),
    [keeper, sport, track, units],
  );
  return (
    <View style={styles.box} testID="water-live">
      <View style={styles.row}>
        {numbers.waves !== null && <Tile label={t("Waves")} value={numbers.waves} />}
        {numbers.longestWave !== null && (
          <Tile label={t("Longest wave")} value={numbers.longestWave} unit="m" />
        )}
        {numbers.waves === null && (
          <Tile
            label={t("Top speed")}
            value={numbers.topSpeed}
            unit={numbers.speedUnit}
          />
        )}
        {numbers.nauticalMiles !== null && (
          <Tile label={t("Distance")} value={numbers.nauticalMiles} unit={NM_UNIT} />
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  row: {
    flexDirection: "row",
    gap: space.sm,
  },
});
