import type { SkiSeason as Season } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { EndSquare } from "../activities/EndHero";
import { seasonOf } from "../api/skiSeason";
import { t } from "../i18n";
import { durationText } from "../route/runTime";
import { Tile } from "../screens/RunPanel";
import { speedOf } from "../screens/SnowFinishCard";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { CountUp } from "../nutrition/CountUp";
import { color, font, fontSize, fontWeight, space } from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { HeroCard } from "../ui/HeroCard";
import { inUnits } from "../units/format";
import { speedUnit } from "../units/runFormat";
import { useUnits } from "../units/useUnits";

type Props = {
  /** Today, on the phone's clock: the tests give theirs. */
  today?: Date;
};

/**
 * The season at the top of «Days» (TASK-429 part C, ADR-0357): the metres
 * skied down in large, then the days, the kilometres of the descents, the
 * descents, the lifts, the top speed and the time on the move, from the
 * parts the phone sent with each day (GET /me/ski-season). A day saved
 * before them counts as a day only. Nothing until the API has answered, and
 * nothing in a season without a day. In the ice blue of the snow (TASK-523
 * part G5, ADR-0417): the metres in its hero card, counting up, with the
 * sign of skiing in a square; the other numbers under a veil of it.
 */
export function SkiSeason({ today = new Date() }: Props) {
  const { skiSeasonOf } = useDrawingsDoor();
  const units = useUnits();
  const { from, to, years } = seasonOf(today);
  const [season, setSeason] = useState<Season | null>(null);
  useEffect(() => {
    if (skiSeasonOf === undefined) {
      return;
    }
    let live = true;
    void skiSeasonOf(from, to).then((answer) => {
      if (live) {
        setSeason(answer);
      }
    });
    return () => {
      live = false;
    };
  }, [from, skiSeasonOf, to]);
  if (season === null || season.days === 0) {
    return null;
  }
  const colour = color.sport.snow;
  const vertical = Math.round(season.vertical_m);
  return (
    <View style={styles.season} testID="ski-season">
      <Cascade index={0}>
        <HeroCard colour={colour} testID="ski-season-hero">
          <View style={styles.head}>
            <EndSquare colour={colour} activity="skiing" testID="ski-season-square" />
            <Text style={styles.title} accessibilityRole="header">
              {t("Season {years}", { years })}
            </Text>
          </View>
          <View
            accessible
            accessibilityLabel={`${vertical.toLocaleString()} m · ${t("Vertical this season")}`}
            style={styles.words}
          >
            <View style={styles.hero}>
              <CountUp
                value={vertical}
                format={(value) => value.toLocaleString()}
                style={styles.big}
                testID="ski-season-vertical"
              />
              <Text style={styles.unit}>m</Text>
            </View>
            <Text style={styles.heroLabel}>{t("Vertical this season")}</Text>
          </View>
        </HeroCard>
      </Cascade>
      <Cascade index={1} style={styles.grid}>
        <View style={styles.tiles}>
          <Tile veil={colour} label={t("Days@@ski")} value={String(season.days)} />
          <Tile
            veil={colour}
            label={t("Distance")}
            value={String(Math.round(inUnits(season.skied_m, units)))}
            unit={units}
          />
          <Tile veil={colour} label={t("Descents")} value={String(season.descents)} />
        </View>
        <View style={styles.tiles}>
          <Tile veil={colour} label={t("Lifts")} value={String(season.lifts)} />
          <Tile
            veil={colour}
            label={t("Top speed")}
            value={speedOf(season.top_mps, units)}
            unit={speedUnit(units)}
          />
          <Tile
            veil={colour}
            label={t("On snow")}
            value={durationText(season.moving_s)}
          />
        </View>
      </Cascade>
    </View>
  );
}

const styles = StyleSheet.create({
  season: {
    gap: space.md,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    ...font.label,
    flexShrink: 1,
    color: color.textMuted,
  },
  words: {
    gap: space.xs,
  },
  hero: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.xs,
  },
  // As the number of the end of an activity (`EndHero`): read at arm's
  // length, bold, its figures all as wide.
  big: {
    color: color.text,
    fontSize: fontSize.display + space.md,
    fontWeight: fontWeight.bold,
    letterSpacing: font.display.letterSpacing,
    fontVariant: ["tabular-nums"],
  },
  unit: {
    color: color.textMuted,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.semibold,
  },
  heroLabel: {
    ...font.body,
    color: color.textMuted,
  },
  grid: {
    gap: space.sm,
  },
  tiles: {
    flexDirection: "row",
    gap: space.sm,
  },
});
