import { drawsRoute, mayBePosted } from "../routesOnly/routePosts";
import { useEffect, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { FlightAnalysisPage } from "../air/FlightAnalysisPage";
import { FlightNoteRow, forgetNoteOf } from "../air/FlightNoteRow";
import { FLIGHT_NOTE_ON } from "../air/flightNotesSwitch";
import { type FlightFix, keptFlight } from "../air/flightArchive";
import { activityFlightOf } from "../air/flightLegs";
import { postSplitLine } from "../air/flightSplit";
import { type ActivityDetail, isImported } from "../api/activities";
import { ActivityGear } from "../gear/ActivityGear";
import { t } from "../i18n";
import { ImportedMark } from "../imports/ImportedMark";
import { CourtMatchPage } from "../match/CourtMatchPage";
import { MatchPage } from "../match/MatchPage";
import { matchPostOfSaved } from "../match/matchShare";
import { useActivityCourtMatch } from "../match/useActivityCourtMatch";
import { useActivityMatch } from "../match/useActivityMatch";
import { drawingOfRun } from "../messages/messageDrawing";
import { SendDrawingButton } from "../messages/SendDrawingButton";
import { postOfActivity } from "../share/postRun";
import { SharePostButton } from "../share/SharePost";
import { isSeen } from "../api/drawings";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { StravaActivityRow } from "../strava/StravaActivityRow";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { useUnits } from "../units/useUnits";
import { clockLabel } from "../navigation/freeRun";
import { ActivityMenu, menuChoice } from "./ActivityMenu";
import { postLabel, PostSheet } from "./ActivityPost";
import { runFacts, startedLabel, whereAndWhat } from "./activityText";
import { isTrackless } from "./snow";

type Props = {
  activity: ActivityDetail;
  /** Back to «My activities» in «Profile»: the map's «←» does it, the card
   * has no button for it any more (TASK-456). */
  onList?: () => void;
  /** The run goes, for good: asked for after a yes in the card's «…». */
  onDelete: () => void;
};

/**
 * A run of «My activities» on the map (TASK-172), under it. The map has the
 * room (TASK-456): the card is short, and as high before the API answers as
 * after. On it: the title of the run's post when it has one, else when it
 * was; where it was, how far and how fast; never its score (TASK-241). The
 * map shows it as the end of a run does: the route yellow, what was run
 * light. «Share» makes its post, for Instagram and Strava (TASK-231).
 * «Post to Feed» opens the form of its drawing in a sheet (TASK-117): to
 * open the run to the others, title it, tell it, add photos; on a run
 * others see already it says «Edit post» (TASK-546). In its «…»: «Send
 * to a friend», which puts it in a message (TASK-333), cut at its ends as
 * the Feed shows it; with Strava connected, «Send to Strava» or «View on
 * Strava» (TASK-187); and «Delete», which asks first. A run added from a
 * file of another app says «Imported», and has no «Send to Strava»
 * (TASK-312): it often comes from Strava itself. A paragliding flight
 * has «Flight analysis» (TASK-479 part F3b): the whole page from the copy
 * kept on this phone, or only the XC score from its points. A match of
 * football or five-a-side has «Match» (TASK-552 part B5e): its score, its
 * taps and where it was played, as saved with it.
 */
export function ActivityCard({ activity, onDelete }: Props) {
  const { choiceOf, publicKeys } = useDrawingsDoor();
  // The post has a form: an account, and an API with drawings.
  const [editable, setEditable] = useState(false);
  // The title of the post, as the API has it, then as the form does.
  const [title, setTitle] = useState<string | null>(null);
  // Others see the run, as the API said when the card came; then as the
  // account's posts say, once they change (the form's choice does it).
  const [seen, setSeen] = useState(false);
  const [keysThen] = useState(publicKeys);
  const inFeed =
    publicKeys === keysThen
      ? seen || publicKeys.has(activity.id)
      : publicKeys.has(activity.id);
  // The form's sheet, headed as its button said when it was tapped.
  const [editing, setEditing] = useState<{ inFeed: boolean } | null>(null);
  // «Send to…» closed: the «…» sheet it was opened from goes with it, a
  // new menu in its place (TASK-456 left it open; closed with TASK-455).
  const [menu, setMenu] = useState(0);
  // «Flight analysis» open, with the copy on this phone read when tapped.
  const [analysis, setAnalysis] = useState<{ fixes: FlightFix[] | null } | null>(null);
  // «Match» (TASK-552 part B5e): there once the API gave the match.
  const match = useActivityMatch(activity.id, activity.activity);
  const [matchOpen, setMatchOpen] = useState(false);
  // The same for basketball, tennis and padel (TASK-552 part D3/H3): the
  // sport is one, so at most one of the two is there.
  const courtMatch = useActivityCourtMatch(activity.id, activity.activity);
  const [courtMatchOpen, setCourtMatchOpen] = useState(false);
  // The facts are written again when «Settings» changes the units (TASK-182).
  useUnits();
  useEffect(() => {
    let live = true;
    void choiceOf(activity.id).then((answer) => {
      if (live && answer !== null && answer.kind === "known") {
        setEditable(true);
        setTitle(answer.choice.title);
        setSeen(isSeen(answer.choice.visibility));
      }
    });
    return () => {
      live = false;
    };
  }, [activity.id, choiceOf]);

  const withRoute = activity.points !== null;
  const imported = isImported(activity);
  // A workout at the gym (TASK-385 B0): no line, no distance, nothing to
  // send as a route nor to Strava.
  const gym = isTrackless(activity.activity);
  const race = activityFlightOf(activity);
  const flight = activity.activity === "paragliding";
  const when = startedLabel(activity.started_at);
  const where = whereAndWhat(activity, withRoute);
  const shown = title === null || title.trim() === "" ? null : title;
  // The flight's note (TASK-659) goes with the flight: the Coordinatore's
  // condition 1.
  const deleteRun = () => {
    if (flight && FLIGHT_NOTE_ON) {
      forgetNoteOf(activity.id);
    }
    onDelete();
  };

  return (
    <View style={styles.card}>
      <View style={styles.row}>
        <View style={styles.words}>
          {/* Two lines with a title or without: the card keeps its height
              when the title comes, and the map its frame. */}
          <Text style={styles.heading} numberOfLines={1} testID="activity-card-heading">
            {shown ?? when}
          </Text>
          <Text style={styles.message} numberOfLines={1}>
            {shown === null ? where : `${when} · ${where}`}
          </Text>
          {imported && <ImportedMark />}
        </View>
        <ActivityMenu key={menu} name={shown ?? when} onDelete={deleteRun}>
          {!gym && (
            <SendDrawingButton
              drawing={() => drawingOfRun(activity)}
              onClosed={() => setMenu((was) => was + 1)}
              style={menuChoice.button}
              textStyle={menuChoice.text}
            />
          )}
          {!imported && !gym && <StravaActivityRow activity={activity} />}
          <ActivityGear
            activityKey={activity.id}
            onClosed={() => setMenu((was) => was + 1)}
            style={menuChoice.button}
            textStyle={menuChoice.text}
          />
        </ActivityMenu>
      </View>
      <Text style={styles.facts}>
        {gym ? clockLabel(activity.duration_s * 1000) : runFacts(activity)}
      </Text>
      {/* A race on foot and in the air (TASK-305 part R6d): the time of
          each, as in the Feed. */}
      {race !== null && (
        <Text style={styles.facts} testID="activity-card-split">
          {postSplitLine(race.split)}
        </Text>
      )}
      {!gym && (
        <Text style={styles.message}>
          {t(
            race !== null
              ? "White: on foot. Yellow: in the air."
              : (activity.activity ?? "running") === "running"
                ? withRoute
                  ? "Yellow: the route. White: what you ran."
                  : "White: what you ran."
                : withRoute
                  ? "Yellow: the route. White: your track."
                  : "White: your track.",
          )}
        </Text>
      )}
      {/* The pilot's note (TASK-659, the user's answer 2): on this phone,
          never in the post. */}
      {flight && FLIGHT_NOTE_ON && <FlightNoteRow flightKey={activity.id} removable />}
      {flight && (
        <Tap
          style={styles.button}
          onPress={() => setAnalysis({ fixes: keptFlight(activity.id) })}
          accessibilityRole="button"
          testID="activity-flight-analysis"
        >
          <Text style={styles.buttonText}>{t("Flight analysis")}</Text>
        </Tap>
      )}
      {match !== null && (
        <Tap
          style={styles.button}
          onPress={() => setMatchOpen(true)}
          accessibilityRole="button"
          testID="activity-match"
        >
          <Text style={styles.buttonText}>{t("Match")}</Text>
        </Tap>
      )}
      {courtMatch !== null && (
        <Tap
          style={styles.button}
          onPress={() => setCourtMatchOpen(true)}
          accessibilityRole="button"
          testID="activity-court-match"
        >
          <Text style={styles.buttonText}>{t("Match")}</Text>
        </Tap>
      )}
      <View style={styles.buttons}>
        <View style={styles.half}>
          {/* The poster has the post's title, as the card (TASK-450). */}
          <SharePostButton
            makeRun={() => ({
              ...postOfActivity(activity, shown),
              // A match shares the card of its post (TASK-552 part G2).
              ...(match === null
                ? {}
                : { match: matchPostOfSaved(match, activity.track.length < 2) }),
            })}
          />
        </View>
        {editable && (inFeed || mayBePosted(activity)) && (
          // In a half of its own, as «Share»: the two are as wide.
          <View style={styles.half}>
            <Tap
              style={styles.button}
              onPress={() => setEditing({ inFeed })}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>{postLabel(inFeed)}</Text>
            </Tap>
          </View>
        )}
      </View>
      {flight && (
        <FlightAnalysisPage
          visible={analysis !== null}
          onClose={() => setAnalysis(null)}
          fixes={analysis?.fixes ?? null}
          points={activity.track}
        />
      )}
      {match !== null && (
        <MatchPage
          visible={matchOpen}
          onClose={() => setMatchOpen(false)}
          match={match}
        />
      )}
      {courtMatch !== null && (
        <CourtMatchPage
          visible={courtMatchOpen}
          onClose={() => setCourtMatchOpen(false)}
          match={courtMatch}
        />
      )}
      <PostSheet
        visible={editing !== null}
        onClose={() => setEditing(null)}
        activityKey={activity.id}
        inFeed={editing?.inFeed ?? inFeed}
        imported={imported}
        track={activity.track}
        rotationDeg={activity.rotation_deg ?? null}
        drawn={drawsRoute({ ...activity, route_title: activity.title })}
        onTitle={setTitle}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    gap: space.sm,
  },
  // The words, and the «…» at the top right.
  row: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: 2,
  },
  heading: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  message: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  facts: {
    color: color.text,
    fontSize: fontSize.input,
    fontWeight: fontWeight.semibold,
  },
  // «Share» and «Post to Feed», side by side.
  buttons: {
    flexDirection: "row",
    gap: space.sm,
    paddingTop: space.xs,
  },
  half: {
    flex: 1,
  },
  // As «Share» beside it (SharePost.tsx).
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.xl,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
