import type { ReactNode } from "react";
import { Image, type ImageSourcePropType, StyleSheet, Text, View } from "react-native";

import { weightLabel } from "../../body/bodyUnits";
import { useWeighIns } from "../../body/useWeighIns";
import { daysBetween, latestOf } from "../../body/weighIns";
import { t } from "../../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { useUnits } from "../../units/useUnits";
import type { LocalDay } from "../localDay";
import { glassText } from "../water";
import { waterTotalText } from "../WaterCard";
import { WATER_ON } from "../waterOn";
import { addGlass, useWater } from "../waterStore";
import { chartPoints, WeightChart } from "../WeightChart";
import { AddButton } from "./AddButton";
import { DAY_SHRINK, DAY_YELLOW, useRoomBeside } from "./dayLook";
import { DAY_ICONS } from "./mealIcons";

/** The side of the sign beside a tile's name, in points. */
const SIGN = 16;
const SIGN_GAP = space.xs + 2;

/** What two tiles beside each other take that is not words: the edges of
 * the page and of the tiles, the gaps, the signs and the «+». */
const BESIDE =
  2 * space.lg +
  space.md +
  2 * (space.lg + SIGN + SIGN_GAP + space.sm + MIN_TAP_SIZE + space.md);
/** The longest name of the two, in points, twice: the German «Gewicht». */
const LONGEST = 2 * 50;

/** The last weigh-ins the little line of the weight shows. */
const LINE_POINTS = 8;

type Props = {
  day: LocalDay;
  today: LocalDay;
  /** The weight touched: its page. */
  onWeight: () => void;
  /** Its «+»: a weigh-in of today. */
  onWeighIn: () => void;
  /** The water touched: its glasses. */
  onWater: () => void;
};

/**
 * Water and weight (TASK-694, rule 5), each a tile with its number and a
 * «+»: one glass more, a weigh-in. Water is there when it is on (TASK-611);
 * alone, the weight takes the whole width and has its little line too. One
 * under the other with a large text.
 */
export function DayTiles({ day, today, onWeight, onWeighIn, onWater }: Props) {
  const beside = useRoomBeside(BESIDE, LONGEST);
  return (
    <View style={[styles.tiles, !beside && styles.tilesUnder]}>
      {WATER_ON && <WaterTile day={day} beside={beside} onOpen={onWater} />}
      <WeightTile
        beside={beside}
        onOpen={onWeight}
        // A weigh-in is of today: on a day before, its number alone.
        onAdd={day === today ? onWeighIn : undefined}
        line={!WATER_ON || !beside}
      />
    </View>
  );
}

function WaterTile({
  day,
  beside,
  onOpen,
}: {
  day: LocalDay;
  beside: boolean;
  onOpen: () => void;
}) {
  const water = useWater();
  const units = useUnits();
  return (
    <Tile
      sign={DAY_ICONS.water}
      // The colour of the sports on the water.
      colour={color.liveMap.water}
      name={t("Water")}
      value={waterTotalText(water, day, units)}
      beside={beside}
      onOpen={onOpen}
      testID="water-tile"
    >
      <AddButton
        label={t("Add a glass of {size}", { size: glassText(water.glass, units) })}
        onPress={() => addGlass(day, units)}
        testID="water-tile-add"
      />
    </Tile>
  );
}

function WeightTile({
  beside,
  onOpen,
  onAdd,
  line,
}: {
  beside: boolean;
  onOpen: () => void;
  onAdd?: () => void;
  /** There is room for the little line of the last weigh-ins. */
  line: boolean;
}) {
  const weighIns = useWeighIns();
  const units = useUnits();
  const latest = latestOf(weighIns);
  const last = weighIns.entries.slice(-LINE_POINTS);
  const first = last[0];
  return (
    <Tile
      sign={DAY_ICONS.weight}
      colour={DAY_YELLOW}
      name={t("Weight")}
      value={latest === null ? t("No weigh-ins yet") : weightLabel(latest.kg, units)}
      quiet={latest === null}
      beside={beside}
      onOpen={onOpen}
      drawing={
        line && first !== undefined && last.length >= 2 ? (
          <View style={styles.line} testID="weight-tile-line">
            <WeightChart
              points={chartPoints(
                last.map((entry) => ({
                  at: daysBetween(first.day, entry.day),
                  value: entry.kg,
                })),
              )}
              height={24}
              stroke={2}
            />
          </View>
        ) : undefined
      }
      testID="weight-tile"
    >
      {onAdd !== undefined && (
        <AddButton
          label={t("Add a weigh-in")}
          onPress={onAdd}
          testID="weight-tile-add"
        />
      )}
    </Tile>
  );
}

function Tile({
  sign,
  colour,
  name,
  value,
  quiet = false,
  beside,
  onOpen,
  drawing,
  testID,
  children,
}: {
  sign: ImageSourcePropType;
  colour: string;
  name: string;
  value: string;
  /** Words in the place of the number: «No weigh-ins yet». */
  quiet?: boolean;
  /** In a row with the other tile, not under it. */
  beside: boolean;
  onOpen: () => void;
  /** Between the number and the «+». */
  drawing?: ReactNode;
  testID: string;
  children: ReactNode;
}) {
  return (
    <View style={[styles.tile, beside && styles.beside]}>
      <Tap
        style={styles.opens}
        onPress={onOpen}
        accessibilityRole="button"
        accessibilityLabel={`${name}, ${value}`}
        testID={testID}
      >
        <View style={styles.words}>
          <View style={styles.nameLine}>
            <Image
              source={sign}
              style={[styles.sign, { tintColor: colour }]}
              accessibilityIgnoresInvertColors
            />
            <Text style={styles.name}>{name}</Text>
          </View>
          {quiet ? (
            <Text style={styles.quiet}>{value}</Text>
          ) : (
            <Text
              style={styles.value}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={DAY_SHRINK}
            >
              {value}
            </Text>
          )}
        </View>
        {drawing}
      </Tap>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  tiles: {
    flexDirection: "row",
    gap: space.md,
  },
  tilesUnder: {
    flexDirection: "column",
  },
  tile: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    paddingLeft: space.lg,
    paddingRight: space.md,
    paddingVertical: space.md,
    borderRadius: radius.xl,
    backgroundColor: color.surface,
  },
  // As wide as the other one, or the whole width alone.
  beside: {
    flex: 1,
  },
  opens: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flexGrow: 1,
    flexShrink: 1,
  },
  nameLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: SIGN_GAP,
  },
  sign: {
    width: SIGN,
    height: SIGN,
  },
  name: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  // Smaller where a number and its unit do not fit beside the «+»; with no
  // line height, as every text that shrinks (`ui/StatBlock.tsx`).
  value: {
    fontSize: fontSize.heading,
    letterSpacing: font.heading.letterSpacing,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  quiet: {
    ...font.body,
    color: color.text,
  },
  line: {
    width: 72,
  },
});
