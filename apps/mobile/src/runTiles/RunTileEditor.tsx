import { Pressable, ScrollView, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import type { RunNumbers } from "../screens/RunPanel";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  runTileSwatch,
  type RunTileTheme,
  runTileThemes,
  space,
} from "../theme/tokens";
import {
  addTile,
  defaultLayout,
  missingKinds,
  recolorTile,
  removeTile,
  resizeTile,
  SWATCH_NAMES,
  setTheme,
  swatchAt,
  THEME_NAMES,
  TILE_SIZES,
  type TileLayout,
  type TileSize,
  type TileSport,
} from "./tiles";
import { kindName } from "./tileValues";

/**
 * The tools over the tiles while they are edited (TASK-528, ADR-0424):
 * «Done», the themes, the size and the colour of the tile chosen, and the
 * tiles to add. Everything is kept as it changes.
 */

type Props = {
  layout: TileLayout;
  onChange: (layout: TileLayout) => void;
  has: TileSport;
  numbers: RunNumbers;
  selected: number | null;
  onSelect: (index: number | null) => void;
  onDone: () => void;
};

const THEME_LABELS: Record<RunTileTheme, () => string> = {
  aurora: () => t("Aurora"),
  sunset: () => t("Sunset"),
  ocean: () => t("Ocean"),
  lime: () => t("Lime"),
  mono: () => t("Mono"),
};

const SIZE_LABELS: Record<TileSize, () => string> = {
  small: () => t("Small tile"),
  medium: () => t("Medium tile"),
  large: () => t("Large tile"),
};

export function RunTileEditor({
  layout,
  onChange,
  has,
  numbers,
  selected,
  onSelect,
  onDone,
}: Props) {
  const tile = selected === null ? undefined : layout.tiles[selected];
  const missing = missingKinds(layout, has);
  return (
    <View style={styles.editor} testID="run-tile-editor">
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Edit tiles")}
        </Text>
        <Pressable
          onPress={() => {
            onSelect(null);
            onChange(defaultLayout(has));
          }}
          style={styles.headButton}
          accessibilityRole="button"
        >
          <Text style={styles.reset}>{t("Reset")}</Text>
        </Pressable>
        <Pressable
          onPress={onDone}
          style={[styles.headButton, styles.done]}
          accessibilityRole="button"
          testID="run-tiles-done"
        >
          <Text style={styles.doneText}>{t("Done")}</Text>
        </Pressable>
      </View>
      <Text style={styles.hint}>
        {t("Drag a tile to move it. Tap it to change its size and color.")}
      </Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.row}
      >
        {THEME_NAMES.map((theme) => {
          const on = layout.theme === theme;
          return (
            <Pressable
              key={theme}
              onPress={() => onChange(setTheme(layout, theme))}
              style={[styles.chip, on && styles.chipOn]}
              accessibilityRole="button"
              accessibilityState={{ selected: on }}
              testID={`run-tiles-theme-${theme}`}
            >
              <View style={styles.dots}>
                {runTileThemes[theme].slice(0, 3).map((swatch, at) => (
                  <View
                    key={`${swatch}${at}`}
                    style={[styles.dot, { backgroundColor: runTileSwatch[swatch] }]}
                  />
                ))}
              </View>
              <Text style={styles.chipText}>{THEME_LABELS[theme]()}</Text>
            </Pressable>
          );
        })}
      </ScrollView>

      {tile !== undefined && selected !== null && (
        <View style={styles.chosen} testID="run-tile-chosen">
          <Text style={styles.section}>{kindName(tile.kind, numbers)}</Text>
          <View style={styles.row}>
            {TILE_SIZES.map((size) => {
              const on = tile.size === size;
              return (
                <Pressable
                  key={size}
                  onPress={() => onChange(resizeTile(layout, selected, size))}
                  style={[styles.chip, on && styles.chipOn]}
                  accessibilityRole="button"
                  accessibilityState={{ selected: on }}
                  testID={`run-tile-size-${size}`}
                >
                  <Text style={styles.chipText}>{SIZE_LABELS[size]()}</Text>
                </Pressable>
              );
            })}
          </View>
          <View style={styles.swatches}>
            {SWATCH_NAMES.map((swatch) => {
              const on = swatchAt(layout, selected) === swatch;
              return (
                <Pressable
                  key={swatch}
                  onPress={() => onChange(recolorTile(layout, selected, swatch))}
                  style={[
                    styles.swatch,
                    { backgroundColor: runTileSwatch[swatch] },
                    on && styles.swatchOn,
                  ]}
                  hitSlop={space.xs}
                  accessibilityRole="button"
                  accessibilityLabel={t("Color {n}", {
                    n: String(SWATCH_NAMES.indexOf(swatch) + 1),
                  })}
                  accessibilityState={{ selected: on }}
                  testID={`run-tile-swatch-${swatch}`}
                />
              );
            })}
          </View>
          <Pressable
            onPress={() => {
              onSelect(null);
              onChange(removeTile(layout, selected));
            }}
            style={styles.chip}
            accessibilityRole="button"
          >
            <Text style={styles.chipText}>{t("Remove")}</Text>
          </Pressable>
        </View>
      )}

      {missing.length > 0 && (
        <View style={styles.add}>
          <Text style={styles.section}>{t("Add")}</Text>
          <View style={styles.wrap}>
            {missing.map((kind) => (
              <Pressable
                key={kind}
                onPress={() => onChange(addTile(layout, kind))}
                style={styles.chip}
                accessibilityRole="button"
                accessibilityLabel={t("Add {name}", { name: kindName(kind, numbers) })}
                testID={`run-tiles-add-${kind}`}
              >
                <Text style={styles.chipText}>+ {kindName(kind, numbers)}</Text>
              </Pressable>
            ))}
          </View>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  editor: {
    gap: space.sm,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.heading,
    fontWeight: fontWeight.bold,
  },
  headButton: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    justifyContent: "center",
    borderRadius: radius.pill,
  },
  reset: {
    color: color.textMuted,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  done: {
    backgroundColor: color.text,
    paddingHorizontal: space.lg,
  },
  doneText: {
    color: color.background,
    fontSize: fontSize.body,
    fontWeight: fontWeight.bold,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  row: {
    flexDirection: "row",
    gap: space.sm,
  },
  wrap: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    gap: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  chipOn: {
    borderWidth: 2,
    borderColor: color.text,
  },
  chipText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  dots: {
    flexDirection: "row",
  },
  dot: {
    width: space.md,
    height: space.md,
    marginRight: -space.xs,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.surfaceRaised,
  },
  chosen: {
    gap: space.sm,
  },
  section: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
    textTransform: "uppercase",
  },
  swatches: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.md,
  },
  swatch: {
    width: space.xxl,
    height: space.xxl,
    borderRadius: radius.pill,
    borderWidth: 2,
    borderColor: color.border,
  },
  swatchOn: {
    borderWidth: 3,
    borderColor: color.text,
  },
  add: {
    gap: space.sm,
  },
});
