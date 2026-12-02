import type { LatLon, Shape } from "@shaperoute/shared-types";
import { useMemo, useState } from "react";
import {
  Image,
  type NativeScrollEvent,
  type NativeSyntheticEvent,
  ScrollView,
  StyleSheet,
  Text,
  View,
  type ViewStyle,
} from "react-native";
import { t } from "../i18n";

import { type Camera, lineCamera } from "../feed/feedMapPage";
import { useFeedMap } from "../feed/FeedMaps";
import { MAP_CREDIT } from "../feed/FeedPost";
import { turnedLine } from "../feed/turnedLine";
import { bearingOf } from "../map/turnedMap";
import { Ring } from "../nutrition/Ring";
import { ShapeGlyph } from "../route/ShapeGlyph";
import { segmentTrackFace } from "../screens/Segmented";
import {
  color,
  font,
  fontSize,
  fontWeight,
  glass,
  type GlassColors,
  type Palette,
  radius,
  route as routeLine,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { type GlassMode, useGlassMode } from "../ui/useGlassMode";
import { thumbSegments } from "./RouteThumb";
import { useTapNotSwipe } from "./useTapNotSwipe";

/** The ring of the «match» capsule and its line, in points. */
export const MATCH_RING = 14;
const MATCH_RING_STROKE = 3;

/** How tall the drawing is, for how wide: room for a figure taller than wide. */
const DRAWING_RATIO = 0.66;
/** The line of a drawing half a phone wide: thicker than in a row's thumb. */
const LINE_WIDTH = 3;
/** Clear around the line, on every side. */
const DRAWING_PAD = space.md;

/** The dots saying whether the drawing or the photo is shown. */
const DOT_SIDE = 5;

/**
 * How much of the drawing's height a shape's outline takes while its route
 * is not there (TASK-509): smaller than a route would be, a place kept.
 */
const OUTLINE_SHARE = 0.6;

/** How wide the outline of a shape is on a card `width` wide. */
export function cardOutlineSize(width: number): number {
  return Math.round(cardDrawingHeight(width) * OUTLINE_SHARE);
}

/** No line: nothing to lay a map under. */
const NO_LINE: LatLon[] = [];

/**
 * The edge of a card in `mode` (TASK-469 A4b, ADR-0383, «Capsula»), drawn
 * over the card so the drawing and the photo do not hide it: on the glass a
 * thin rim and a line of light on top; with «Increase Contrast» the strong
 * edge of the controls; with «Reduce Transparency» none, as before.
 */
export function cardEdge(
  mode: GlassMode,
  colors: GlassColors = glass,
  palette: Palette = color,
): ViewStyle {
  const edge = (of: string) => ({
    inset: true,
    offsetX: 0,
    offsetY: 0,
    blurRadius: 0,
    spreadDistance: 1,
    color: of,
  });
  if (mode === "glass") {
    return {
      boxShadow: [
        edge(colors.rim),
        { inset: true, offsetX: 0, offsetY: 1, blurRadius: 0, color: colors.rimTop },
      ],
    };
  }
  if (mode === "contrast") {
    return { boxShadow: [edge(palette.borderStrong)] };
  }
  return {};
}

/** How wide a card is when two stand side by side in `width`, `gap` apart. */
export function cardWidth(width: number, gap: number = space.md): number {
  return Math.max(0, Math.floor((width - gap) / 2));
}

/** How tall the drawing of a card `width` wide is. */
export function cardDrawingHeight(width: number): number {
  return Math.round(width * DRAWING_RATIO);
}

/**
 * What the map under a line is called among the pictures taken: by what it
 * frames, not by its route. An example drawn again keeps its id and may
 * change its line; the same streets are the same picture.
 */
export function framingName(camera: Camera | null): string {
  if (camera === null) {
    return "card";
  }
  const [lon, lat] = camera.center;
  return `card:${lat.toFixed(5)},${lon.toFixed(5)}@${camera.zoom.toFixed(2)}`;
}

/**
 * Whose the maps under the cards are, as their makers ask to be named
 * (`MAP_CREDIT`), in one line. A card is half a phone wide: written on each
 * picture, the credit would cover the names of its towns.
 */
/** "Maps: © OpenStreetMap · …", in the app's language. */
export const cardMapsCredit = (): string =>
  t("Maps: {credit}", { credit: MAP_CREDIT.replace("\n", " · ") });

/** The credit of the maps of a group of cards: once, beside the cards. */
export function CardMapsCredit() {
  return <Text style={styles.credit}>{cardMapsCredit()}</Text>;
}

/**
 * A photo's credit in two: who, then the licence, as the API writes it
 * ("© LBM1948 · CC BY-SA 4.0"). On a narrow card the first is shortened,
 * never the licence. The space between is the licence's margin: a space
 * at the end of a line is dropped.
 */
export function creditParts(credit: string): string[] {
  const at = credit.lastIndexOf(" · ");
  return at < 0 ? [credit] : [credit.slice(0, at + 2), credit.slice(at + 3)];
}

/** A photo on a card: where it is read from, and what is written on it. */
export type CardPhoto = {
  source: { uri: string; headers?: Record<string, string> };
  credit: string | null;
  onError?: () => void;
};

type Props = {
  /** How wide the card is: the drawing fills it. */
  width: number;
  /** The line to draw; null while there is none, as an example not drawn yet. */
  line: LatLon[] | null;
  /** The points of `line` reached without drawing: no segment ends there
   * (a shape drawn in pieces on the water, TASK-226). */
  gaps?: readonly number[];
  /**
   * The shape the route will draw, shown while there is no line (TASK-509):
   * its outline of the catalogue in grey, in the drawing's place. Without
   * it, or with a photo, the place stays empty as before.
   */
  outline?: Shape;
  /** "Star · 5.1 km". */
  title: string;
  /** Under the title: where it is, or where its drawing has got to. */
  detail?: string;
  /** How much it looks like the shape, from 0 to 1; shown as "97%". */
  match?: number;
  /** Lays the map of its streets under the line, as in «Feed» (TASK-174). */
  map?: boolean;
  /**
   * A town's photo, with the credit its licence asks for written small on
   * it (TASK-283): one swipe after the drawing, or alone on a card with no
   * line. `onError` when it cannot be shown.
   */
  photo?: CardPhoto;
  /**
   * How far the route's shape is turned, counterclockwise
   * (`RouteResult.rotation_deg`): the line and its map are turned the other
   * way, so the drawing reads upright (TASK-232). Without it, north up.
   */
  rotationDeg?: number | null;
  /**
   * Opens the route; without it the card is not a button. A tap opens it, a
   * swipe that ends over the card does not (TASK-196).
   */
  onPress?: () => void;
  /** What a screen reader says in place of the texts. */
  accessibilityLabel?: string;
};

/**
 * A route as a card of «Explore» (TASK-167, ADR-0135): the drawing first,
 * as wide as the card, then what it is and where. Two stand side by side.
 * The line is yellow, the route's colour; nothing else on the card is.
 * With `map`, under the line is the map of where it runs, towns named, once
 * its picture is taken (TASK-174): the pictures are those of «Feed»
 * (TASK-162), taken by its page. Who shows cards with `map` shows
 * `CardMapsCredit` beside them. A finger that slides over a card has not
 * touched it (TASK-196, `useTapNotSwipe`). A route whose shape is turned is
 * drawn turned back, as the map shows it once opened (TASK-232). With
 * `photo`, the drawing comes first and the photo a swipe after it, two dots
 * saying which is shown (TASK-350). The card has the large radius and no
 * border, its words under the drawing in the card's title style, and it
 * answers the finger through `Tap` (TASK-339, ADR-0293). A card whose route
 * is not there yet (being drawn, up next, not drawn) shows the `outline` of
 * its shape in grey — never yellow, which is a route's — so the card says
 * what is coming and is not a black box (TASK-509).
 */
export function RouteCard({
  width,
  line,
  gaps,
  outline,
  title,
  detail,
  match,
  map = false,
  photo,
  rotationDeg,
  onPress,
  accessibilityLabel,
}: Props) {
  const height = cardDrawingHeight(width);
  const mode = useGlassMode();
  const bearing = bearingOf(rotationDeg);
  const mapped = map && line !== null ? line : NO_LINE;
  const framing = useMemo(
    () => framingName(lineCamera(mapped, width, height, DRAWING_PAD, bearing)),
    [mapped, width, height, bearing],
  );
  const picture = useFeedMap(framing, mapped, width, height, DRAWING_PAD, bearing);
  const segments = useMemo(
    () =>
      line === null
        ? []
        : thumbSegments(turnedLine(line, bearing), width, height, DRAWING_PAD, gaps),
    [line, bearing, width, height, gaps],
  );
  const tap = useTapNotSwipe(onPress);
  const [page, setPage] = useState(0);
  const onPageScroll = ({ nativeEvent }: NativeSyntheticEvent<NativeScrollEvent>) =>
    setPage(Math.round(nativeEvent.contentOffset.x / Math.max(1, width)));
  const drawingPage = (
    <>
      {picture !== null && (
        <Image
          testID="route-card-map"
          style={StyleSheet.absoluteFill}
          source={{ uri: picture }}
          accessible={false}
        />
      )}
      {segments.map((s, i) => (
        <View
          key={i}
          style={[
            styles.segment,
            {
              left: s.left,
              top: s.top - LINE_WIDTH / 2,
              width: s.length + LINE_WIDTH / 2,
              transform: [{ rotate: `${s.angle}deg` }],
            },
          ]}
        />
      ))}
    </>
  );
  const photoPage = photo !== undefined && (
    <>
      <Image
        testID="route-card-photo"
        style={StyleSheet.absoluteFill}
        source={photo.source}
        resizeMode="cover"
        onError={photo.onError}
        accessible={false}
      />
      {photo.credit !== null && (
        <View style={styles.photoCredit} pointerEvents="none">
          <View style={[StyleSheet.absoluteFill, styles.photoCreditShade]} />
          {creditParts(photo.credit).map((part, i) => (
            <Text
              key={i}
              style={[
                styles.photoCreditText,
                i === 0 ? styles.photoCreditWho : styles.photoCreditLicence,
              ]}
              numberOfLines={1}
            >
              {part}
            </Text>
          ))}
        </View>
      )}
    </>
  );
  const body = (
    <>
      <View style={[styles.drawing, { width, height }]} testID="route-card-drawing">
        {photo !== undefined && line !== null ? (
          <>
            <ScrollView
              horizontal
              pagingEnabled
              bounces={false}
              nestedScrollEnabled
              showsHorizontalScrollIndicator={false}
              onScroll={onPageScroll}
              scrollEventThrottle={32}
              testID="route-card-pages"
            >
              {/* The touch is taken inside the pages, as in «Feed»: a card
                  taking it around them would stop them from sliding. */}
              <Tap
                style={{ width, height }}
                onPressIn={tap.onPressIn}
                onPress={tap.onPress}
                accessible={false}
                testID="route-card-first-page"
              >
                {drawingPage}
              </Tap>
              <Tap
                style={{ width, height }}
                onPressIn={tap.onPressIn}
                onPress={tap.onPress}
                accessible={false}
                testID="route-card-second-page"
              >
                {photoPage}
              </Tap>
            </ScrollView>
            <View style={styles.dots} pointerEvents="none" testID="route-card-dots">
              <View style={[StyleSheet.absoluteFill, styles.photoCreditShade]} />
              {[0, 1].map((i) => (
                <View
                  key={i}
                  style={[styles.dot, i !== page && styles.dotOff]}
                  testID={`route-card-dot-${i}`}
                />
              ))}
            </View>
          </>
        ) : photo !== undefined ? (
          photoPage
        ) : line === null && outline !== undefined ? (
          <View style={styles.outline} testID="route-card-outline">
            <ShapeGlyph
              shape={outline}
              size={cardOutlineSize(width)}
              tint={color.borderStrong}
            />
          </View>
        ) : (
          drawingPage
        )}
        {match !== undefined && (
          <View
            style={[styles.match, segmentTrackFace(mode)]}
            testID="route-card-match"
          >
            {/* How much it looks like the shape, as a ring that fills in the
            page's cyan (TASK-523 F1, the user's choice of 2026-12-02); the
            number beside it says it, the ring is a picture. */}
            <Ring
              size={MATCH_RING}
              stroke={MATCH_RING_STROKE}
              share={match}
              colour={color.section.explore}
              track={color.border}
              testID="route-card-match-ring"
            />
            <Text style={styles.matchText}>{`${Math.round(match * 100)}%`}</Text>
          </View>
        )}
      </View>
      <View style={styles.words}>
        <Text style={styles.title} numberOfLines={1}>
          {title}
        </Text>
        {detail !== undefined && (
          <Text style={styles.detail} numberOfLines={1}>
            {detail}
          </Text>
        )}
      </View>
      <View
        style={[StyleSheet.absoluteFill, styles.edge, cardEdge(mode)]}
        pointerEvents="none"
        testID="route-card-edge"
      />
    </>
  );
  if (onPress === undefined) {
    return (
      <View style={[styles.card, { width }]} testID="route-card">
        {body}
      </View>
    );
  }
  return (
    <Tap
      style={[styles.card, { width }]}
      onPressIn={tap.onPressIn}
      onPress={tap.onPress}
      testID="route-card"
      accessibilityRole="button"
      accessibilityLabel={accessibilityLabel}
    >
      {body}
    </Tap>
  );
}

const styles = StyleSheet.create({
  // A drawing or a photo at its face, no border (TASK-339); the radius of
  // the glass look's cards and its edge drawn over it (TASK-469 A4b).
  card: {
    borderRadius: radius.card,
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  drawing: {
    backgroundColor: color.map.background,
    overflow: "hidden",
  },
  segment: {
    position: "absolute",
    height: LINE_WIDTH,
    borderRadius: LINE_WIDTH / 2,
    backgroundColor: routeLine.color,
  },
  // The shape to come, in the middle of the drawing's place (TASK-509).
  outline: {
    position: "absolute",
    left: 0,
    right: 0,
    top: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
  },
  edge: {
    borderRadius: radius.card,
  },
  // Not yellow: that is the line's (docs/UI.md, «Il tema»). A capsule of
  // glass laid on the drawing (TASK-469 A4b): `segmentTrackFace`.
  match: {
    position: "absolute",
    top: space.sm,
    right: space.sm,
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
    paddingLeft: space.xs,
    paddingRight: space.sm,
    paddingVertical: space.xs / 2,
    borderRadius: radius.pill,
  },
  matchText: {
    color: color.text,
    fontSize: fontSize.detail,
    fontWeight: fontWeight.semibold,
  },
  credit: {
    color: color.textFaint,
    fontSize: fontSize.label,
    textAlign: "right",
  },
  // A photo's credit, small in its corner: on a dark shade in both tones,
  // so it reads on any photo (TASK-283).
  photoCredit: {
    position: "absolute",
    right: 0,
    bottom: 0,
    maxWidth: "100%",
    flexDirection: "row",
    paddingHorizontal: space.xs,
    paddingVertical: 1,
    borderTopLeftRadius: radius.sm / 2,
    overflow: "hidden",
  },
  photoCreditShade: {
    backgroundColor: color.scrim,
    opacity: 0.6,
  },
  photoCreditText: {
    color: color.onScrim,
    fontSize: fontSize.label,
  },
  photoCreditWho: {
    flexShrink: 1,
  },
  photoCreditLicence: {
    marginLeft: space.xs,
  },
  // Which page is shown: at the top, where a photo's credit is not, on the
  // credit's shade so it reads on any photo.
  dots: {
    position: "absolute",
    top: space.xs,
    alignSelf: "center",
    flexDirection: "row",
    gap: space.xs,
    padding: space.xs,
    borderRadius: radius.pill,
    overflow: "hidden",
  },
  dot: {
    width: DOT_SIDE,
    height: DOT_SIDE,
    borderRadius: DOT_SIDE / 2,
    backgroundColor: color.onScrim,
  },
  dotOff: {
    opacity: 0.4,
  },
  words: {
    gap: 2,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  title: {
    ...font.cardTitle,
    color: color.text,
  },
  // The detail keeps the smaller size: half a phone wide, "Best Views ·
  // 8.1 km" would not fit a size up.
  detail: {
    ...font.detail,
    color: color.textMuted,
  },
});
