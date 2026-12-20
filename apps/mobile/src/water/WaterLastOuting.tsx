import type { LatLon, SportOuting } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import {
  type ImageSourcePropType,
  type LayoutChangeEvent,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { fetchActivity } from "../api/activities";
import { RouteThumb } from "../explore/RouteThumb";
import { t } from "../i18n";
import { outingHeading } from "../sportmode/outingText";
import { SportIcon } from "../sportSigns/SportIcon";
import { useFollowsDoor } from "../social/followsDoor";
import { color, font, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { inkOn, tintOver } from "../ui/tint";
import type { Units } from "../units/units";
import { waterTileValue } from "./waterOutings";
import type { WaterSport } from "./waterSport";
import type { WaterTile } from "./waterTodayLayout";

/**
 * «Last outing» of «Today» on the water (TASK-533 part C3; the sketch the
 * user approved on 2026-12-05): its day and place, its track small, and
 * four coloured tiles, one colour for each number, as the iPhone's
 * «Fitness». A long press on a tile chooses another number, as a widget of
 * the flight screen.
 */

/** The signs of the numbers: Lucide, already in the app (`assets/ui/icons`);
 * the waves have the surf's own sign. */
const TILE_ICONS: Readonly<Record<Exclude<WaterTile, "waves">, ImageSourcePropType>> = {
  longestWave: require("../../assets/ui/icons/ruler.png"),
  topSpeed: require("../../assets/ui/icons/wind.png"),
  distance: require("../../assets/ui/icons/map.png"),
  time: require("../../assets/ui/icons/history.png"),
  avgSpeed: require("../../assets/ui/icons/spline.png"),
};

/** A number's name, as the end of the outing writes it. */
export function tileName(tile: WaterTile): string {
  switch (tile) {
    case "waves":
      return t("Waves");
    case "longestWave":
      return t("Longest wave");
    case "topSpeed":
      return t("Top speed");
    case "distance":
      return t("Distance");
    case "time":
      return t("Time");
    case "avgSpeed":
      return t("Avg speed");
  }
}

/**
 * A number's colour, the same wherever it shows (tile, best, chart): hues
 * the app already has, never the route's yellow, never the only sign (each
 * has its name and its sign).
 */
export function tileColour(tile: WaterTile): string {
  switch (tile) {
    case "waves":
      return color.runDay;
    case "longestWave":
      return color.food;
    case "topSpeed":
      return color.muscle;
    case "distance":
      return color.protein;
    case "time":
      return color.weather.sun;
    case "avgSpeed":
      return color.carbs;
  }
}

/** A number's sign, in `tint`. */
export function TileSign({
  tile,
  tint,
  size,
}: {
  tile: WaterTile;
  tint: string;
  size: number;
}) {
  return tile === "waves" ? (
    <SportIcon activity="surfing" size={size} tint={tint} />
  ) : (
    <SportIcon source={TILE_ICONS[tile]} size={size} tint={tint} />
  );
}

/** At most `max` points of `line`, its ends kept: a small picture of a
 * long outing needs no thousand Views. */
export function thinLine(line: readonly LatLon[], max: number): LatLon[] {
  if (line.length <= max || max < 2) {
    return [...line];
  }
  const step = (line.length - 1) / (max - 1);
  return Array.from({ length: max }, (_, i) => line[Math.round(i * step)]);
}

/** How many points the small track has at most. */
export const THUMB_POINTS = 160;

/** The outing's track, asked of the API once for each outing; null until it
 * comes, signed out, or when the API said no. */
export function useOutingTrack(id: string, fetchFn?: typeof fetch): LatLon[] | null {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [track, setTrack] = useState<{ id: string; line: LatLon[] } | null>(null);
  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchActivity(apiUrl, token, id, { fetchFn }).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setTrack({ id, line: thinLine(outcome.value.track, THUMB_POINTS) });
      }
    });
    return () => {
      live = false;
    };
  }, [apiUrl, token, id, fetchFn]);
  return track !== null && track.id === id ? track.line : null;
}

/** The small track's height. */
export const THUMB_HEIGHT = 92;

type Props = {
  outing: SportOuting;
  sport: WaterSport;
  units: Units;
  tiles: readonly WaterTile[];
  /** A long press on the tile at `index`. */
  onChooseTile: (index: number) => void;
  fetchFn?: typeof fetch;
};

export function WaterLastOuting({
  outing,
  sport,
  units,
  tiles,
  onChooseTile,
  fetchFn,
}: Props) {
  const track = useOutingTrack(outing.id, fetchFn);
  const [width, setWidth] = useState(0);
  return (
    <View style={styles.card} testID="water-last">
      <View style={styles.head}>
        <Text style={styles.cardTitle} accessibilityRole="header">
          {t("Last outing")}
        </Text>
        <Text style={styles.muted} numberOfLines={1}>
          {outingHeading(outing)}
        </Text>
      </View>
      <View
        style={styles.thumbBox}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        testID="water-last-box"
      >
        {track !== null && track.length > 1 && width > 0 && (
          <View testID="water-last-track">
            <RouteThumb line={track} width={width} height={THUMB_HEIGHT} />
          </View>
        )}
      </View>
      <View style={styles.grid}>
        {tiles.map((tile, index) => {
          const colour = tileColour(tile);
          const name = tileName(tile);
          const value = waterTileValue(tile, outing, sport, units) ?? "–";
          return (
            <Tap
              key={tile}
              style={[
                styles.tile,
                { backgroundColor: tintOver(colour, color.surface) },
              ]}
              onLongPress={() => onChooseTile(index)}
              accessibilityLabel={`${name}, ${value}`}
              accessibilityHint={t("Long press to choose another number")}
              accessibilityActions={[
                { name: "longpress", label: t("Choose another number") },
              ]}
              onAccessibilityAction={() => onChooseTile(index)}
              testID={`water-tile-${tile}`}
            >
              <TileSign tile={tile} tint={colour} size={fontSize.body} />
              <Text
                style={[styles.value, { color: inkOn(colour, color.text) }]}
                numberOfLines={1}
              >
                {value}
              </Text>
              <Text style={styles.tileName} numberOfLines={1}>
                {name}
              </Text>
            </Tap>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "baseline",
    justifyContent: "space-between",
    gap: space.sm,
  },
  cardTitle: {
    ...font.cardTitle,
    color: color.text,
  },
  muted: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  thumbBox: {
    height: THUMB_HEIGHT,
    borderRadius: radius.sm,
    backgroundColor: color.map.background,
    overflow: "hidden",
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // Two to a row: the card's width less the gap, halved.
  tile: {
    flexBasis: "47%",
    flexGrow: 1,
    gap: 2,
    padding: space.md,
    borderRadius: radius.md,
  },
  value: {
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    marginTop: space.xs,
  },
  tileName: {
    ...font.small,
    color: color.textMuted,
  },
});
