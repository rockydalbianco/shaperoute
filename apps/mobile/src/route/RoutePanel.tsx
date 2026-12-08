import {
  type Activity,
  type LatLon,
  type LetterStyle,
  type RouteResult,
  type Shape,
} from "@shaperoute/shared-types";
import type { Signal } from "@shaperoute/shared-types/src/signals";
import { type ReactNode, useEffect, useRef, useState } from "react";
import {
  Animated,
  Easing,
  type LayoutChangeEvent,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
  type ViewStyle,
} from "react-native";

import { keyboardTone } from "../theme/keyboardTone";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { isImageRequest } from "../api/routes";
import { drawnOf, sendSignal } from "../api/signals";
import { decimal, t, tLater, tPlural } from "../i18n";
import { isDrawnOutline } from "../mapdraw/canvasRequest";
import { Segmented } from "../screens/Segmented";
import { StepTitle } from "../screens/StepTitle";
import { profileOf } from "../sports";
import { ON_FOOT_LETTERS, ON_FOOT_PARTS } from "../sports/running";
import { SwimResult } from "../swim/SwimResult";
import { isSnowshoeRoute, isPlacedFree } from "../snow/snow";
import { milesAtLeast, tenthsToM, unitsNumber } from "../units/distanceInput";
import { distanceLabel, inUnits, METRES_PER_MILE } from "../units/format";
import { appUnits, type Units } from "../units/units";
import { useUnits } from "../units/useUnits";
import { buttonGlass } from "../ui/buttonGlass";
import { RingStat } from "../ui/RingStat";
import { useGlassMode } from "../ui/useGlassMode";
import { useOnScreen } from "../ui/useOnScreen";
import { useReduceMotion } from "../ui/useReduceMotion";
import {
  betterDistanceM,
  betterDistanceText,
  isAnchored,
  type Left,
  tryText,
} from "./betterDistance";
import {
  distanceField,
  distanceLimits,
  LONG_DISTANCE_KM,
  switchDistance,
} from "./distance";
import { DistanceDial } from "./DistanceDial";
import { shownKindOf } from "./DrawHero";
import { DrawKinds } from "./DrawKinds";
import { ImageChoice } from "./ImageChoice";
import { piecesOf } from "./imagePieces";
import { LivePreview } from "./LivePreview";
import { LoadingBar, ReadingBar } from "./LoadingBar";
import { NoteRow } from "./NoteRow";
import { penUpHint } from "./penUpHint";
import { offersPenUp } from "./penUpShapes";
import type { ImageSource } from "./pickImage";
import type { PlanDay } from "./drawShapeDoor";
import { planDayProblem, type PlanDayProblemText } from "./planDayProblem";
import { type ChoiceKind, problemText } from "./problems";
import { OtherShapeField } from "./OtherShapeField";
import { RouteTiles } from "./RouteTiles";
import { type Pace, runTimeText } from "./runTime";
import { PROPOSED_SHAPES } from "./proposedShapes";
import { ShapeGrid } from "./ShapeGrid";
import { ShapePreview } from "./ShapePreview";
import { shapeList, shapeName } from "./shapeWords";
import { drawsByHand, shapeOfSport } from "./sportDraw";
import { SurprisePill } from "./SurprisePill";
import type { ExportState } from "./useGpxExport";
import type { ImageState } from "./useImageOutline";
import type { AnyRouteRequest, RouteProblem, RouteState } from "./useRouteRequest";
import type { ShapeReadingState } from "./useShapeReading";
import type { Surprise } from "./useSurprise";
import { penSplit } from "./walks";
import { type Note, shownNotes, toNotes } from "./warnings";
import { WhileRouting } from "./WhileRouting";
import {
  MAX_WORD_FIELD_LENGTH,
  routeName,
  type WordCheck,
  wordDistanceM,
} from "./wordInput";

// Translated where shown, with t() (TASK-210). «Freehand» first (TASK-340,
// the user's choice of 2026-10-29): it opens the map to draw on, and the
// switch never stays on it.
const FREEHAND = { value: "freehand", label: tLater("Freehand") } as const;
const DRAW_KINDS = [
  { value: "shape", label: tLater("Shape") },
  { value: "word", label: tLater("Word") },
  { value: "image", label: tLater("Image") },
] as const;

// The letters of a word (TASK-080, ADR-0075): "block" is square in the API.
const LETTER_STYLE_OPTIONS = [
  { value: "round", label: tLater("Round") },
  { value: "block", label: tLater("Square") },
] as const;

/** The options with their labels in the app's language. */
function translated<T extends string>(
  options: readonly { value: T; label: string }[],
): { value: T; label: string }[] {
  return options.map((option) => ({ ...option, label: t(option.label) }));
}

type ChoiceProps = {
  /** A shape, a word or an image: one of them, and the switch shows which. */
  kind: ChoiceKind;
  onKind: (kind: ChoiceKind) => void;
  /** The shape field as typed, and the shape it names (null: none). */
  shapeText: string;
  shape: Shape | null;
  onShapeText: (text: string) => void;
  /** The AI's reading of words the table does not know; null otherwise. */
  reading: ShapeReadingState | null;
  /** The user is done typing the shape: the AI may read it. */
  onShapeDone: () => void;
  /** The word field as typed, and whether it can be sent (wordInput.ts). */
  wordText: string;
  onWordText: (text: string) => void;
  wordCheck: WordCheck;
  /** Round or square letters for the word (TASK-080). */
  letterStyle: LetterStyle;
  onLetterStyle: (style: LetterStyle) => void;
  /** The pen lifted between the letters of the word (TASK-198), and between
   * the pieces of a shape or a picture that has them (TASK-223, TASK-297):
   * the switch shows only with a way to change it. */
  penUp?: boolean;
  onPenUp?: (on: boolean) => void;
  /** The picture chosen and its outline (TASK-073), and how to choose one. */
  image: ImageState;
  onChooseImage: (source: ImageSource) => void;
  /** The distance field as typed, km or with «Miles» miles (the text says
   * which: `units/distanceInput`), and what it means in metres (null: not
   * valid). */
  distanceText: string;
  distanceM: number | null;
  onDistanceText: (text: string) => void;
  /** Whose distances the field offers (TASK-190): a run's unless said. On
   * the water only shapes are drawn (TASK-191): no word, no picture. */
  activity?: Activity;
  /** «Freehand», first in the switch off the water (TASK-340): the map of
   * the start, to draw on (TASK-281). Without it the switch has three. */
  onFreehand?: () => void;
  /** The runner's pace (`runTime.ts`), for the time under the distance of
   * a run (TASK-361); none: no time. */
  pace?: Pace;
  /** Where the route starts, once known: the shape is shown on a piece of
   * the map round it (TASK-449). None: the shape to scale, without a map. */
  start?: LatLon | null;
  /** «Surprise me» (TASK-448), for a sport that has it: the pill on the
   * title row of step 2, and what a tap on it does (`useSurprise`). */
  surprise?: Surprise | null;
};

/**
 * What to draw (TASK-051): the shapes as tiles and a field for any other word,
 * or a word written letter by letter (TASK-057), or the outline of a picture
 * (TASK-073); then the distance. "Draw
 * route" sits apart, at the foot of the screen.
 */
export function RouteChoice({
  kind,
  onKind,
  shapeText,
  shape,
  onShapeText,
  reading,
  onShapeDone,
  wordText,
  onWordText,
  wordCheck,
  letterStyle,
  onLetterStyle,
  penUp = false,
  onPenUp,
  image,
  onChooseImage,
  distanceText,
  distanceM,
  onDistanceText,
  activity = "running",
  onFreehand,
  pace,
  start = null,
  surprise = null,
}: ChoiceProps) {
  // The distance is asked in the app's units, at once (TASK-182).
  const units = useUnits();
  const [lowest, highest] = distanceLimits(activity, units);
  // «Settings» changed the units: the distance typed stays the same, to
  // the nearest whole km or mile within the limits.
  const typedIn = useRef(units);
  useEffect(() => {
    if (typedIn.current !== units) {
      typedIn.current = units;
      onDistanceText(switchDistance(distanceText, activity, units));
    }
  }, [units, distanceText, activity, onDistanceText]);
  // A swim draws a shape or a drawing, never a word (TASK-323); paddling
  // neither a word nor an image (TASK-191, TASK-396): one chosen before
  // waits for another sport, as App.tsx asks. Each sport says it in src/sports.
  // A wheelchair draws only a circle, a heart, a star or a moon (TASK-414):
  // no other shape, none typed, no drawing by hand; a shape chosen before
  // that is not one of them waits for another sport, as App.tsx asks.
  const {
    noWords = false,
    noImages = false,
    drawNote,
    timeAt,
    shapes,
  } = profileOf(activity);
  const left = (value: ChoiceKind) =>
    (noWords && value === "word") || (noImages && value === "image");
  const shownKind = shownKindOf(kind, activity);
  const kinds = DRAW_KINDS.filter((option) => !left(option.value));
  const shownShape = shapeOfSport(shape, activity);
  // No drawing by hand where the sport takes none (sportDraw.drawsByHand).
  const freehand = drawsByHand(activity) ? onFreehand : undefined;
  return (
    <View style={styles.panel}>
      {/* The steps of «Draw» (TASK-361): «1 START» is the start's card. */}
      {surprise === null ? (
        <StepTitle number={2} label={t("WHAT YOU DRAW")} colour={color.section.draw} />
      ) : (
        // «Surprise me» at the right of the title (TASK-448, the user's
        // choice of 2026-11-26); under it where the two do not fit.
        <View style={styles.titleRow}>
          <StepTitle
            number={2}
            label={t("WHAT YOU DRAW")}
            colour={color.section.draw}
          />
          <SurprisePill onPress={surprise.surprise} busy={surprise.busy} />
        </View>
      )}
      {drawNote !== undefined && <Text style={styles.note}>{t(drawNote)}</Text>}
      {/* Cards, two to a row (TASK-523 part D, the user's choice of
          2026-12-02), in place of the pill switch. */}
      <DrawKinds<ChoiceKind | "freehand">
        options={translated(freehand ? [FREEHAND, ...kinds] : kinds)}
        value={shownKind}
        onChange={(value) => (value === "freehand" ? freehand?.() : onKind(value))}
      />
      {shownKind === "shape" ? (
        <>
          {/* Two rows, nothing cut at the edge (TASK-361); the field for a
              shape out of the catalogue behind «Type another shape», the
              user's choice of 2026-10-30. */}
          <ShapeGrid chosen={shownShape} onPick={onShapeText} shapes={shapes} />
          {shapes === undefined && (
            <OtherShapeField
              text={shapeText}
              shape={shape}
              onText={onShapeText}
              onDone={onShapeDone}
            >
              <ShapeNote text={shapeText} shape={shape} reading={reading} />
            </OtherShapeField>
          )}
          {/* On a piece of the real map from the start (TASK-449); to
              scale without a map with no start yet, and where the server
              places the shape freely, not at the start. */}
          {shownShape !== null &&
            distanceM !== null &&
            (start !== null && !isPlacedFree(activity) ? (
              <LivePreview
                shape={shownShape}
                distanceM={distanceM}
                start={start}
                // As «Draw» will ask it: in pieces with the pen up.
                apart={penUp && offersPenUp(shownShape)}
              />
            ) : (
              <ShapePreview shape={shownShape} distanceM={distanceM} />
            ))}
          {onPenUp && !isPlacedFree(activity) && offersPenUp(shownShape) && (
            <PenSwitch
              label={t("Lift the pen between parts")}
              on={penUp}
              onChange={onPenUp}
            />
          )}
        </>
      ) : shownKind === "image" ? (
        <>
          <ImageChoice
            state={image}
            onChoose={onChooseImage}
            penUp={penUp}
            // On the map from the start, as a shape (TASK-449 part B); not
            // where the server places the drawing freely.
            start={isPlacedFree(activity) ? null : start}
            distanceM={distanceM}
          />
          {/* A picture with pieces apart, its holes too (TASK-297). */}
          {onPenUp &&
            image.status === "traced" &&
            piecesOf(image.outline).length > 0 && (
              <PenSwitch
                label={t("Lift the pen between parts")}
                on={penUp}
                onChange={onPenUp}
              />
            )}
        </>
      ) : (
        <>
          <TextInput
            style={[styles.field, styles.wordField]}
            value={wordText}
            onChangeText={onWordText}
            maxLength={MAX_WORD_FIELD_LENGTH}
            placeholder={t("Write a word, e.g. CIAO")}
            placeholderTextColor={color.textMuted}
            keyboardAppearance={keyboardTone}
            autoCapitalize="characters"
            autoCorrect={false}
            spellCheck={false}
            autoComplete="off"
            returnKeyType="done"
            accessibilityLabel={t("Word")}
          />
          <WordNote
            text={wordText}
            check={wordCheck}
            units={units}
            onDistance={(metres) => onDistanceText(distanceField(metres, units))}
          />
          <Text style={[styles.label, styles.section]}>{t("LETTERS")}</Text>
          <Segmented
            options={translated(LETTER_STYLE_OPTIONS)}
            value={letterStyle}
            onChange={onLetterStyle}
            style={styles.kinds}
          />
          {letterStyle === "block" && (
            <Text style={styles.note}>
              {t("Square letters follow the street grid: best for short words.")}
            </Text>
          )}
          {onPenUp && (
            <PenSwitch
              label={t("Lift the pen between letters")}
              on={penUp}
              onChange={onPenUp}
            />
          )}
        </>
      )}
      <View style={styles.section}>
        <StepTitle number={3} label={t("DISTANCE")} colour={color.section.draw} />
      </View>
      {/* Half a km a step, held it runs on, the number typed with a tap; the
          time under it for a run (TASK-361), a walk, at the walker's pace
          (TASK-371), and a skate, at the skater's (TASK-380). */}
      <DistanceDial
        text={distanceText}
        onText={onDistanceText}
        activity={activity}
        timeText={
          !pace
            ? null
            : timeAt === "runner"
              ? runTimeText(distanceM, pace, units)
              : timeAt === "walker" && pace.walking
                ? runTimeText(distanceM, pace.walking, units)
                : timeAt === "skater" && pace.skating
                  ? runTimeText(distanceM, pace.skating, units)
                  : null
        }
      />
      {distanceM === null ? (
        <Text style={styles.problem}>
          {units === "mi"
            ? t("Enter a distance between {lowest} and {highest} mi.", {
                lowest,
                highest,
              })
            : t("Enter a distance between {lowest} and {highest} km.", {
                lowest,
                highest,
              })}
        </Text>
      ) : (
        distanceM > LONG_DISTANCE_KM * 1000 && (
          <Text style={styles.note}>
            {t("Long routes take longer: up to a few minutes.")}
          </Text>
        )
      )}
    </View>
  );
}

/** The sheen's pause between two passes, and how long one takes. */
export const SHEEN_PAUSE_MS = 2600;
export const SHEEN_PASS_MS = 1100;
/** One pause and one pass, as a single animation (TASK-557 part A). */
export const SHEEN_CYCLE_MS = SHEEN_PAUSE_MS + SHEEN_PASS_MS;
const SHEEN_STILL = SHEEN_PAUSE_MS / SHEEN_CYCLE_MS;
const sheenPass = Easing.inOut(Easing.quad);

/**
 * Where the sheen is at `progress` (0 to 1) of a cycle: still for the
 * pause, then the pass with its own curve. As one native timing the loop
 * never wakes the JS thread, where `Animated.delay` did at every pass.
 */
export function sheenAt(progress: number): number {
  return progress <= SHEEN_STILL
    ? 0
    : sheenPass((progress - SHEEN_STILL) / (1 - SHEEN_STILL));
}

/** The sheen's width, as a share of the button's. */
const SHEEN_SHARE = 0.35;
/** How much light the sheen adds. */
const SHEEN_OPACITY = 0.28;

/**
 * The glass look's light and shadow on a yellow command (TASK-561 slice 2,
 * ADR-0441): the yellow stays, the line of light on top is drawn inside the
 * button, the short shadow on a frame around it — the button clips what
 * crosses its edge for the sheen, and would clip its own shadow. Nothing
 * when it is off, nor with «Reduce Transparency» or «Increase Contrast».
 */
export function useYellowGlass(on = true): { frame: ViewStyle; face: ViewStyle } {
  const raised = buttonGlass(useGlassMode(), "primary");
  const shadows = on && Array.isArray(raised.boxShadow) ? raised.boxShadow : [];
  const outside = shadows.filter((shadow) => shadow.inset !== true);
  const inside = shadows.filter((shadow) => shadow.inset === true);
  return {
    frame: outside.length > 0 ? { boxShadow: outside } : {},
    face: inside.length > 0 ? { boxShadow: inside } : {},
  };
}

/**
 * The one yellow control: it makes the route, and the route is yellow. A
 * sheen crosses it now and then while it is on (TASK-523 part D, the user's
 * choice of 2026-12-02: yellow as the route, with the sketch's sheen); none
 * while it is off, and none with «Reduce Motion». Out of sight (another tab,
 * the app behind another) it rests.
 */
export function DrawButton({
  enabled,
  onDraw,
  label = t("Draw route"),
  testID,
}: {
  enabled: boolean;
  onDraw: () => void;
  /** What it draws and how far (TASK-361, `drawLabel.ts`): «Draw a 7.8 km
   * circle». «Draw route» unless said. */
  label?: string;
  /** «Draw»'s own, for the tests: its words change with the choice. */
  testID?: string;
}) {
  const still = useReduceMotion();
  const seen = useOnScreen();
  const [width, setWidth] = useState(0);
  const [pass] = useState(() => new Animated.Value(0));
  const shines = enabled && !still && width > 0;
  const moving = shines && seen;
  useEffect(() => {
    if (!moving) {
      pass.setValue(0);
      return undefined;
    }
    const loop = Animated.loop(
      Animated.timing(pass, {
        toValue: 1,
        duration: SHEEN_CYCLE_MS,
        easing: sheenAt,
        useNativeDriver: true,
      }),
    );
    loop.start();
    return () => loop.stop();
  }, [moving, pass]);
  const band = width * SHEEN_SHARE;
  const raised = useYellowGlass(enabled);
  return (
    <View style={[styles.drawFrame, raised.frame]} testID="draw-glass">
      <Pressable
        style={[styles.draw, raised.face, !enabled && styles.off]}
        onPress={onDraw}
        disabled={!enabled}
        accessibilityRole="button"
        accessibilityState={{ disabled: !enabled }}
        onLayout={(event: LayoutChangeEvent) =>
          setWidth(event.nativeEvent.layout.width)
        }
        testID={testID}
      >
        {shines && (
          <Animated.View
            pointerEvents="none"
            style={[
              styles.sheen,
              {
                width: band,
                transform: [
                  {
                    translateX: pass.interpolate({
                      inputRange: [0, 1],
                      outputRange: [-band * 1.5, width + band * 0.5],
                    }),
                  },
                  { skewX: "-20deg" },
                ],
              },
            ]}
            testID="draw-sheen"
          />
        )}
        <Text style={styles.drawText} numberOfLines={1} adjustsFontSizeToFit>
          {label}
        </Text>
      </Pressable>
    </View>
  );
}

/** The ring of the score, in points: small, beside its line. */
const SCORE_RING = 40;
const SCORE_STROKE = 5;

/**
 * How closely the roads follow a drawing left where it was drawn (TASK-347
 * C3b), as a ring in the colour of «Draw» beside the line that says it
 * (TASK-523 part D, the user's choice of 2026-12-02): the number is the
 * engine's, of the route on screen. Read once, as the line.
 */
function AnchoredScore({ percent }: { percent: number }) {
  const text = t("Roads follow your drawing: {percent}%", { percent });
  return (
    <View
      style={styles.score}
      accessible
      accessibilityLabel={text}
      accessibilityLiveRegion="polite"
    >
      <RingStat
        share={percent / 100}
        value={percent}
        colour={color.section.draw}
        label={text}
        size={SCORE_RING}
        stroke={SCORE_STROKE}
        valueStyle={styles.scoreValue}
        testID="route-score-ring"
      />
      <Text style={[styles.target, styles.scoreText]} testID="route-score">
        {text}
      </Text>
    </View>
  );
}

type OutcomeProps = {
  /** The state of the request for the current start, shape and distance. */
  view: RouteState;
  /** The run of a plan «Draw» was opened for (TASK-600): when its shape
   * does not fit, the circle and «Record freely». */
  planDay?: PlanDay | null;
  /** «Record freely»: the run without a route. */
  onRecordFreely?: () => void;
  onCancel: () => void;
  /** The GPX export of the route on screen. */
  exporting: ExportState;
  onExport: () => void;
  /** Ways out of a dead end (TASK-031): draw again at a distance the shape
   * fits, or choose a shape of the catalogue. */
  onTryDistance: (distanceM: number) => void;
  onPickShape: (shape: Shape) => void;
  /** Turn-by-turn along the route on screen (TASK-049). */
  onStart: () => void;
  /** On the water, when the route says where its shape is (TASK-238):
   * «Move the shape» lets the user drag it on the map. */
  onMove?: () => void;
  /** The moved shape did not fit where it was left: the panel says so. */
  movedElsewhere?: boolean;
  /** The routes to choose from and the one on screen (TASK-093); `view`
   * shows the one chosen. None: the route alone, as before. */
  choices?: RouteResult[];
  chosen?: number;
  onChoose?: (index: number) => void;
  /** Tells the API the route taken among A, B, C, and a way out taken
   * (TASK-142); POST /signals. */
  onSignal?: (signal: Signal) => void;
  /** Sends the request that failed again, as it was (TASK-256): «Try
   * again» under an error that may well not happen twice. Without it no
   * button is offered. */
  onRetry?: () => void;
  /** Another figure for the route on screen (TASK-286): a row of tiles
   * above «Start», once the route has come. */
  figures?: ReactNode;
  /** The same word again with the pen up (TASK-311 B): «Lift the pen»
   * under a word in one line that did not come out (penUpHint.ts). Without
   * it no line is offered. */
  onLiftPen?: () => void;
  /** A swim drawn again in `laps` laps (TASK-323 C2): «Bigger shape» and
   * «Smaller shape» under it. Without it no button is offered. */
  onSwimLaps?: (laps: number) => void;
  /** «Save» beside «Start» (a route drawn from an edit: «Edit & run», «Edit
   * the drawing»): the two in one row, «Start» on the right. Without it
   * «Start» alone, as before. */
  save?: ReactNode;
};

/** Under the map: the wait, the route, or why there is none. */
export function RouteOutcome({
  view,
  onCancel,
  exporting,
  onExport,
  onTryDistance,
  onPickShape,
  onStart,
  onMove,
  movedElsewhere = false,
  choices = [],
  chosen = 0,
  onChoose = () => {},
  onSignal = (signal) => void sendSignal(signal),
  onRetry,
  figures,
  onLiftPen,
  onSwimLaps,
  save,
  planDay = null,
  onRecordFreely,
}: OutcomeProps) {
  // The distances are written in the app's units, at once (TASK-182).
  const units = useUnits();
  // Each route of an answer counts once as chosen, by its first use: a
  // second export of it is no second choice.
  const told = useRef<{ of: RouteResult | null; routes: Set<number> }>({
    of: null,
    routes: new Set(),
  });
  // The request a «Try» under the route left (TASK-234): no line offers to
  // go back to it.
  const [left, setLeft] = useState<Left | null>(null);
  // The route whose notes were all opened with «Show more» (TASK-337):
  // another route, or the other of A and B, shows the first ones again.
  const [allNotesOf, setAllNotesOf] = useState<RouteResult | null>(null);
  // Where the shape comes out better: the request's, from the engine's
  // choice, whichever route is on screen.
  const better =
    view.status === "done"
      ? betterDistanceM(choices[0] ?? view.result, view.request, left, units)
      : null;
  // A word in one line that did not come out, judged on the engine's
  // choice too (TASK-311 B): «Lift the pen».
  const liftPen = onLiftPen && penUpHint(view, choices[0] ?? null) ? onLiftPen : null;
  const liftPenLine = liftPen && (
    <BetterDistance
      text={t("This word may come out better with the pen up: each letter on its own.")}
      tryLabel={t("Lift the pen")}
      onTry={liftPen}
    />
  );

  // «Start» in the glass look: its light and shadow (TASK-561 slice 2).
  const raised = useYellowGlass();

  /** Start or export the route on screen, and say which one it was. */
  function use(via: "start" | "gpx", then: () => void) {
    if (view.status === "done") {
      if (told.current.of !== view.result) {
        told.current = { of: view.result, routes: new Set() };
      }
      if (!told.current.routes.has(chosen)) {
        told.current.routes.add(chosen);
        onSignal({
          kind: "route_chosen",
          ...drawnOf(view.request),
          index: chosen,
          of: Math.max(choices.length, 1),
          via,
        });
      }
    }
    then();
  }

  switch (view.status) {
    case "waiting":
      return (
        <View style={styles.panel}>
          <View style={styles.row}>
            <Text style={styles.waiting}>{waitingText(view, units)}</Text>
            <Pressable
              style={styles.secondary}
              onPress={onCancel}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>{t("Cancel")}</Text>
            </Pressable>
          </View>
          {/* A bar, not the seconds: an estimate from the phase (ADR-0050). */}
          <LoadingBar
            phase={view.phase}
            distanceM={view.request.distance_m}
            word={isImageRequest(view.request) ? null : view.request.word}
          />
          {/* Drawings to look at, after a few seconds (TASK-317). */}
          <WhileRouting request={view.request} startedAt={view.startedAt} />
        </View>
      );
    case "done": {
      // Only with directions: a route traced without them has no turns. On
      // the water there are none to follow: the line is the way.
      const startsHere = view.result.directions.length > 0 || placedFree(view.request);
      const startButton = (
        <View
          style={[styles.drawFrame, raised.frame, save !== undefined && styles.halfRow]}
          testID="start-glass"
        >
          <Pressable
            style={[styles.draw, raised.face]}
            onPress={() => use("start", onStart)}
            accessibilityRole="button"
          >
            <Text style={styles.drawText}>{t("Start")}</Text>
          </Pressable>
        </View>
      );
      return (
        <View style={styles.panel}>
          <View>
            <Text style={styles.result}>
              {distanceLabel(view.result.distance_m, units)}
            </Text>
            <Text style={styles.target}>{targetLine(view.request, units)}</Text>
            <PenSplit
              result={view.result}
              activity={view.request.activity}
              units={units}
            />
          </View>
          {profileOf(view.request.activity).laps === true && (
            <SwimResult result={view.result} onLaps={onSwimLaps} />
          )}
          <RouteTiles choices={choices} chosen={chosen} onChoose={onChoose} />
          {/* A figure left where it was put on the map (TASK-347 parts C3b
              and D, ADR-0300): the score it had under the map while drawn
              becomes the engine's, of the route on screen. With tiles, each
              says its own. */}
          {isAnchored(view.request) && choices.length < 2 && (
            <AnchoredScore
              percent={Math.round((choices[chosen] ?? view.result).similarity * 100)}
            />
          )}
          {/* The first route is on screen, the others are coming (TASK-435):
              said, so that tiles appearing later are no surprise. */}
          {view.more === true && (
            <Text style={styles.target} accessibilityLiveRegion="polite">
              {t("Looking for other routes…")}
            </Text>
          )}
          {better !== null && (
            <BetterDistance
              text={betterDistanceText(kindOf(view.request), better, units)}
              tryLabel={tryText(better, units)}
              onTry={() => {
                // How often the line is taken (TASK-234 C): an API before
                // it refuses the hint, and the app never knows.
                onSignal({
                  kind: "hint_taken",
                  ...drawnOf(view.request),
                  hint: "better_distance",
                  distance_m: view.request.distance_m,
                  to_m: better,
                });
                setLeft({ from: view.request, to: better });
                onTryDistance(better);
              }}
            />
          )}
          {liftPenLine}
          <Notes
            notes={toNotes(view.result.warnings)}
            all={allNotesOf === view.result}
            onShowAll={() => setAllNotesOf(view.result)}
          />
          {movedElsewhere && (
            <NoteRow
              note={{
                tone: "info",
                text: t("The shape does not fit there: this is the nearest place."),
              }}
            />
          )}
          <SportCaution activity={view.request.activity} />
          {figures}
          {save === undefined ? (
            startsHere && startButton
          ) : (
            <View style={styles.saveStart}>
              {save}
              {startsHere && startButton}
            </View>
          )}
          {onMove && (
            <Pressable
              style={[styles.secondary, styles.export]}
              onPress={onMove}
              accessibilityRole="button"
            >
              <Text style={styles.secondaryText}>{t("Move the shape")}</Text>
            </Pressable>
          )}
          <Pressable
            style={[styles.secondary, styles.export]}
            onPress={() => use("gpx", onExport)}
            disabled={exporting.status === "preparing"}
            accessibilityRole="button"
          >
            <Text style={styles.secondaryText}>
              {exporting.status === "preparing" ? t("Preparing GPX…") : t("Export GPX")}
            </Text>
          </Pressable>
          {exporting.status === "failed" && <Problem problem={exporting.problem} />}
        </View>
      );
    }
    case "failed":
      return (
        <>
          <Problem
            problem={view.problem}
            request={view.request}
            planDay={planDay}
            onRecordFreely={onRecordFreely}
            kind={kindOf(view.request)}
            activity={view.request.activity}
            asked={view.request.distance_m}
            units={units}
            onRetry={onRetry}
            // Never «Try» a figure anchored where it is (TASK-347 part D):
            // it would rescale it on the map.
            onTryDistance={
              isAnchored(view.request)
                ? undefined
                : (distanceM) => {
                    onSignal({
                      kind: "hint_taken",
                      ...drawnOf(view.request),
                      hint: "try_distance",
                      distance_m: view.request.distance_m,
                      to_m: distanceM,
                    });
                    onTryDistance(distanceM);
                  }
            }
            onPickShape={(shape) => {
              onSignal({
                kind: "hint_taken",
                shape,
                hint: "catalog_shape",
                distance_m: view.request.distance_m,
              });
              onPickShape(shape);
            }}
          />
          {liftPenLine}
        </>
      );
    default:
      return null;
  }
}

/** On or off, as the run's switches are (RunDashboard). */
function PenSwitch({
  label,
  on,
  onChange,
}: {
  label: string;
  on: boolean;
  onChange: (on: boolean) => void;
}) {
  return (
    <Pressable
      style={[styles.switch, on && styles.switchOn]}
      onPress={() => onChange(!on)}
      accessibilityRole="switch"
      accessibilityState={{ checked: on }}
      accessibilityLabel={label}
    >
      <Text style={styles.switchText}>{label}</Text>
      <Text style={[styles.switchState, on && styles.switchStateOn]}>
        {on ? t("On") : t("Off")}
      </Text>
    </Pressable>
  );
}

/**
 * A word with the pen up (TASK-198): the km of its letters, what the run
 * records, apart from the km walked between them; on a bike, ridden
 * (TASK-216). So a shape in pieces, between its parts (TASK-223). Nothing
 * for any other route, nor from an API that sends no walks. With «Miles»
 * the same in miles (TASK-182). Also under a word of «Explore» (TASK-279).
 */
export function PenSplit({
  result,
  activity,
  units,
}: {
  result: RouteResult;
  activity: Activity;
  units: Units;
}) {
  const split = penSplit(result);
  if (split === null) {
    return null;
  }
  const drawn = decimal(inUnits(split.lettersM, units));
  const between = decimal(inUnits(split.walksM, units));
  // Ridden on a bike, paddled or swum on the water (TASK-226, TASK-323),
  // walked on foot: each sport says it in src/sports.
  const sport = profileOf(activity);
  const texts =
    result.word !== null
      ? (sport.lettersBetween ?? ON_FOOT_LETTERS)
      : (sport.partsBetween ?? ON_FOOT_PARTS);
  return (
    <Text style={styles.target}>
      {t(
        units === "mi" ? texts.mi : texts.km,
        result.word !== null ? { letters: drawn, between } : { drawn, between },
      )}
    </Text>
  );
}

/** Under the shape field: the shape the words name, or why there is none. */
function ShapeNote({
  text,
  shape,
  reading,
}: {
  text: string;
  shape: Shape | null;
  reading: ShapeReadingState | null;
}) {
  if (shape !== null) {
    const name = shapeName(shape);
    // German writes «Herz» with a capital (TASK-210 F).
    return text.trim().toLowerCase() === name.toLowerCase() ? null : (
      <Text style={styles.note}>→ {name}</Text>
    );
  }
  switch (reading?.status) {
    case "unread":
      return (
        <Text style={styles.note}>{t("Press Done and the AI will read it.")}</Text>
      );
    case "reading":
      // A word may take the model 4–50 s: a bar, as for the route (TASK-058).
      return (
        <View style={styles.reading}>
          <Text style={styles.note}>{t("The AI is reading it…")}</Text>
          <ReadingBar />
        </View>
      );
    case "read":
      // What the model does not know it does not guess (AI.md, «Limiti»):
      // plainer words may work, or a shape of the catalogue, the tiles above.
      return (
        <Text style={styles.problem}>
          {t(
            "No shape in the catalogue for “{text}”. Describe what it looks like (“prancing horse”, not “Ferrari badge”), or pick one:",
            { text: text.trim() },
          )}
        </Text>
      );
    case "failed":
      return <Problem problem={reading.problem} />;
    default:
      return (
        <Text style={styles.problem}>
          {t("Unknown shape. Try: {list}.", { list: shapeList() })}
        </Text>
      );
  }
}

/**
 * Under the word field: how far the word needs, or why it cannot be drawn.
 * A distance too short for it can be raised with a tap.
 */
function WordNote({
  text,
  check,
  units,
  onDistance,
}: {
  text: string;
  check: WordCheck;
  units: Units;
  onDistance: (distanceM: number) => void;
}) {
  if (check.ok) {
    const letters = Array.from(check.word).length;
    return (
      <Text style={styles.note}>
        {units === "mi"
          ? tPlural(
              letters,
              "{count} letter: at least {mi} mi. A word takes a few minutes to draw.",
              "{count} letters: at least {mi} mi. A word takes a few minutes to draw.",
              { mi: milesAtLeast(wordDistanceM(check.word)) },
            )
          : tPlural(
              letters,
              "{count} letter: at least {km} km. A word takes a few minutes to draw.",
              "{count} letters: at least {km} km. A word takes a few minutes to draw.",
              { km: wordDistanceM(check.word) / 1000 },
            )}
      </Text>
    );
  }
  // An empty field is not a mistake: it says what to write.
  if (text.trim() === "") {
    return <Text style={styles.note}>{check.problem}</Text>;
  }
  const needs = check.needsDistanceM;
  // With «Miles» the next whole mile: never less than the word needs.
  const miles = needs === undefined ? 0 : Math.ceil(needs / METRES_PER_MILE - 1e-9);
  return (
    <View style={styles.problemBox}>
      <Text style={styles.problem}>{check.problem}</Text>
      {needs !== undefined && (
        <Pressable
          style={[styles.secondary, styles.choice]}
          onPress={() =>
            onDistance(units === "mi" ? tenthsToM(miles * 10, "mi") : needs)
          }
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>
            {units === "mi"
              ? t("Use {mi} mi", { mi: miles })
              : t("Use {km} km", { km: needs / 1000 })}
          </Text>
        </Pressable>
      )}
    </View>
  );
}

/** What the route draws, for the line under its distance: a figure drawn
 * by hand is a «Drawing» (TASK-320), known by the outline of its request
 * (TASK-331). */
function nameOf(request: AnyRouteRequest): string {
  if (isImageRequest(request)) {
    return isDrawnOutline(request.outline) ? t("Drawing") : t("Picture");
  }
  return routeName(request);
}

/** A route on the water (TASK-191), a swim too (TASK-323), or on the snow
 * (TASK-413 B): it follows no road, and has no turns. */
function placedFree(request: AnyRouteRequest): boolean {
  return isPlacedFree(request.activity);
}

/** The line under the route's distance: what it is, what it runs on, and
 * the distance asked for. */
function targetLine(request: AnyRouteRequest, units: Units): string {
  if (units === "mi") {
    const miles = { name: nameOf(request), mi: unitsNumber(request.distance_m, "mi") };
    if (isSnowshoeRoute(request.activity)) {
      return t("{name} · on the snow · target {mi} mi", miles);
    }
    return placedFree(request)
      ? t("{name} · on the water · target {mi} mi", miles)
      : t("{name} · on roads · target {mi} mi", miles);
  }
  const values = { name: nameOf(request), km: request.distance_m / 1000 };
  if (isSnowshoeRoute(request.activity)) {
    return t("{name} · on the snow · target {km} km", values);
  }
  return placedFree(request)
    ? t("{name} · on the water · target {km} km", values)
    : t("{name} · on roads · target {km} km", values);
}

function kindOf(request: AnyRouteRequest): ChoiceKind {
  return isImageRequest(request) ? "image" : request.word ? "word" : "shape";
}

/** What the API is doing, as it said on its last answer. */
function waitingText(
  { phase, request }: Extract<RouteState, { status: "waiting" }>,
  units: Units,
) {
  switch (phase) {
    case "sending":
    case "queued":
      // Not drawing yet: said as a runner would, with no «API» (TASK-317).
      if (isImageRequest(request)) {
        return t("Warming up: the picture…");
      }
      return request.word
        ? t("Warming up: “{word}”…", { word: request.word })
        : t("Warming up: {name}…", { name: routeName(request) });
    case "downloading_map":
      return t("Downloading map data for this area…");
    default:
      if (units === "mi") {
        const mi = unitsNumber(request.distance_m, "mi");
        if (isImageRequest(request)) {
          return t("Drawing the picture's outline, {mi} mi…", { mi });
        }
        return request.word
          ? t("Drawing “{word}”, {mi} mi…", { word: request.word, mi })
          : t("Drawing a {mi} mi {name}…", { mi, name: routeName(request) });
      }
      const km = request.distance_m / 1000;
      if (isImageRequest(request)) {
        return t("Drawing the picture's outline, {km} km…", { km });
      }
      return request.word
        ? t("Drawing “{word}”, {km} km…", { word: request.word, km })
        : t("Drawing a {km} km {name}…", { km, name: routeName(request) });
  }
}

function Problem({
  problem,
  kind,
  activity,
  asked,
  units = appUnits(),
  onTryDistance,
  onPickShape,
  onRetry,
  request,
  planDay = null,
  onRecordFreely,
}: {
  problem: RouteProblem;
  /** The request that failed, and the plan's run «Draw» was opened for
   * (TASK-600): the circle first, «Record freely», no distance far over
   * the day's. */
  request?: AnyRouteRequest;
  planDay?: PlanDay | null;
  onRecordFreely?: () => void;
  kind?: ChoiceKind;
  /** The request's: a distance offered is within its limits (TASK-190). */
  activity?: Activity;
  /** The request's distance: with «Miles» the one offered is another. */
  asked?: number;
  /** The app's, when the problem may name a distance (TASK-182). */
  units?: Units;
  onTryDistance?: (distanceM: number) => void;
  onPickShape?: (shape: Shape) => void;
  /** The same request again (TASK-256), where the problem allows it. */
  onRetry?: () => void;
}) {
  const words = problemText(problem, kind, activity, asked ?? null, units);
  const shown: PlanDayProblemText =
    request === undefined
      ? words
      : planDayProblem(words, problem, request, planDay ?? null);
  const { text, detail, tryDistanceM, pickShape, retry, circle, recordFreely } = shown;
  return (
    <View style={styles.problemBox}>
      <Text style={styles.problem}>{text}</Text>
      {retry && onRetry && (
        <Pressable
          style={[styles.secondary, styles.choice]}
          onPress={onRetry}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>{t("Try again")}</Text>
        </Pressable>
      )}
      {tryDistanceM !== undefined && onTryDistance && (
        <Pressable
          style={[styles.secondary, styles.choice]}
          onPress={() => onTryDistance(tryDistanceM)}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>{tryText(tryDistanceM, units)}</Text>
        </Pressable>
      )}
      {circle && onPickShape && (
        <Pressable
          style={[styles.secondary, styles.choice]}
          onPress={() => onPickShape("circle")}
          accessibilityRole="button"
          testID="plan-day-circle"
        >
          <Text style={styles.secondaryText}>{t("Try the circle")}</Text>
        </Pressable>
      )}
      {recordFreely && onRecordFreely && (
        <Pressable
          style={[styles.secondary, styles.choice]}
          onPress={onRecordFreely}
          accessibilityRole="button"
          testID="plan-day-record-freely"
        >
          <Text style={styles.secondaryText}>{t("Record freely")}</Text>
        </Pressable>
      )}
      {pickShape && onPickShape && (
        <ShapeChoices
          onPick={onPickShape}
          shapes={activity === undefined ? undefined : profileOf(activity).shapes}
        />
      )}
      {detail && <Text style={styles.detail}>{detail}</Text>}
    </View>
  );
}

/** The shapes of the catalogue, each writing itself in the shape field; a
 * sport's own when it has them (TASK-414). */
function ShapeChoices({
  onPick,
  shapes = PROPOSED_SHAPES,
}: {
  onPick: (shape: Shape) => void;
  shapes?: readonly Shape[];
}) {
  return (
    <View style={styles.choices}>
      {shapes.map((shape) => (
        <Pressable
          key={shape}
          style={[styles.secondary, styles.chip]}
          onPress={() => onPick(shape)}
          accessibilityRole="button"
        >
          <Text style={styles.secondaryText}>{shapeName(shape)}</Text>
        </Pressable>
      ))}
    </View>
  );
}

/** Under the route, the distance where the shape comes out better, and a
 * button that draws it there (TASK-234, ADR-0197). */
function BetterDistance({
  text,
  tryLabel,
  onTry,
}: {
  text: string;
  tryLabel: string;
  onTry: () => void;
}) {
  return (
    <View style={[styles.noteRow, styles.problemBox]}>
      <Text style={styles.noteText}>{text}</Text>
      <Pressable
        style={[styles.secondary, styles.choice]}
        onPress={onTry}
        accessibilityRole="button"
      >
        <Text style={styles.secondaryText}>{tryLabel}</Text>
      </Pressable>
    </View>
  );
}

/** What the sport tells under every route (TASK-377): a hike's trails can
 * be demanding. Nothing for a sport whose profile says nothing. */
function SportCaution({ activity }: { activity: Activity }) {
  const { caution } = profileOf(activity);
  return caution === undefined ? null : (
    <NoteRow note={{ tone: "caution", text: t(caution) }} />
  );
}

/**
 * The route's notes, the first two only (TASK-337): more pushed the map out
 * of sight. «Show more» opens the rest under them.
 */
function Notes({
  notes,
  all,
  onShowAll,
}: {
  notes: Note[];
  all: boolean;
  onShowAll: () => void;
}) {
  const shown = shownNotes(notes, all);
  return (
    <>
      {shown.map((note) => (
        <NoteRow key={note.text} note={note} />
      ))}
      {shown.length < notes.length && (
        <Pressable
          style={styles.moreNotes}
          onPress={onShowAll}
          hitSlop={space.sm}
          accessibilityRole="button"
        >
          <Text style={styles.moreNotesText}>{t("Show more")}</Text>
        </Pressable>
      )}
    </>
  );
}

const styles = StyleSheet.create({
  panel: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  // Section labels, uppercase and letter-spaced (tokens: fontSize.label).
  label: {
    color: color.textMuted,
    fontSize: fontSize.label,
    fontWeight: fontWeight.semibold,
    letterSpacing: 1.2,
  },
  section: {
    marginTop: space.lg,
  },
  titleRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  // On the screen's background the track needs a surface to show.
  kinds: {
    backgroundColor: color.surface,
  },
  wordField: {
    letterSpacing: 2,
  },
  field: {
    minHeight: MIN_TAP_SIZE,
    borderWidth: 1,
    borderColor: color.border,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: fontSize.input,
    color: color.text,
    backgroundColor: color.surface,
  },
  note: {
    color: color.textMuted,
  },
  switch: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
    marginTop: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  switchOn: {
    borderColor: color.borderStrong,
  },
  switchText: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  switchState: {
    color: color.textFaint,
    fontWeight: fontWeight.semibold,
  },
  switchStateOn: {
    color: color.text,
  },
  reading: {
    gap: space.sm,
  },
  draw: {
    minHeight: MIN_TAP_SIZE + space.md,
    alignItems: "center",
    justifyContent: "center",
    overflow: "hidden",
    borderRadius: radius.lg,
    backgroundColor: color.accent,
  },
  // Around «Draw» and «Start»: their corners, for the glass look's shadow.
  drawFrame: {
    borderRadius: radius.lg,
  },
  off: {
    opacity: 0.4,
  },
  sheen: {
    position: "absolute",
    top: 0,
    bottom: 0,
    left: 0,
    opacity: SHEEN_OPACITY,
    // Light over the yellow, in both tones.
    backgroundColor: color.onScrim,
  },
  score: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  scoreText: {
    flex: 1,
  },
  scoreValue: {
    fontSize: fontSize.detail,
    lineHeight: fontSize.detail + 2,
  },
  // «Save» and «Start» side by side, as wide each (a route from an edit).
  saveStart: {
    flexDirection: "row",
    gap: space.sm,
  },
  halfRow: {
    flex: 1,
  },
  // Dark on yellow: white does not reach the contrast minimum (ADR-0046).
  drawText: {
    color: color.onAccent,
    fontWeight: fontWeight.bold,
    fontSize: fontSize.input,
  },
  waiting: {
    flex: 1,
    color: color.text,
  },
  secondary: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.md,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  secondaryText: {
    color: color.text,
    fontWeight: fontWeight.bold,
  },
  export: {
    alignItems: "center",
    marginTop: space.sm,
  },
  result: {
    color: color.text,
    fontWeight: fontWeight.bold,
    fontSize: fontSize.display,
  },
  target: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  // A box as a note's (NoteRow), with a button under its words.
  noteRow: {
    paddingVertical: space.sm,
    paddingHorizontal: space.md,
    borderRadius: radius.sm,
    backgroundColor: color.surfaceRaised,
  },
  noteText: {
    color: color.text,
    fontSize: fontSize.small,
  },
  // A quiet line, not a button: it should take less room than a note.
  moreNotes: {
    alignSelf: "flex-start",
    paddingVertical: space.xs,
    paddingHorizontal: space.md,
  },
  moreNotesText: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    color: color.error,
  },
  problemBox: {
    gap: space.sm,
  },
  choice: {
    alignSelf: "flex-start",
  },
  choices: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  chip: {
    paddingHorizontal: space.md,
  },
  detail: {
    color: color.textFaint,
    fontSize: fontSize.detail,
  },
});
