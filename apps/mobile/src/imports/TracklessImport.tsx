import type { RunActivity, Visibility } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { SIGN_IN_TO_KEEP_RUNS, useActivitiesDoor } from "../activities/activitiesDoor";
import { heartReader } from "../health/heartModules";
import type { HeartReader, HeartSummary } from "../health/heartSamples";
import { tracklessHeart } from "../health/tracklessRead";
import { tracklessKey } from "../health/tracklessWorkouts";
import type { RouteWorkout } from "../health/workoutRoutes";
import { t } from "../i18n";
import { showSavedLogo } from "../intro/SavedLogo";
import { isPoolLength } from "../pool/poolSwim";
import { newPoolPost, type PoolPost, poolPostPhotos } from "../pool/PoolPostForm";
import { keepOrder } from "../social/drawingOrder";
import { keepForDrawing, sendWaitingDrawings } from "../social/drawingOutbox";
import { keepPhotos } from "../social/drawingPhotos";
import { useFollowsDoor } from "../social/followsDoor";
import type { PickPhoto } from "../social/PublicParts";
import { saveVisibility } from "../social/visibilityChoice";
import { color, fontSize, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import {
  pickOf,
  pickSport,
  saveTracklessAsChosen,
  type TracklessRequest,
} from "./healthTrackless";
import { ImportedMark } from "./ImportedMark";
import { TracklessImportForm } from "./TracklessImportForm";
import { TracklessPostForm } from "./TracklessPostForm";

/** The sport the post of `request` says. */
export function activityOf(request: TracklessRequest): RunActivity {
  if (request.kind === "gym") {
    return "gym";
  }
  return request.kind === "pool" ? "swimming" : (request.body.activity ?? "stretching");
}

type Props = {
  /** The workout picked, as the list has it. */
  workout: RouteWorkout;
  /** Who sees its post when nothing is changed: «Everyone» from the Feed's
   * «+», else the last choice saved, as every import. */
  visibility?: Visibility;
  /** Saved: it is in «My activities». */
  onDone: () => void;
  /** «Back to the list», nothing saved. */
  onCancel: () => void;
  /** The fakes of the tests. */
  heart?: HeartReader | null;
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  nowMs?: () => number;
};

/**
 * A workout of Apple Health with no route, from the tap on its row to «My
 * activities» (TASK-672 part A2, ADR-0489; the user's choices 2–4): the
 * heart rate of its time is read from Health, then the form without a map
 * (TracklessImportForm) with the form of its post under it, marked
 * «Imported». «Add» sends the workout under the key of Health's own id,
 * with «Show heart rate» as it was left, then its post as every workout
 * without a track has it: title, description, photos and who sees it.
 * Nothing leaves the phone before «Add».
 */
export function TracklessImport({
  workout,
  visibility,
  onDone,
  onCancel,
  heart: reader = heartReader(),
  pick,
  fetchFn,
  apiKey,
  nowMs = Date.now,
}: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const { owner, refresh } = useActivitiesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const picked = pickOf(workout);
  const key = tracklessKey(workout.id);
  // Undefined while Health is being read.
  const [heart, setHeart] = useState<HeartSummary | null | undefined>(undefined);
  const [post, setPost] = useState<PoolPost>(() => {
    const fresh = newPoolPost(owner);
    return {
      ...fresh,
      choice: {
        ...fresh.choice,
        activity: pickSport(picked) ?? fresh.choice.activity,
        visibility: visibility ?? fresh.choice.visibility,
      },
    };
  });
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);
  const [now] = useState(nowMs);
  const live = useRef(true);

  useEffect(() => {
    live.current = true;
    void tracklessHeart(reader, workout.startMs, workout.endMs).then((found) => {
      if (live.current) {
        setHeart(found);
      }
    });
    return () => {
      live.current = false;
    };
    // Once, for the workout picked.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  async function add(request: TracklessRequest) {
    if (apiUrl === null || token === null || owner === null || key === null) {
      return;
    }
    setBusy(true);
    setFailed(false);
    const outcome = await saveTracklessAsChosen(apiUrl, token, key, request, {
      fetchFn,
    });
    if (outcome.kind !== "ok") {
      if (live.current) {
        setBusy(false);
        setFailed(true);
      }
      return;
    }
    // Its post, as a workout's of MuW: the choice, the photos in their
    // places and their order wait in the drawings' own file, and go now or
    // when there is a network.
    const choice = { ...post.choice, activity: activityOf(request) };
    const { photos, order } = poolPostPhotos(post);
    keepPhotos(owner, key, photos);
    if (order !== null) {
      keepOrder(owner, key, order);
    }
    keepForDrawing({ owner, key, ...choice });
    saveVisibility(owner, choice.visibility);
    await sendWaitingDrawings(apiUrl, token, owner, { fetchFn });
    refresh();
    showSavedLogo();
    if (live.current) {
      setBusy(false);
      onDone();
    }
  }

  const back = (
    <Tap
      style={styles.back}
      onPress={onCancel}
      disabled={busy}
      accessibilityRole="button"
      accessibilityState={{ disabled: busy }}
      testID="trackless-back"
    >
      <Text style={styles.backText}>{t("Back to the list")}</Text>
    </Tap>
  );

  if (token === null || owner === null) {
    return (
      <View style={styles.card} testID="trackless-import">
        <Text style={styles.help}>{t(SIGN_IN_TO_KEEP_RUNS)}</Text>
        {back}
      </View>
    );
  }
  if (heart === undefined) {
    return (
      <View style={styles.card} testID="trackless-import">
        <Text style={styles.help}>{t("Loading…")}</Text>
      </View>
    );
  }
  return (
    <View style={styles.card} testID="trackless-import">
      <ImportedMark />
      <TracklessImportForm
        pick={picked}
        sourceName={workout.sourceName}
        kcal={workout.kcal ?? null}
        // A pool the API would not take is none: the form asks it.
        healthPoolLengthM={
          workout.poolLengthM != null && isPoolLength(workout.poolLengthM)
            ? workout.poolLengthM
            : null
        }
        heart={heart}
        nowMs={now}
        busy={busy}
        failed={failed}
        onAdd={(request) => void add(request)}
        onSport={(sport) =>
          setPost((before) => ({
            ...before,
            choice: { ...before.choice, activity: sport },
          }))
        }
      >
        <TracklessPostForm
          post={post}
          onPost={setPost}
          disabled={busy}
          pick={pick}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      </TracklessImportForm>
      {back}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  help: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  back: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  backText: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
});
