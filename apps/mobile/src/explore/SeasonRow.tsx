import type { Activity, LatLon } from "@shaperoute/shared-types";
import { type ReactElement, useEffect, useMemo, useState } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";

import type { DrawAgainDoor } from "../feed/drawAgainDoor";
import { t } from "../i18n";
import { shapeWord } from "../i18n/shapeNames";
import { ShapeGlyph } from "../route/ShapeGlyph";
import { color, fontSize, radius, space } from "../theme/tokens";
import { SectionHeader } from "../ui/SectionHeader";
import { Tap } from "../ui/Tap";
import { CARD_SHARE } from "./RecommendedRow";
import type { RecommendedRoute } from "./recommendedRoutes";
import { fetchSeason } from "./seasonRoutes";
import { seasonToday } from "./seasonClock";
import { type Day, shownOn, untilLabel } from "./seasons";

/** How far «Draw it near me» draws the season's shape. */
export const SEASON_DRAW_M = 5000;

type Props = {
  apiUrl: string | null;
  /** Where the routes start near: the start, or the city chosen. */
  near: LatLon | null;
  /** How wide the page is between its margins. */
  width: number;
  /** The card of a route, as the page's other routes have it. */
  card: (route: RecommendedRoute, width: number) => ReactElement;
  activity?: Activity;
  /** The day shown: the phone's today when left out (a test passes one). */
  today?: Day;
  /** The app's door to «Draw» (`useDrawAgainOf`); without it, no
   * «Draw it near me». */
  drawAgainDoor?: DrawAgainDoor;
  fetchFn?: typeof fetch;
  apiKeyValue?: string | null;
};

const NO_DOOR: DrawAgainDoor = () => undefined;

const NO_ROUTES: RecommendedRoute[] = [];

/**
 * The shapes of the season at the top of «Explore» (TASK-595, ADR-0461):
 * the season of the day, or the shape of the week, with its last day; the
 * catalogue's routes of its shapes near the point, and «Draw it near me»,
 * which chooses its first shape in «Draw» as the card of a route does.
 * Not a contest: no winners, prizes or counts. Nothing without a point.
 */
export function SeasonRow({
  apiUrl,
  near,
  width,
  card,
  activity = "running",
  today,
  drawAgainDoor = NO_DOOR,
  fetchFn,
  apiKeyValue,
}: Props) {
  const day = useMemo(() => today ?? seasonToday(), [today]);
  const lat = near?.[0];
  const lon = near?.[1];
  const shown = useMemo(
    () => shownOn(day, lat === undefined || lon === undefined ? null : [lat, lon]),
    [day, lat, lon],
  );
  // As one text: the same figures do not ask again.
  const figures = [...shown.shapes, ...shown.words].join(",");
  const key =
    apiUrl === null || lat === undefined || lon === undefined
      ? null
      : `${apiUrl} ${lat},${lon} ${shown.id} ${activity}`;
  // The routes of one point and season: another shows none until its own.
  const [row, setRow] = useState<{ key: string; routes: RecommendedRoute[] } | null>(
    null,
  );

  useEffect(() => {
    if (key === null || apiUrl === null || lat === undefined || lon === undefined) {
      return;
    }
    const controller = new AbortController();
    void fetchSeason(apiUrl, [lat, lon], figures.split(","), {
      fetchFn,
      signal: controller.signal,
      activity,
      ...(apiKeyValue !== undefined && { key: apiKeyValue }),
    }).then((routes) => {
      if (!controller.signal.aborted) {
        setRow({ key, routes });
      }
    });
    return () => controller.abort();
  }, [key, apiUrl, lat, lon, figures, fetchFn, activity, apiKeyValue]);

  const firstShape = shown.shapes[0];
  const drawIt =
    firstShape === undefined
      ? undefined
      : drawAgainDoor({
          shape: firstShape,
          word: null,
          style: null,
          distance_m: SEASON_DRAW_M,
        });

  if (key === null) {
    return null;
  }
  const routes = row !== null && row.key === key ? row.routes : NO_ROUTES;
  if (routes.length === 0 && drawIt === undefined) {
    return null;
  }
  const cardWidth = Math.round(width * CARD_SHARE);
  return (
    <View style={styles.section} testID="season-row">
      <SectionHeader
        title={t(shown.title)}
        colour={color.section.explore}
        trailing={<Text style={styles.until}>{untilLabel(shown.until)}</Text>}
      />
      <Text style={styles.line}>{t(shown.line)}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false}>
        <View style={styles.row}>
          {routes.map((route) => card(route, cardWidth))}
          {drawIt !== undefined && firstShape !== undefined && (
            <Tap
              style={[styles.draw, { width: cardWidth }]}
              onPress={drawIt}
              accessibilityRole="button"
              accessibilityLabel={`${t("Draw it near me")}, ${shapeWord(firstShape)}`}
              testID="season-draw"
            >
              <ShapeGlyph shape={firstShape} size={48} tint={color.section.explore} />
              <Text style={styles.drawText}>{t("Draw it near me")}</Text>
            </Tap>
          )}
        </View>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space.sm,
  },
  until: {
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
  line: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  row: {
    flexDirection: "row",
    gap: space.md,
  },
  draw: {
    minHeight: 120,
    borderRadius: radius.card,
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    padding: space.md,
  },
  drawText: {
    color: color.text,
    fontSize: fontSize.body,
    textAlign: "center",
  },
});
