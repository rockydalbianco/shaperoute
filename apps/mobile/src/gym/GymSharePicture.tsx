import { forwardRef, useEffect, useState } from "react";
import { PixelRatio, StyleSheet, View } from "react-native";

import type { GymSession } from "@shaperoute/shared-types";

import { dayLabel } from "../activities/activityText";
import { fetchGymSession } from "../api/gym";
import { useBody } from "../body/useBody";
import { useLanguage } from "../i18n/useLanguage";
import { useFollowsDoor } from "../social/followsDoor";
import { useUnits } from "../units/useUnits";
import { gymKcal, gymKcalLabel } from "./gymKcal";
import { GymShareCard } from "./GymShareCard";
import {
  GYM_CARD_WIDTH,
  GYM_SHARE_PIXELS,
  gymCardHeight,
  gymShareCard,
  type GymShareFormat,
  gymShareTitle,
} from "./gymShareModel";
import type { GymSharePhoto } from "./gymSharePhoto";
import { GymTile } from "./GymTile";
import { mainExercises } from "./mainExercises";

/** What the card of the workout needs beside the workout (TASK-669). */
export type GymShareCardOf = {
  format: GymShareFormat;
  /** Whose workout it is: the account's name. */
  name: string;
  /** The post's title, as the page has it. */
  title: string | null;
  /** When it began, when the page knows; else the API's. */
  startedAt?: string;
  /** The photo at the top of a Story (part A2): the page's choice. Null or
   * absent, the card alone. */
  photo?: GymSharePhoto | null;
};

type Props = {
  /** The workout's key; null before «Save». */
  gymKey: string | null;
  durationS: number;
  width: number;
  height: number;
  /** The card in place of the tile (TASK-669 part A1), `width` wide: its
   * height is its format's. Absent, the tile as before. */
  card?: GymShareCardOf;
  /** The card's photo at this address is drawn, or did not open. */
  onPhotoLoad?: (uri: string) => void;
  onPhotoError?: (uri: string) => void;
  /** For the tests: the API asked with this instead of `fetch`. */
  fetchFn?: typeof fetch;
};

/**
 * How a View of `width` × `height` is shown `scale` times its size from its
 * top left corner: a View is scaled about its middle.
 */
function fromCorner(width: number, height: number, scale: number) {
  return [
    { translateX: (width * (scale - 1)) / 2 },
    { translateY: (height * (scale - 1)) / 2 },
    { scale },
  ];
}

/**
 * The picture shared of a workout at the gym. Its yellow tile (TASK-385
 * part D, the user's «Prima foto, se no riquadro»), with the main exercises
 * and the energy (part C) once the API gives them to its owner, as they
 * were logged; or, with `card`, the Feed's card as a picture (TASK-669
 * part A1, ADR-0487, the user's «come da post di MuW», 2026-12-22), which
 * shows no more than the post does (`gymShareCard`). The ref is the View
 * the picture is taken of, as PostImage's. With `card` that View is laid
 * out at its format's own pixels (`GYM_SHARE_PIXELS`), whatever size the
 * page shows it at: a picture is taken at the phone's pixels a point, so
 * the PNG is 1080 wide on every phone, with nothing asked of `sharePicture`.
 * A Story takes the photo the page gives it at its top (part A2), inside
 * the View the picture is taken of, and has fewer exercises under it (part
 * A2b).
 */
export const GymSharePicture = forwardRef<View, Props>(function GymSharePicture(
  { gymKey, durationS, width, height, card, onPhotoLoad, onPhotoError, fetchFn },
  ref,
) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const language = useLanguage();
  const units = useUnits();
  const body = useBody();
  const [session, setSession] = useState<GymSession | null>(null);
  useEffect(() => {
    if (gymKey === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGymSession(apiUrl, token, gymKey, { fetchFn }).then((outcome) => {
      if (live && outcome.kind === "ok") {
        setSession(outcome.value);
      }
    });
    return () => {
      live = false;
    };
  }, [gymKey, apiUrl, token, fetchFn]);
  const year = new Date().getFullYear();
  if (card !== undefined) {
    const cardHeight = gymCardHeight(card.format);
    const photo = card.photo ?? null;
    // The picture's size in points: its format's pixels on this phone.
    const pixels = GYM_SHARE_PIXELS[card.format];
    const own = {
      width: pixels.width / PixelRatio.get(),
      height: pixels.height / PixelRatio.get(),
    };
    const shown = width / own.width;
    return (
      <View style={{ width, height: own.height * shown }} testID="gym-share-card-frame">
        {/* The picture at its own size, shown as large as the page has
            room for: the picture taken of it does not see this. */}
        <View
          style={[
            styles.scaled,
            own,
            { transform: fromCorner(own.width, own.height, shown) },
          ]}
        >
          {/* Android draws a View it can fold away into its parent: the
              picture would come out empty. */}
          <View
            ref={ref}
            collapsable={false}
            style={[styles.picture, own]}
            testID="gym-share-picture"
          >
            {/* The card is drawn 360 points wide: three pixels a point make
                it the picture, any other phone shows it larger or smaller. */}
            <View
              style={[
                styles.scaled,
                {
                  width: GYM_CARD_WIDTH,
                  height: cardHeight,
                  transform: fromCorner(
                    GYM_CARD_WIDTH,
                    cardHeight,
                    own.width / GYM_CARD_WIDTH,
                  ),
                },
              ]}
            >
              <GymShareCard
                format={card.format}
                name={card.name}
                day={dayLabel(card.startedAt ?? session?.started_at ?? "")}
                title={gymShareTitle(card.title)}
                card={gymShareCard({
                  session,
                  durationS,
                  format: card.format,
                  // Under its photo a Story has room for fewer exercises.
                  photo: photo !== null,
                  body,
                  year,
                  units,
                  language,
                })}
                photo={photo}
                {...(onPhotoLoad === undefined ? {} : { onPhotoLoad })}
                {...(onPhotoError === undefined ? {} : { onPhotoError })}
              />
            </View>
          </View>
        </View>
      </View>
    );
  }
  const sets = session?.sets ?? null;
  const names = sets === null ? [] : mainExercises(sets, language);
  const kcal =
    sets === null ? null : gymKcalLabel(gymKcal(sets, durationS, body, year));
  return (
    // Android draws a View it can fold away into its parent: the picture
    // would come out empty.
    <View ref={ref} collapsable={false} testID="gym-share-picture">
      <GymTile
        width={width}
        height={height}
        durationS={durationS}
        exercises={names}
        kcal={kcal}
      />
    </View>
  );
});

const styles = StyleSheet.create({
  scaled: {
    position: "absolute",
    left: 0,
    top: 0,
  },
  picture: {
    overflow: "hidden",
  },
});
