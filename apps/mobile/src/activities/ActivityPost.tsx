import { drawsRoute, mayBePosted } from "../routesOnly/routePosts";
import type { LatLon } from "@shaperoute/shared-types";
import { useState } from "react";
import { Keyboard, StyleSheet, Text, View } from "react-native";

import { type Activity, isImported } from "../api/activities";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { PublicRow } from "../social/PublicRow";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { menuChoice } from "./ActivityMenu";
import { ActivitySheet } from "./ActivitySheet";

/** How much of the screen the form of the post may take in its sheet. */
export const EDIT_FORM_SHARE = 0.7;

/**
 * What opens the form of an activity's post says what it does (TASK-546,
 * ADR-0431): «Post to Feed» while nobody else sees the activity, «Edit
 * post» once it is in the Feed.
 */
export function postLabel(inFeed: boolean): string {
  return inFeed ? t("Edit post") : t("Post to Feed");
}

type SheetProps = {
  visible: boolean;
  /** «Done», a tap over the sheet, or Android's back. */
  onClose: () => void;
  activityKey: string;
  /** Others saw the activity when the sheet was opened: its heading. */
  inFeed: boolean;
  /** A run from a file of another app. */
  imported: boolean;
  /** The run's line and turn: a photo added in the form can carry its
   * drawing (TASK-348). */
  track: readonly LatLon[] | null;
  rotationDeg: number | null;
  /** It followed a route (`DrawingForm`). */
  drawn?: boolean;
  /** The post's title as the form has it (TASK-456). */
  onTitle?: (title: string | null) => void;
};

/**
 * The form of an activity's post in a sheet (TASK-117, TASK-456), as the
 * card of the activity opened it: to open the activity to the others,
 * title it, tell it, add photos. One sheet for the card and for the «…»
 * of a row of the list (TASK-546). What is being typed goes before the
 * sheet does.
 */
export function PostSheet({
  visible,
  onClose,
  activityKey,
  inFeed,
  imported,
  track,
  rotationDeg,
  drawn,
  onTitle,
}: SheetProps) {
  function done() {
    Keyboard.dismiss();
    onClose();
  }
  return (
    <ActivitySheet visible={visible} onClose={done} testID="edit-post-sheet">
      <View style={styles.head}>
        <Text style={styles.title} accessibilityRole="header">
          {postLabel(inFeed)}
        </Text>
        <Tap
          style={styles.done}
          onPress={done}
          accessibilityRole="button"
          hitSlop={space.sm}
        >
          <Text style={styles.doneText}>{t("Done")}</Text>
        </Tap>
      </View>
      <PublicRow
        activityKey={activityKey}
        imported={imported}
        track={track}
        rotationDeg={rotationDeg}
        drawn={drawn}
        formShare={EDIT_FORM_SHARE}
        onTitle={onTitle}
      />
    </ActivitySheet>
  );
}

type ChoiceProps = {
  activity: Activity;
  /** Others see the activity: «Public» on its row. */
  inFeed: boolean;
  /** The sheet went down: the «…» it was opened from goes with it. */
  onClosed: () => void;
};

/**
 * «Post to Feed» in the «…» of a row of «My activities» (TASK-546): the
 * form of the activity's post, without opening it on the map first; «Edit
 * post» on an activity that is in the Feed already. The form has the line
 * the list drew, as «Already recorded» in the Feed's «+» does. Only with
 * an account: a post is the account's.
 */
export function ActivityPostChoice({ activity, inFeed, onClosed }: ChoiceProps) {
  const { account } = useFollowsDoor();
  // What the sheet is headed, as its row said when it was tapped: the
  // heading stays while the form changes who sees the activity.
  const [open, setOpen] = useState<{ inFeed: boolean } | null>(null);
  // One already in the Feed can always be changed or made private; made
  // private here, its form stays until it is closed.
  if (
    account.state.status !== "signedIn" ||
    (open === null && !inFeed && !mayBePosted(activity))
  ) {
    return null;
  }
  return (
    <>
      <Tap
        style={menuChoice.button}
        onPress={() => setOpen({ inFeed })}
        accessibilityRole="button"
        testID="activity-post-choice"
      >
        <Text style={menuChoice.text}>{postLabel(inFeed)}</Text>
      </Tap>
      <PostSheet
        visible={open !== null}
        onClose={() => {
          setOpen(null);
          onClosed();
        }}
        activityKey={activity.id}
        inFeed={open?.inFeed ?? inFeed}
        imported={isImported(activity)}
        track={activity.track_preview}
        rotationDeg={activity.rotation_deg ?? null}
        drawn={drawsRoute({ ...activity, route_title: activity.title })}
      />
    </>
  );
}

const styles = StyleSheet.create({
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.md,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  done: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.lg,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  doneText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
