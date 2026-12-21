import {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  useSyncExternalStore,
} from "react";
import {
  type AccessibilityActionEvent,
  Animated,
  type LayoutRectangle,
  PanResponder,
  Pressable,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { appHeart, maxHeartRate, subscribeHeart, zonesOf } from "../body/heartZones";
import { useBody } from "../body/useBody";
import { selectionFeel } from "../haptics/haptics";
import { t } from "../i18n";
import type { RouteProgress, RunNumbers } from "../screens/RunPanel";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  runTileFaceOf,
  space,
  tracking,
} from "../theme/tokens";
import { useReduceMotion } from "../ui/useReduceMotion";
import { NAUTICAL_MILES_UNIT } from "../water/waterUnits";
import { zoneOf } from "../watch/WatchHeart";
import {
  moveTile,
  nextSize,
  recolorTile,
  removeTile,
  resizeTile,
  SWATCH_NAMES,
  swatchAt,
  type TileKind,
  type TileLayout,
  type TileSize,
} from "./tiles";
import { kindName, tileValue } from "./tileValues";

/**
 * The tiles of the run's «Data» page (TASK-528, ADR-0424): dark glass in
 * the colours of the theme, two to a row when small, a row when medium, a
 * row and tall when large. Held, they start to edit, as the widgets of
 * iOS: they wobble, each has a «−» to take it away, a touch chooses one
 * for `RunTileEditor`, and a finger drags one to its new place. Every
 * change has its VoiceOver action too. A tile with nothing to show (the
 * heart rate without a watch, the route without a route) is shown only
 * while editing.
 */

type Props = {
  layout: TileLayout;
  onChange: (layout: TileLayout) => void;
  numbers: RunNumbers;
  bpm: number | null;
  route?: RouteProgress;
  editing: boolean;
  onEdit: (on: boolean) => void;
  /** The tile chosen while editing, by its place. */
  selected: number | null;
  onSelect: (index: number | null) => void;
  /** A tile is being dragged: the page's scroll holds still meanwhile. */
  onDragging?: (on: boolean) => void;
};

/** How far a finger moves before a held tile is dragged, in points. */
const DRAG_FROM = 6;
const NO_DRAGGING = () => {};
/** How far in from the page the grid is while editing, in points. */
const EDIT_INSET = space.sm;
/** How long a tile is held to start editing, in milliseconds. */
export const HOLD_TO_EDIT_MS = 450;

export function RunTiles({
  layout,
  onChange,
  numbers,
  bpm,
  route,
  editing,
  onEdit,
  selected,
  onSelect,
  onDragging = NO_DRAGGING,
}: Props) {
  const [width, setWidth] = useState(0);
  // Where each tile is in the grid, by its place: where a dragged one lands.
  const frames = useRef<(LayoutRectangle | undefined)[]>([]);
  // Editing, the grid is drawn a little in from the page's edges, so the
  // «−» of each tile, out of its corner as on iOS, is not cut.
  const inner = width - (editing ? 2 * EDIT_INSET : 0);
  const half = width > 0 ? (inner - space.sm) / 2 : undefined;
  const zone = useHeartZone(bpm);

  const onFrame = useCallback((index: number, frame: LayoutRectangle) => {
    frames.current[index] = frame;
  }, []);
  // The tile at `from` let go at `x`, `y` of the grid: it takes the place
  // of the tile there. The same function while the layout is the same, so
  // a tile's drag is not made anew by the clock's tick.
  const onDrop = useCallback(
    (from: number, x: number, y: number) => {
      const found = frames.current.findIndex(
        (frame) =>
          frame !== undefined &&
          x >= frame.x &&
          x <= frame.x + frame.width &&
          y >= frame.y &&
          y <= frame.y + frame.height,
      );
      if (found !== -1 && found !== from && found < layout.tiles.length) {
        selectionFeel();
        onSelect(found);
        onChange(moveTile(layout, from, found));
      }
    },
    [layout, onChange, onSelect],
  );

  return (
    <View
      style={[styles.grid, editing && styles.gridEditing]}
      testID="run-tiles"
      onLayout={(event) => setWidth(event.nativeEvent.layout.width)}
    >
      {layout.tiles.map((tile, index) => {
        const value = tileValue(tile.kind, numbers, bpm, route);
        if (value === null && !editing) {
          return null;
        }
        return (
          <TileView
            key={tile.kind}
            index={index}
            kind={tile.kind}
            name={kindName(tile.kind, numbers)}
            size={tile.size}
            width={tile.size === "small" ? half : width > 0 ? inner : undefined}
            value={value}
            zone={tile.kind === "heart" ? zone : null}
            route={tile.kind === "route" ? route : undefined}
            face={runTileFaceOf(swatchAt(layout, index))}
            editing={editing}
            chosen={selected === index}
            onFrame={onFrame}
            onHold={() => {
              selectionFeel();
              onEdit(true);
              onSelect(index);
            }}
            onPress={() => onSelect(selected === index ? null : index)}
            onRemove={() => {
              onSelect(null);
              onChange(removeTile(layout, index));
            }}
            onDrop={onDrop}
            onDragging={onDragging}
            onAction={(name) => {
              if (name === "earlier") {
                onChange(moveTile(layout, index, index - 1));
              } else if (name === "later") {
                onChange(moveTile(layout, index, index + 1));
              } else if (name === "size") {
                onChange(resizeTile(layout, index, nextSize(tile.size)));
              } else if (name === "color") {
                const now = SWATCH_NAMES.indexOf(swatchAt(layout, index));
                const next = SWATCH_NAMES[(now + 1) % SWATCH_NAMES.length];
                onChange(recolorTile(layout, index, next));
              } else if (name === "remove") {
                onChange(removeTile(layout, index));
              }
            }}
          />
        );
      })}
    </View>
  );
}

/** The zone of the heart rate, when «Heart rate zones» has them. */
function useHeartZone(bpm: number | null): number | null {
  const heart = useSyncExternalStore(subscribeHeart, appHeart);
  const body = useBody();
  if (bpm === null) {
    return null;
  }
  const max = maxHeartRate(heart, body, new Date().getFullYear());
  return max === null ? null : (zoneOf(bpm, zonesOf(max.bpm, heart))?.number ?? null);
}

type TileProps = {
  /** Its place in the layout. */
  index: number;
  kind: TileKind;
  /** Its name, as «Add» says it. */
  name: string;
  size: TileSize;
  width: number | undefined;
  value: ReturnType<typeof tileValue>;
  zone: number | null;
  route: RouteProgress | undefined;
  face: ReturnType<typeof runTileFaceOf>;
  editing: boolean;
  chosen: boolean;
  onFrame: (index: number, frame: LayoutRectangle) => void;
  onHold: () => void;
  onPress: () => void;
  onRemove: () => void;
  /** Let go at `x`, `y` of the grid after a drag. */
  onDrop: (index: number, x: number, y: number) => void;
  onAction: (name: string) => void;
  onDragging: (on: boolean) => void;
};

function TileView({
  index,
  kind,
  name,
  size,
  width,
  value,
  zone,
  route,
  face,
  editing,
  chosen,
  onFrame,
  onHold,
  onPress,
  onRemove,
  onDrop,
  onAction,
  onDragging,
}: TileProps) {
  const reduce = useReduceMotion();
  const [frame, setFrame] = useState<LayoutRectangle | null>(null);
  const [drag] = useState(() => new Animated.ValueXY());
  const [wobble] = useState(() => new Animated.Value(0));
  const [dragging, setDragging] = useState(false);
  // The hold that starts editing: the finger lifted after it is not a tap
  // that would choose the tile again, or let it go.
  const held = useRef(false);

  // Editing, the tiles wobble as iOS's do; not with «Reduce Motion».
  useEffect(() => {
    if (!editing || reduce) {
      wobble.setValue(0);
      return;
    }
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(wobble, { toValue: 1, duration: 130, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: -1, duration: 260, useNativeDriver: true }),
        Animated.timing(wobble, { toValue: 0, duration: 130, useNativeDriver: true }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [editing, reduce, wobble]);

  const pan = useMemo(
    () =>
      PanResponder.create({
        onMoveShouldSetPanResponder: (_event, { dx, dy }) =>
          editing && Math.hypot(dx, dy) > DRAG_FROM,
        onPanResponderGrant: () => {
          setDragging(true);
          onDragging(true);
        },
        onPanResponderMove: Animated.event([null, { dx: drag.x, dy: drag.y }], {
          useNativeDriver: false,
        }),
        onPanResponderRelease: (_event, { dx, dy }) => {
          setDragging(false);
          onDragging(false);
          drag.setValue({ x: 0, y: 0 });
          if (frame !== null) {
            onDrop(
              index,
              frame.x + frame.width / 2 + dx,
              frame.y + frame.height / 2 + dy,
            );
          }
        },
        onPanResponderTerminate: () => {
          setDragging(false);
          onDragging(false);
          drag.setValue({ x: 0, y: 0 });
        },
        // A drag under way is not given to the page's swipe or its scroll.
        onPanResponderTerminationRequest: () => false,
      }),
    [drag, editing, frame, index, onDrop, onDragging],
  );

  const rotate = wobble.interpolate({
    inputRange: [-1, 1],
    outputRange: ["-1.2deg", "1.2deg"],
  });
  const large = size === "large";
  const spoken = value?.spoken ?? t("{name}: nothing yet", { name });

  return (
    <Animated.View
      onLayout={(event) => {
        setFrame(event.nativeEvent.layout);
        onFrame(index, event.nativeEvent.layout);
      }}
      style={[
        styles.place,
        { width },
        dragging && styles.lifted,
        { transform: [{ translateX: drag.x }, { translateY: drag.y }] },
      ]}
      {...pan.panHandlers}
    >
      {/* The wobble on its own view: it runs on the native side, the drag
          follows the finger on the JS side. */}
      <Animated.View style={{ transform: [{ rotate }] }}>
        <Pressable
          testID={`run-tile-${kind}`}
          onLongPress={
            editing
              ? undefined
              : () => {
                  held.current = true;
                  onHold();
                }
          }
          delayLongPress={HOLD_TO_EDIT_MS}
          onPressIn={() => {
            held.current = false;
          }}
          onPress={
            editing
              ? () => {
                  if (held.current) {
                    held.current = false;
                    return;
                  }
                  onPress();
                }
              : undefined
          }
          accessibilityRole={editing ? "button" : undefined}
          accessibilityState={editing ? { selected: chosen } : undefined}
          accessibilityLabel={spoken}
          accessibilityHint={editing ? undefined : t("Hold to edit the tiles.")}
          accessibilityActions={
            editing
              ? [
                  { name: "earlier", label: t("Move up") },
                  { name: "later", label: t("Move down") },
                  { name: "size", label: t("Size") },
                  { name: "color", label: t("Color") },
                  { name: "remove", label: t("Remove") },
                ]
              : [{ name: "longpress", label: t("Edit tiles") }]
          }
          onAccessibilityAction={(event: AccessibilityActionEvent) => {
            const name = event.nativeEvent.actionName;
            if (name === "longpress") {
              onHold();
            } else {
              onAction(name);
            }
          }}
          style={[
            styles.tile,
            large && styles.tileLarge,
            {
              backgroundColor: face.fill,
              borderColor: chosen ? face.value : face.rim,
              borderTopColor: chosen ? face.value : face.rimTop,
            },
            chosen && styles.chosen,
          ]}
        >
          <Text style={[styles.label, { color: face.label }]} numberOfLines={1}>
            {kind === "heart" && zone !== null
              ? t("Heart rate · zone {n}", { n: String(zone) })
              : (value?.label ?? name)}
          </Text>
          {kind === "route" && route !== undefined && (
            <View style={styles.bar}>
              <View
                testID="route-done"
                style={[
                  styles.done,
                  {
                    width: `${Math.round(route.done * 100)}%`,
                    backgroundColor: face.label,
                  },
                ]}
              />
            </View>
          )}
          <View style={styles.valueRow}>
            <Text
              style={[
                styles.value,
                size === "medium" && styles.valueMedium,
                large && styles.valueLarge,
                kind === "route" && styles.valueRoute,
                { color: face.value },
              ]}
              numberOfLines={1}
              adjustsFontSizeToFit
            >
              {value?.value ?? "–"}
            </Text>
            {value?.unit !== undefined && !(large && kind === "distance") && (
              <Text style={[styles.unit, { color: face.label }]}>{value.unit}</Text>
            )}
          </View>
          {large && kind === "distance" && value !== null && (
            <Text style={[styles.unitLine, { color: face.label }]}>
              {/* Under sail in nautical miles (TASK-533 part B2b). */}
              {value.unit === NAUTICAL_MILES_UNIT
                ? NAUTICAL_MILES_UNIT
                : value.unit === "mi"
                  ? t("miles")
                  : t("kilometres")}
            </Text>
          )}
        </Pressable>
      </Animated.View>
      {editing && (
        <Pressable
          onPress={onRemove}
          style={styles.remove}
          hitSlop={space.md}
          accessibilityRole="button"
          accessibilityLabel={t("Remove {name}", { name })}
          testID={`run-tile-remove-${kind}`}
          importantForAccessibility="no-hide-descendants"
          accessibilityElementsHidden
        >
          <Text style={styles.removeMark}>−</Text>
        </Pressable>
      )}
    </Animated.View>
  );
}

const styles = StyleSheet.create({
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  gridEditing: {
    padding: EDIT_INSET,
  },
  place: {
    minHeight: MIN_TAP_SIZE,
  },
  lifted: {
    zIndex: 1,
    opacity: 0.9,
  },
  tile: {
    gap: space.xs,
    paddingVertical: space.md,
    paddingHorizontal: space.lg,
    borderRadius: radius.xl,
    borderWidth: 1,
  },
  tileLarge: {
    paddingVertical: space.lg,
    borderRadius: radius.card,
  },
  chosen: {
    borderWidth: 2,
  },
  label: {
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: tracking.label,
    textTransform: "uppercase",
  },
  valueRow: {
    flexDirection: "row",
    alignItems: "baseline",
    gap: space.xs,
  },
  value: {
    flexShrink: 1,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
  },
  valueMedium: {
    fontSize: fontSize.display,
    letterSpacing: tracking.title,
  },
  valueLarge: {
    fontSize: fontSize.hero,
    letterSpacing: tracking.display,
  },
  valueRoute: {
    fontSize: fontSize.heading,
  },
  unit: {
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  unitLine: {
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  bar: {
    height: space.xs,
    borderRadius: radius.pill,
    backgroundColor: color.scrim,
    overflow: "hidden",
  },
  done: {
    height: space.xs,
    borderRadius: radius.pill,
  },
  remove: {
    position: "absolute",
    top: -space.sm,
    left: -space.sm,
    width: space.xl,
    height: space.xl,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.onScrim,
  },
  removeMark: {
    color: color.scrim,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
    lineHeight: fontSize.heading,
  },
});
