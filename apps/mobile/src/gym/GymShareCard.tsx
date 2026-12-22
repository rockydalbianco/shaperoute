import { useState } from "react";
import { Image, StyleSheet, Text, type TextProps, View } from "react-native";

import { t } from "../i18n";
import { HeartBadge } from "../intro/HeartBadge";
import { NIGHT } from "../share/videoStyle";
import { GYM } from "../sports/gym";
import { SportIcon } from "../sportSigns/SportIcon";
import { font, radius, space } from "../theme/tokens";
import { HERO_HALO_SHARE } from "../ui/HeroCard";
import { tintOver } from "../ui/tint";
import { type Part, partsOf, type Shade } from "./figureParts";
import {
  GYM_CARD_WIDTH,
  gymCardHeight,
  type GymShareCardModel,
  type GymShareFormat,
  type GymShareNumber,
  type GymShareRow,
  moreLabel,
} from "./gymShareModel";
import {
  GYM_STORY_PHOTO_HEIGHT,
  gymCardFace,
  type GymSharePhoto,
  photoPlace,
} from "./gymSharePhoto";
import { FRAMES, type Move, MOVE_BOX, moveOf } from "./moves";
import { BODY_BOX, MUSCLE_ZONES, placeShape, type Shape } from "./MuscleMap";
import { type BodySide, type Muscle, MUSCLE_SIDE, type Worked } from "./muscles";

/** The colour of each number: the Feed's (`GymFeedSummary`), on the night. */
export const GYM_SHARE_NUMBER_COLOUR: Readonly<Record<GymShareNumber["key"], string>> =
  {
    time: NIGHT.readiness.easy,
    energy: NIGHT.energy,
    lifted: NIGHT.readiness.train,
    heart: NIGHT.readiness.heart,
  };

/** The halo at the top of the card: the yellow over its ground, as the
 * halo of the app's large cards (`HeroCard`). */
export const GYM_SHARE_HALO = tintOver(NIGHT.accent, NIGHT.background, HERO_HALO_SHARE);

/** The halo's width, as a share of the card's (`HeroCard`'s own). */
const HALO = GYM_CARD_WIDTH * 0.7;

/**
 * What changes with the format: a Story has room for a larger body. The
 * heights add up to a little less than the card's, 438 of 450 for a post
 * and 622 of 640 for a Story with every row and «+ N more»: the last line
 * is never cut.
 */
const LAYOUT: Readonly<
  Record<GymShareFormat, { body: number; dumbbell: number; pad: number; gap: number }>
> = {
  post: { body: 96, dumbbell: 72, pad: space.lg, gap: space.md },
  story: { body: 144, dumbbell: 96, pad: space.xl, gap: space.lg },
};

/** The side of an exercise's figure, and of the square it sits in. */
const FIGURE = 28;
const FIGURE_BOX = 34;
const AVATAR = 36;

/** The pose a figure is drawn in: halfway through, where the effort is
 * (`ExerciseFigure`'s still frame). */
const STILL_FRAME = FRAMES / 2;

/** A figure's shades as `ExerciseFigure` has them, on the night. */
const SHADES: Readonly<Record<Shade, string>> = {
  frame: NIGHT.borderStrong,
  pad: NIGHT.border,
  cable: NIGHT.textMuted,
  plate: NIGHT.borderStrong,
  near: NIGHT.text,
  far: NIGHT.textFaint,
  load: NIGHT.accent,
};

/** The card's words: a picture, the same whatever text size the phone is
 * set to, so they do not grow with it. */
function Words(props: TextProps) {
  return <Text allowFontScaling={false} {...props} />;
}

/** Where a part of a figure is at the still frame, `scale` times its box. */
function partStyle(part: Part, scale: number) {
  const backgroundColor = SHADES[part.shade];
  if (part.kind === "stroke") {
    const [ax, ay] = part.from[STILL_FRAME];
    const [bx, by] = part.to[STILL_FRAME];
    const thickness = part.width * scale;
    const length = Math.hypot(bx - ax, by - ay) * scale + thickness;
    return {
      left: ((ax + bx) / 2) * scale - length / 2,
      top: ((ay + by) / 2) * scale - thickness / 2,
      width: length,
      height: thickness,
      borderRadius: thickness / 2,
      backgroundColor,
      transform: [{ rotate: `${(Math.atan2(by - ay, bx - ax) * 180) / Math.PI}deg` }],
    };
  }
  const [x, y] = part.at[STILL_FRAME];
  const width = (part.kind === "disc" ? part.radius * 2 : part.width) * scale;
  const height = (part.kind === "disc" ? part.radius * 2 : part.height) * scale;
  return {
    left: x * scale - width / 2,
    top: y * scale - height / 2,
    width,
    height,
    borderRadius: Math.min(width, height) / 2,
    backgroundColor,
    ...(part.kind === "block" && part.angle !== 0
      ? { transform: [{ rotate: `${part.angle}deg` }] }
      : {}),
  };
}

/** An exercise's figure, still: the card is a picture (TASK-669, decided
 * by the agent on the user's behalf). */
function StillFigure({ move }: { move: Move }) {
  const scale = FIGURE / MOVE_BOX;
  return (
    <View style={styles.figure} testID="gym-share-figure">
      {partsOf(move).map((part, index) => (
        <View key={index} style={[styles.part, partStyle(part, scale)]} />
      ))}
    </View>
  );
}

/** A block of the body and its mirror on the other half. */
function both(x: number, y: number, w: number, h: number, r: number): Shape[] {
  return [
    [x, y, w, h, r],
    [BODY_BOX.width - x - w, y, w, h, r],
  ];
}

/** The body, the head first: the blocks of the guide's body, which
 * `MuscleMap.tsx` keeps to itself. A test holds the two together. */
const BODY: readonly Shape[] = [
  [13.5, 1.5, 13, 13, 6.5],
  [10, 17, 20, 34, 5],
  ...both(2, 18, 6.5, 32, 3.25),
  ...both(10, 52, 9.5, 24, 4.75),
  ...both(11, 77, 8, 24, 4),
];

/** One side of the body, `height` tall: the main muscles filled, those
 * that help with an outline, as the guide's body (`MuscleMap`). */
function Body({
  side,
  worked,
  height,
}: {
  side: BodySide;
  worked: Worked;
  height: number;
}) {
  const scale = height / BODY_BOX.height;
  const here = (muscles: readonly Muscle[]) =>
    muscles.filter((muscle) => MUSCLE_SIDE[muscle] === side);
  return (
    <View
      style={{ width: BODY_BOX.width * scale, height }}
      testID={`gym-share-body-${side}`}
    >
      {BODY.map((shape, index) => (
        <View
          key={`body-${index}`}
          style={[
            styles.part,
            styles.bodyPart,
            { borderWidth: Math.max(1, scale * 0.7) },
            // The back of the head is hair: filled, so the two sides differ.
            index === 0 && side === "back" && styles.hair,
            placeShape(shape, scale),
          ]}
        />
      ))}
      {here(worked.secondary).flatMap((muscle) =>
        MUSCLE_ZONES[muscle].map((shape, index) => (
          <View
            key={`also-${muscle}-${index}`}
            style={[
              styles.part,
              styles.also,
              { borderWidth: Math.max(1.5, scale * 1.4) },
              placeShape(shape, scale),
            ]}
            testID={index === 0 ? `gym-share-also-${muscle}` : undefined}
          />
        )),
      )}
      {here(worked.primary).flatMap((muscle) =>
        MUSCLE_ZONES[muscle].map((shape, index) => (
          <View
            key={`main-${muscle}-${index}`}
            style={[styles.part, styles.main, placeShape(shape, scale)]}
            testID={index === 0 ? `gym-share-main-${muscle}` : undefined}
          />
        )),
      )}
    </View>
  );
}

function Numbers({
  numbers,
  centred = false,
}: {
  numbers: readonly GymShareNumber[];
  /** In the middle of their half, on the card without exercises. */
  centred?: boolean;
}) {
  return (
    <>
      {numbers.map((number) => (
        <View
          key={number.key}
          style={[styles.number, centred && styles.numberCentred]}
          testID={`gym-share-${number.key}`}
        >
          <Words style={styles.label} numberOfLines={1}>
            {number.label}
          </Words>
          <Words
            style={[styles.value, { color: GYM_SHARE_NUMBER_COLOUR[number.key] }]}
            numberOfLines={1}
          >
            {number.value}
          </Words>
        </View>
      ))}
    </>
  );
}

function Row({ row }: { row: GymShareRow }) {
  const move = row.exercise === undefined ? null : moveOf(row.exercise);
  return (
    <View style={styles.row} testID="gym-share-exercise">
      <View style={styles.figureBox}>
        {move === null ? (
          <SportIcon
            activity={GYM.activity}
            size={FIGURE - space.sm}
            tint={NIGHT.textMuted}
            testID="gym-share-figure-none"
          />
        ) : (
          <StillFigure move={move} />
        )}
      </View>
      <Words style={styles.name} numberOfLines={1}>
        {row.name}
      </Words>
      {row.count !== null && <Words style={styles.count}>{row.count}</Words>}
      <Words
        style={[styles.set, row.marked && styles.bestSet]}
        testID={row.marked ? "gym-share-best-set" : "gym-share-set"}
      >
        {row.best}
      </Words>
    </View>
  );
}

type FaceProps = {
  format: GymShareFormat;
  /** Whose workout it is: the account's name. */
  name: string;
  /** Its day, «Tue 22 Dec 2026»; "" when nobody knows it. */
  day: string;
  /** The post's title; null without one: the card says «Gym». */
  title: string | null;
  card: GymShareCardModel;
};

type Props = FaceProps & {
  /** The photo at the top of a Story (part A2): the first of the post, or
   * one chosen from the phone. Null or absent, and on a post, none. */
  photo?: GymSharePhoto | null;
  /** The photo at this address is drawn: the picture can be taken. */
  onPhotoLoad?: (uri: string) => void;
  /** The photo at this address did not open. */
  onPhotoError?: (uri: string) => void;
};

/**
 * The photo in its band at the top of a Story: as wide as the card, cut to
 * the band and never stretched (`photoPlace`), on the night's ground until
 * it comes. A photo of the phone or of the API is a JPEG already turned
 * upright and without EXIF (`shrinkPhoto`, and the API does the same).
 */
function Photo({
  photo,
  onLoad,
  onError,
}: {
  photo: GymSharePhoto;
  onLoad: ((uri: string) => void) | undefined;
  onError: ((uri: string) => void) | undefined;
}) {
  // The size the photo said it has, with the photo it is of: another photo
  // starts in the band again.
  const [size, setSize] = useState<{
    uri: string;
    width: number;
    height: number;
  } | null>(null);
  return (
    <View
      style={[
        styles.photoBand,
        { width: GYM_CARD_WIDTH, height: GYM_STORY_PHOTO_HEIGHT },
      ]}
      testID="gym-share-photo-band"
    >
      <Image
        source={photo}
        style={[
          styles.photo,
          photoPlace(size !== null && size.uri === photo.uri ? size : null),
        ]}
        resizeMode="cover"
        onLoad={(event) => {
          // A platform that does not say the size leaves the photo in the
          // band, cut at its middle.
          const said = event.nativeEvent.source as
            { width?: unknown; height?: unknown } | undefined;
          if (typeof said?.width === "number" && typeof said.height === "number") {
            setSize({ uri: photo.uri, width: said.width, height: said.height });
          }
          onLoad?.(photo.uri);
        }}
        onError={() => onError?.(photo.uri)}
        accessibilityIgnoresInvertColors
        testID="gym-share-photo"
      />
    </View>
  );
}

/**
 * The card shared of a workout at the gym, with its photo on a Story that
 * has one (TASK-669 part A2, the user's «Sì, così», 2026-12-22): the photo
 * in a band at the top, and under it the card as a post has it, which is
 * what a Story has room for then. Without a photo, and on a post, the card
 * alone, as part A1 made it.
 */
export function GymShareCard({
  photo = null,
  onPhotoLoad,
  onPhotoError,
  ...face
}: Props) {
  const shown = face.format === "story" ? photo : null;
  if (shown === null) {
    return <Face {...face} />;
  }
  return (
    <View
      style={[
        styles.story,
        { width: GYM_CARD_WIDTH, height: gymCardHeight(face.format) },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="gym-share-story"
    >
      <Photo photo={shown} onLoad={onPhotoLoad} onError={onPhotoError} />
      <Face {...face} format={gymCardFace(face.format, true)} />
    </View>
  );
}

/**
 * The card shared of a workout at the gym (TASK-669 part A1, ADR-0487, the
 * user's «come da post di MuW, non un poster giallo e basta», 2026-12-22):
 * who and when, its title, the body with the muscles worked beside the
 * Feed's large numbers, each exercise with its still figure and its best
 * set marked, «+ N more», and `getmuw.app` with the logo. With the
 * exercises hidden, the time and the heart rate alone, the dumbbell in
 * place of the body. Always on the night's palette, whatever tone the app
 * is shown in, as the videos: the picture is for whoever looks at it. Laid
 * out `GYM_CARD_WIDTH` wide on every phone; the page shows it smaller.
 * Only a picture: a screen reader hears the page's words, not these.
 */
function Face({ format, name, day, title, card }: FaceProps) {
  const layout = LAYOUT[format];
  const kind = t(GYM.name);
  const more = moreLabel(card.more);
  const dumbbell = (
    <SportIcon
      activity={GYM.activity}
      size={layout.dumbbell}
      tint={NIGHT.accent}
      testID="gym-share-dumbbell"
    />
  );
  return (
    <View
      style={[
        styles.card,
        {
          width: GYM_CARD_WIDTH,
          height: gymCardHeight(format),
          padding: layout.pad,
          gap: layout.gap,
        },
      ]}
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      testID="gym-share-card"
    >
      <View style={styles.halo} testID="gym-share-halo" />
      <View style={styles.head}>
        <View style={styles.avatar}>
          <Words style={styles.initial}>{name.charAt(0).toUpperCase()}</Words>
        </View>
        <View style={styles.who}>
          <Words style={styles.owner} numberOfLines={1} testID="gym-share-name">
            {name}
          </Words>
          <Words style={styles.day} numberOfLines={1} testID="gym-share-day">
            {title === null ? day : [kind, day].filter((one) => one !== "").join(" · ")}
          </Words>
        </View>
        <View style={styles.brand}>
          <HeartBadge size={space.xl} />
          <Words style={styles.brandName}>MuW</Words>
        </View>
      </View>
      <Words style={styles.title} numberOfLines={1} testID="gym-share-title">
        {title ?? kind}
      </Words>
      {card.exercises ? (
        <>
          <View style={styles.top}>
            {card.worked === null ? (
              dumbbell
            ) : (
              <View style={styles.bodies} testID="gym-share-muscles">
                <Body side="front" worked={card.worked} height={layout.body} />
                <Body side="back" worked={card.worked} height={layout.body} />
              </View>
            )}
            <View style={styles.numbers}>
              <Numbers numbers={card.numbers} />
            </View>
          </View>
          <View style={styles.rows}>
            {card.rows.map((row, index) => (
              <Row key={`${row.name}-${index}`} row={row} />
            ))}
            {more !== null && (
              <Words style={styles.more} testID="gym-share-more">
                {more}
              </Words>
            )}
          </View>
        </>
      ) : (
        <View style={styles.short} testID="gym-share-short">
          {dumbbell}
          <View style={styles.shortNumbers}>
            <Numbers numbers={card.numbers} centred />
          </View>
        </View>
      )}
      <View style={styles.foot}>
        <HeartBadge size={space.lg} />
        <Words style={styles.site} testID="gym-share-site">
          getmuw.app
        </Words>
      </View>
    </View>
  );
}

// The card is a picture of MuW, the same in any tone: every colour is the
// night's (`NIGHT`), never `color`, which follows the phone.
const styles = StyleSheet.create({
  card: {
    overflow: "hidden",
    backgroundColor: NIGHT.background,
  },
  story: {
    overflow: "hidden",
    backgroundColor: NIGHT.background,
  },
  // The photo's room, whatever the photo's own shape: what is outside it is
  // cut. The ground shows only until the photo comes.
  photoBand: {
    overflow: "hidden",
    backgroundColor: NIGHT.surface,
  },
  photo: {
    position: "absolute",
  },
  // Round and half out of the top corner, as `HeroCard`'s; flat, the app
  // has no gradient.
  halo: {
    position: "absolute",
    top: -HALO / 2,
    right: -GYM_CARD_WIDTH * 0.2,
    width: HALO,
    height: HALO,
    borderRadius: radius.pill,
    backgroundColor: GYM_SHARE_HALO,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    backgroundColor: NIGHT.accent,
  },
  initial: {
    ...font.cardTitle,
    color: NIGHT.onAccent,
  },
  who: {
    flex: 1,
  },
  owner: {
    ...font.body,
    color: NIGHT.text,
  },
  day: {
    ...font.detail,
    color: NIGHT.textMuted,
  },
  brand: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs,
  },
  brandName: {
    ...font.cardTitle,
    color: NIGHT.text,
  },
  title: {
    ...font.title,
    color: NIGHT.text,
  },
  top: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.lg,
  },
  bodies: {
    flexDirection: "row",
    gap: space.sm,
  },
  part: {
    position: "absolute",
  },
  bodyPart: {
    borderColor: NIGHT.borderStrong,
  },
  hair: {
    backgroundColor: NIGHT.borderStrong,
  },
  main: {
    backgroundColor: NIGHT.muscle,
  },
  also: {
    borderColor: NIGHT.muscle,
  },
  numbers: {
    flex: 1,
    flexDirection: "row",
    flexWrap: "wrap",
    rowGap: space.sm,
  },
  number: {
    width: "50%",
  },
  numberCentred: {
    alignItems: "center",
  },
  label: {
    ...font.detail,
    color: NIGHT.textMuted,
  },
  value: {
    ...font.heading,
    fontVariant: ["tabular-nums"],
  },
  rows: {
    gap: space.sm,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    padding: space.xs + 1,
    paddingRight: space.md,
    borderRadius: radius.md,
    backgroundColor: NIGHT.surface,
  },
  figureBox: {
    width: FIGURE_BOX,
    height: FIGURE_BOX,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.sm,
    backgroundColor: NIGHT.surfaceRaised,
  },
  figure: {
    width: FIGURE,
    height: FIGURE,
  },
  name: {
    ...font.small,
    flex: 1,
    color: NIGHT.text,
  },
  count: {
    ...font.detail,
    color: NIGHT.textMuted,
  },
  set: {
    ...font.detail,
    color: NIGHT.textMuted,
    paddingHorizontal: space.sm,
    paddingVertical: 2,
    borderRadius: radius.pill,
    overflow: "hidden",
    backgroundColor: NIGHT.surfaceRaised,
    fontVariant: ["tabular-nums"],
  },
  bestSet: {
    color: NIGHT.onAccent,
    backgroundColor: NIGHT.accent,
  },
  more: {
    ...font.detail,
    color: NIGHT.textMuted,
    paddingLeft: space.xs,
  },
  short: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    gap: space.xl,
  },
  shortNumbers: {
    alignSelf: "stretch",
    flexDirection: "row",
    justifyContent: "center",
  },
  foot: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.xs + 2,
    marginTop: "auto",
  },
  site: {
    ...font.detail,
    color: NIGHT.textMuted,
  },
});
