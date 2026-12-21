import type { ResortNames, SkiResortMine } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import { Tile } from "../screens/RunPanel";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { color, font, fontWeight, radius, space } from "../theme/tokens";
import { METRES_PER_FOOT } from "../units/format";
import { useUnits } from "../units/useUnits";
import { grouped } from "./ResortWeather";

/** «18 of 31», in the app's language. */
export function doneOfTotal(names: ResortNames): string {
  return t("{done} of {total}", {
    done: String(names.done),
    total: String(names.total),
  });
}

/** Whether the pistes or lifts of the resort can be said done: its map is
 * known and has some. */
export function shownNames(mine: SkiResortMine, names: ResortNames): boolean {
  return mine.covered && names.total > 0;
}

type Props = {
  resortId: string;
};

/**
 * One's own days at a resort, on its page (TASK-549 part F2, ADR-0433):
 * the days there, the metres skied down, the descents and the lifts, from
 * every day saved there, published or not (GET /ski-resorts/{id}/mine);
 * then, where MuW knows the resort's map, how many of its named pistes and
 * lifts one has used, with the pistes still to ski. Nothing with nobody
 * signed in or without an answer; an invitation before the first day.
 */
export function ResortMine({ resortId }: Props) {
  const { skiResortMineOf } = useDrawingsDoor();
  const units = useUnits();
  // The answer, with the resort it is of: another resort shows nothing
  // until its own comes.
  const [read, setRead] = useState<{
    resortId: string;
    mine: SkiResortMine | null;
  } | null>(null);
  useEffect(() => {
    if (skiResortMineOf === undefined) {
      return;
    }
    let live = true;
    void skiResortMineOf(resortId).then((mine) => {
      if (live) {
        setRead({ resortId, mine });
      }
    });
    return () => {
      live = false;
    };
  }, [resortId, skiResortMineOf]);
  const mine = read !== null && read.resortId === resortId ? read.mine : null;
  if (mine === null) {
    return null;
  }
  const colour = color.sport.snow;
  const vertical =
    units === "mi"
      ? { value: grouped(mine.vertical_m / METRES_PER_FOOT), unit: "ft" }
      : { value: grouped(mine.vertical_m), unit: "m" };
  return (
    <View style={styles.box} testID="resort-mine">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Your days here")}
      </Text>
      {mine.days === 0 ? (
        <Text style={styles.note} testID="resort-mine-none">
          {t("No days here yet: choose this resort at the end of a day.")}
        </Text>
      ) : (
        <>
          <View style={styles.tiles}>
            <Tile veil={colour} label={t("Days@@ski")} value={String(mine.days)} />
            <Tile
              veil={colour}
              label={t("Vertical")}
              value={vertical.value}
              unit={vertical.unit}
            />
          </View>
          <View style={styles.tiles}>
            <Tile veil={colour} label={t("Descents")} value={String(mine.descents)} />
            <Tile veil={colour} label={t("Lifts")} value={String(mine.lifts)} />
          </View>
          {shownNames(mine, mine.pistes) && (
            <Names
              label={t("Pistes skied")}
              names={mine.pistes}
              missingLabel={t("Still to ski")}
              testID="resort-mine-pistes"
            />
          )}
          {shownNames(mine, mine.lift_names) && (
            <Names
              label={t("Lifts taken")}
              names={mine.lift_names}
              testID="resort-mine-lifts"
            />
          )}
        </>
      )}
    </View>
  );
}

function Names({
  label,
  names,
  missingLabel,
  testID,
}: {
  label: string;
  names: ResortNames;
  /** Said with the names not used yet; without it, they are not shown. */
  missingLabel?: string;
  testID: string;
}) {
  const share = names.total === 0 ? 0 : names.done / names.total;
  return (
    <View style={styles.names} testID={testID}>
      <View
        style={styles.namesHead}
        accessible
        accessibilityLabel={`${label}: ${doneOfTotal(names)}`}
      >
        <Text style={styles.namesLabel}>{label}</Text>
        <Text style={styles.namesCount}>{doneOfTotal(names)}</Text>
      </View>
      <View style={styles.bar} importantForAccessibility="no-hide-descendants">
        <View style={[styles.barDone, { width: `${Math.round(share * 100)}%` }]} />
      </View>
      {missingLabel !== undefined && names.missing.length > 0 && (
        <Text style={styles.missing} testID={`${testID}-missing`}>
          {`${missingLabel}: ${names.missing.join(", ")}`}
        </Text>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  box: {
    gap: space.sm,
    marginTop: space.lg,
  },
  heading: {
    ...font.label,
    color: color.text,
  },
  note: {
    ...font.small,
    color: color.textMuted,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
  names: {
    gap: space.xs,
    marginTop: space.sm,
  },
  namesHead: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "baseline",
  },
  namesLabel: {
    ...font.small,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  namesCount: {
    ...font.small,
    color: color.textMuted,
  },
  bar: {
    height: space.xs,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceRaised,
    overflow: "hidden",
  },
  barDone: {
    height: "100%",
    backgroundColor: color.sport.snow,
  },
  missing: {
    ...font.small,
    color: color.textMuted,
  },
});
