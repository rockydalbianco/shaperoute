import { type ReactNode, useEffect, useState } from "react";
import { Animated, StyleSheet, Text, View } from "react-native";

import { t, tLater } from "../../i18n";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  space,
} from "../../theme/tokens";
import { Hairline } from "../../ui/Hairline";
import { springTo } from "../../ui/motion";
import { SectionCard } from "../../ui/SectionCard";
import { Tap } from "../../ui/Tap";
import { useReduceMotion } from "../../ui/useReduceMotion";
import { balanceOf, type DayEnergy, signedKcal } from "../activityEnergy";
import { CountUp } from "../CountUp";
import { type RingShares, ringShares } from "../dayRings";
import { type Macros, macroShares } from "../intake";
import { leftKcal } from "../ownTarget";
import { Ring } from "../Ring";
import { dayKindName, markAsOther } from "../trainingDayTexts";
import { Chevron } from "./Chevron";
import { DAY_SHRINK, useRoomBeside } from "./dayLook";
import type { DayTarget } from "./dayTarget";

/** The outer ring's side and the line of both, in points. */
const RINGS = 144;
const STROKE = 11;
const INNER = RINGS - 2 * (STROKE + space.xs);
/** The room inside the rings: for the number, on their middle line, and for
 * the words over and under it, where the circle is narrower. */
const NUMBER_ROOM = INNER - 2 * STROKE - space.sm;
const WORDS_ROOM = NUMBER_ROOM - space.xl;
/** How far the words inside the rings grow with the phone's text: past it
 * they would lie on the line. They are said whole to a screen reader. */
const INSIDE_GROWS = 1.2;

/** The side of the «›» of «Used (est.)». */
const OPENS = 12;
/** What the rings and the figures beside them take that is not words: the
 * edges of the page and of the card, the rings, the dot and the «›». */
const BESIDE = 4 * space.lg + RINGS + space.md + space.sm + 2 * space.xs + OPENS;
/** The longest word there, in points: the Italian «Consumate». */
const LONGEST = 69;

const KCAL = "kcal";

/** «1075», «−150»: kilocalories with a true minus and no plus. */
export function plainKcal(kcal: number): string {
  const whole = Math.round(kcal);
  return whole < 0 ? `−${-whole}` : String(whole);
}

type Props = {
  /** The kilocalories eaten; null for a day with nothing written. */
  eaten: number | null;
  energy: DayEnergy;
  target: DayTarget;
  /** The day's protein, carbohydrates and fat; null when no food has them. */
  macros: Macros | null;
  /** «Used (est.)» touched: what it is made of. */
  onUsed: () => void;
  /** The line of the target touched. */
  onTarget: () => void;
  /** «Mark as rest day», «Mark as training day» (TASK-647). */
  onKind: () => void;
};

/**
 * The day in numbers (TASK-694, rules 2, 3 and 4): the two rings, with what
 * is «Left» of the user's target in the middle, or what was «Eaten» when
 * they wrote none; beside them «Eaten», «Used (est.)» and «Balance»; under
 * them protein, carbohydrates and fat, and the target. The numbers are the
 * ones of the diary of before, from the same functions, and no colour or
 * word judges them.
 *
 * That the rest of the body is counted up to now is said in the sheet of
 * «Used (est.)», no more on the card.
 */
export function DayHero({
  eaten,
  energy,
  target,
  macros,
  onUsed,
  onTarget,
  onKind,
}: Props) {
  const large = !useRoomBeside(BESIDE, LONGEST);
  const used = energy.used?.used ?? null;
  const balance = balanceOf(eaten, energy);
  const { kcal, kind } = target;
  return (
    <SectionCard testID="diary-hero">
      <View style={[styles.top, large && styles.topLarge]}>
        <Rings shares={ringShares(eaten, used, kcal)}>
          <Middle left={leftKcal(kcal, eaten)} eaten={eaten} />
        </Rings>
        <View style={[styles.figures, large && styles.figuresLarge]}>
          <Figure name="eaten" label={t("Eaten")} value={eaten} dot={color.food} />
          <Figure
            name="used"
            label={t("Used (est.)")}
            value={used}
            dot={color.energy}
            onPress={onUsed}
          />
          <Figure
            name="balance"
            label={t("Balance")}
            value={balance?.balance ?? null}
            format={signedKcal}
            note={
              balance === null || balance.kind === "even"
                ? undefined
                : balance.kind === "surplus"
                  ? t("Surplus")
                  : t("Deficit")
            }
          />
        </View>
      </View>
      {/* A day with nothing written has none of the three to count. */}
      {eaten !== null && (
        <>
          <Hairline />
          <MacroRow macros={macros} large={large} />
        </>
      )}
      <Hairline />
      <View style={styles.targets}>
        <Tap
          style={styles.target}
          onPress={onTarget}
          accessibilityRole="button"
          testID="diary-target"
        >
          {kcal === null ? (
            <Text style={[styles.targetText, styles.targetNone]}>
              {t("Set my daily target")}
            </Text>
          ) : (
            <Text style={styles.targetText} testID="diary-target-name">
              {`${kind === null ? t("My daily target") : `${dayKindName(kind)} ·`} ${kcal} ${KCAL} ${t("(set by you)")}`}
            </Text>
          )}
          <Chevron way="right" size={16} />
        </Tap>
        {kind !== null && (
          <Tap
            style={styles.kind}
            onPress={onKind}
            accessibilityRole="button"
            testID="diary-day-kind"
          >
            <Text style={styles.kindText}>{markAsOther(kind)}</Text>
          </Tap>
        )}
      </View>
    </SectionCard>
  );
}

/**
 * The two rings, on the one scale of `ringShares`: outside what the body
 * used, inside what was eaten. Where the user's target is less than a whole
 * turn, a notch says where on the ring of «Eaten» it is; when it is the
 * whole turn, the ring closed is the target reached.
 */
function Rings({ shares, children }: { shares: RingShares; children: ReactNode }) {
  return (
    <View style={styles.rings} testID="diary-rings">
      <Ring
        size={RINGS}
        stroke={STROKE}
        share={shares.used}
        colour={color.energy}
        track={color.border}
        testID="diary-ring-used"
      />
      <View style={styles.inner}>
        <Ring
          size={INNER}
          stroke={STROKE}
          share={shares.eaten}
          colour={color.food}
          track={color.border}
          testID="diary-ring-eaten"
        />
        {shares.target !== null && shares.target < 1 && (
          <View
            style={[
              styles.turn,
              { transform: [{ rotate: `${Math.round(shares.target * 360)}deg` }] },
            ]}
            importantForAccessibility="no-hide-descendants"
            accessibilityElementsHidden
            testID="diary-ring-target"
          >
            <View style={styles.notch} />
          </View>
        )}
      </View>
      {children}
    </View>
  );
}

/** Inside the rings: «Left» of the target; without one «Eaten», which the
 * figure beside says too, so a screen reader passes over this one. */
function Middle({ left, eaten }: { left: number | null; eaten: number | null }) {
  const label = left === null ? t("Eaten") : t("Left");
  const value = left ?? eaten;
  return (
    <View
      style={[StyleSheet.absoluteFill, styles.middle]}
      pointerEvents="none"
      accessible={left !== null}
      accessibilityLabel={
        left === null ? undefined : `${label}, ${plainKcal(left)} ${KCAL}`
      }
      accessibilityElementsHidden={left === null}
      importantForAccessibility={left === null ? "no-hide-descendants" : "yes"}
      testID="diary-middle"
    >
      <Text
        style={styles.middleWords}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={INSIDE_GROWS}
      >
        {label}
      </Text>
      {/* The count is inside a text of its own: this one makes the number as
          small as its room asks. */}
      <Text
        style={styles.middleNumber}
        numberOfLines={1}
        adjustsFontSizeToFit
        maxFontSizeMultiplier={INSIDE_GROWS}
      >
        <CountUp value={value} format={plainKcal} testID="diary-middle-number" />
      </Text>
      <Text style={styles.middleWords} maxFontSizeMultiplier={INSIDE_GROWS}>
        {value === null ? "" : KCAL}
      </Text>
    </View>
  );
}

/** A number of the day with its name, and the dot of its ring. Touched, if
 * it opens something. */
function Figure({
  name,
  label,
  value,
  format = String,
  note,
  dot,
  onPress,
}: {
  name: "eaten" | "used" | "balance";
  label: string;
  /** Null for none: «—». */
  value: number | null;
  format?: (value: number) => string;
  /** A word beside the number: «Surplus», «Deficit». */
  note?: string;
  dot?: string;
  onPress?: () => void;
}) {
  const said = [label, value === null ? "—" : `${format(value)} ${KCAL}`, note]
    .filter(Boolean)
    .join(", ");
  const inside = (
    <>
      <View style={styles.labelLine}>
        {dot !== undefined && (
          <View
            style={[styles.dot, { backgroundColor: dot }]}
            importantForAccessibility="no"
            accessibilityElementsHidden
            testID={`diary-dot-${name}`}
          />
        )}
        <Text style={styles.label}>{label}</Text>
        {onPress !== undefined && <Chevron way="right" size={OPENS} />}
      </View>
      <View style={styles.valueLine}>
        <CountUp style={styles.value} value={value} format={format} />
        {/* After a number, never after a «—» (TASK-538). */}
        {value !== null && (
          <Text style={styles.label} testID={`diary-unit-${name}`}>
            {KCAL}
          </Text>
        )}
        {note !== undefined && <Text style={styles.label}>{note}</Text>}
      </View>
    </>
  );
  if (onPress === undefined) {
    return (
      <View accessible accessibilityLabel={said} testID={`diary-${name}`}>
        {inside}
      </View>
    );
  }
  return (
    <Tap
      style={styles.opens}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={said}
      testID={`diary-${name}`}
    >
      {inside}
    </Tap>
  );
}

// In English; shown with t() in the app's language.
const MACROS = [
  { kind: "protein", name: tLater("Protein") },
  { kind: "carbs", name: tLater("Carbs") },
  { kind: "fat", name: tLater("Fat") },
] as const;

/**
 * Protein, carbohydrates and fat side by side: the grams, and how much of
 * the energy of the three each one gives, in a percent and in a bar of its
 * colour. No target and no colour of judgement: MuW does not say how much
 * of each one should eat (ADR-0397).
 */
function MacroRow({ macros, large }: { macros: Macros | null; large: boolean }) {
  if (macros === null) {
    return (
      <View testID="diary-macros">
        <Text style={styles.label} testID="diary-macros-none">
          {t("No protein, carbs or fat to count for this day.")}
        </Text>
      </View>
    );
  }
  const shares = macroShares(macros);
  const grams = { protein: macros.proteinG, carbs: macros.carbsG, fat: macros.fatG };
  return (
    <View style={styles.macros} testID="diary-macros">
      <View style={[styles.macroRow, large && styles.macroRowLarge]}>
        {MACROS.map(({ kind, name }) => (
          <View
            key={kind}
            style={[styles.macro, large && styles.macroLarge]}
            accessible
            accessibilityLabel={`${t(name)}, ${grams[kind]} g · ${t(
              "{percent}% of the energy",
              { percent: String(shares[kind]) },
            )}`}
            testID={`diary-macro-${kind}`}
          >
            <Text
              style={styles.macroName}
              numberOfLines={1}
              adjustsFontSizeToFit
              minimumFontScale={DAY_SHRINK}
            >
              {t(name)}
            </Text>
            <View style={styles.valueLine}>
              <Text style={styles.grams}>{`${grams[kind]} g`}</Text>
              <Text style={styles.label}>{`${shares[kind]}%`}</Text>
            </View>
            <Bar
              share={shares[kind] / 100}
              colour={color[kind]}
              testID={`diary-macro-${kind}-bar`}
            />
          </View>
        ))}
      </View>
      {!macros.complete && (
        <Text style={styles.label} testID="diary-macros-partial">
          {t("Counted only for the foods that have these numbers.")}
        </Text>
      )}
    </View>
  );
}

/** A bar that grows from the left to `share` of its track. */
function Bar({
  share,
  colour,
  testID,
}: {
  share: number;
  colour: string;
  testID: string;
}) {
  const still = useReduceMotion();
  const [at] = useState(() => new Animated.Value(0));
  useEffect(() => {
    if (still) {
      at.setValue(share);
      return;
    }
    const going = springTo(at, share, "smooth");
    going.start();
    return () => going.stop();
  }, [at, share, still]);
  return (
    <View style={styles.track}>
      <Animated.View
        style={[styles.fill, { backgroundColor: colour, transform: [{ scaleX: at }] }]}
        testID={testID}
      />
    </View>
  );
}

const BAR = 6;

const styles = StyleSheet.create({
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  topLarge: {
    flexDirection: "column",
  },
  rings: {
    width: RINGS,
    height: RINGS,
  },
  inner: {
    position: "absolute",
    top: (RINGS - INNER) / 2,
    left: (RINGS - INNER) / 2,
    width: INNER,
    height: INNER,
  },
  turn: {
    position: "absolute",
    top: 0,
    left: 0,
    width: INNER,
    height: INNER,
    alignItems: "center",
  },
  notch: {
    width: 3,
    height: STROKE,
    borderRadius: 1.5,
    backgroundColor: color.text,
  },
  middle: {
    alignItems: "center",
    justifyContent: "center",
  },
  // No line height on what shrinks to its room: iOS would shrink it to
  // nothing (`ui/StatBlock.tsx`).
  middleWords: {
    maxWidth: WORDS_ROOM,
    fontSize: fontSize.detail,
    color: color.textMuted,
  },
  middleNumber: {
    maxWidth: NUMBER_ROOM,
    fontSize: font.title.fontSize,
    letterSpacing: font.title.letterSpacing,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  figures: {
    flex: 1,
    gap: space.sm,
  },
  figuresLarge: {
    flex: 0,
    alignSelf: "stretch",
  },
  opens: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  labelLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  dot: {
    width: space.sm,
    height: space.sm,
    borderRadius: space.sm / 2,
  },
  label: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  valueLine: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "baseline",
    columnGap: space.xs + 2,
  },
  value: {
    ...font.heading,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  macros: {
    gap: space.sm,
  },
  macroRow: {
    flexDirection: "row",
    gap: space.md,
  },
  macroRowLarge: {
    flexDirection: "column",
  },
  macro: {
    flex: 1,
    // The bars stand on one line, whatever is over them.
    justifyContent: "flex-end",
  },
  macroLarge: {
    flex: 0,
  },
  // Smaller where «Kohlenhydrate» does not fit a third of the card; with no
  // line height, as every text that shrinks.
  macroName: {
    fontSize: fontSize.small,
    color: color.textMuted,
  },
  grams: {
    ...font.cardTitle,
    fontWeight: fontWeight.bold,
    fontVariant: ["tabular-nums"],
    color: color.text,
  },
  track: {
    height: BAR,
    marginTop: space.xs,
    borderRadius: BAR / 2,
    backgroundColor: color.border,
    overflow: "hidden",
  },
  fill: {
    height: BAR,
    borderRadius: BAR / 2,
    transformOrigin: "left center",
  },
  // The card's own room is under the last line already.
  targets: {
    marginVertical: -space.sm,
  },
  target: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  targetText: {
    ...font.small,
    flexShrink: 1,
    color: color.textMuted,
  },
  targetNone: {
    fontWeight: fontWeight.semibold,
    color: color.text,
  },
  kind: {
    alignSelf: "flex-start",
    justifyContent: "center",
    minHeight: MIN_TAP_SIZE,
  },
  kindText: {
    ...font.small,
    color: color.text,
    textDecorationLine: "underline",
  },
});
