import type {
  GroupOutingDetail,
  GroupRunAttended,
  GroupRunAttendedPerson,
  Person,
} from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../../account/messages";
import type { AccountOutcome } from "../../api/accounts";
import { personPhotoSource } from "../../api/people";
import { sportName } from "../../activities/calendarText";
import { PERSON_COLORS } from "../../game/personColors";
import { t, tPlural } from "../../i18n";
import { MapView } from "../../map/MapView";
import { PersonPhoto } from "../../profile/PersonPhoto";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { distanceLabel } from "../../units/format";
import { groupRunProblem } from "../GroupRunForm";
import { withoutRoute } from "../groupRunsApi";
import { addAttended, fetchAttended, refuseAttended, removeAttended } from "./attendedApi";
import { WHO_WAS_THERE_ON } from "./attendedOn";
import { fittingLabel, WasThisTheOuting } from "./WasThisTheOuting";

/** The API's words for an activity that cannot be added, as the user
 * approved them (2026-12-16, tasks/TASK-612.md), in the app's language. */
const DOESNT_FIT = "This activity doesn't fit the outing's day and place.";
const USED = "This activity is already on another outing.";

export function attendedProblem(outcome: AccountOutcome<unknown>): string | null {
  if (outcome.kind === "api_error") {
    if (outcome.message === DOESNT_FIT) {
      return t("This activity doesn't fit the outing's day and place.");
    }
    if (outcome.message === USED) {
      return t("This activity is already on another outing.");
    }
  }
  return groupRunProblem(outcome);
}

/** The colour of each one who was there, in the order the API gives them
 * (the order they were added): as the pieces of a challenge (ADR-0255). */
export function attendedColour(index: number): string {
  return PERSON_COLORS[index % PERSON_COLORS.length];
}

/** The lines on the outing's map, each in its colour; a line too short to
 * draw is left out. */
export function attendedLines(
  people: readonly GroupRunAttendedPerson[],
): { line: GroupRunAttendedPerson["line"]; colour: string }[] {
  return people.flatMap((one, i) =>
    one.line.length >= 2 ? [{ line: one.line, colour: attendedColour(i) }] : [],
  );
}

/** The map's height in the page: enough for the lines to read. */
const MAP_HEIGHT = 220;
const FACE = 36;

type Props = {
  run: GroupOutingDetail;
  apiUrl: string | null;
  token: string | null;
  /** Who looks said «I'm going» or organised it: «Was this the outing?» is
   * offered to them (the user's choice D1); anybody else has «I was there». */
  asked: boolean;
  onOpenProfile: (person: Person) => void;
  /** The activity's post, only when who looks sees it in the Feed already. */
  onOpenPost: (postId: string) => void;
  onSessionEnded: () => void;
  /** For the tests: the switch, the fake fetch. */
  on?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

type Loaded =
  | { kind: "loading" }
  | { kind: "none" }
  | { kind: "ready"; attended: GroupRunAttended };

/**
 * «Who was there» on the page of an outing of a group (TASK-612 part B,
 * ADR-0476), from its start: the faces of who added their activity, «5
 * were there», their lines together on the outing's map, each in its
 * colour, over the planned route (or the meeting point). A face opens the
 * profile; the sport and the distance open the post, only when who looks
 * sees it in the Feed already. The owner removes their own; the group's
 * admin and co-admins remove another's. Only the members of the group read
 * it: for anyone else the API says 404 and nothing shows. Off, nothing.
 */
export function WhoWasThere({
  run,
  apiUrl,
  token,
  asked,
  onOpenProfile,
  onOpenPost,
  onSessionEnded,
  on = WHO_WAS_THERE_ON,
  fetchFn,
  apiKey,
}: Props) {
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  // The activities answered «No» here: the card goes to the next one at once.
  const [refused, setRefused] = useState<readonly string[]>([]);
  const shown =
    on &&
    typeof run.group_id === "string" &&
    (run.status === "started" || run.status === "over");
  const options = { fetchFn, key: apiKey };

  useEffect(() => {
    if (!shown || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchAttended(apiUrl, token, run.id, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setLoaded({ kind: "ready", attended: outcome.value });
        } else {
          if (sessionEnded(outcome)) {
            onSessionEnded();
          }
          // Not a member, an API of before, no network: nothing shows.
          setLoaded({ kind: "none" });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, fetchFn, onSessionEnded, run.id, shown, token]);

  if (!shown || loaded.kind !== "ready") {
    return null;
  }
  const { attended } = loaded;
  const fitting = attended.fitting.filter((one) => !refused.includes(one.key));
  const offered = asked && attended.may_add ? (fitting[0] ?? null) : null;
  const groupName = run.group_name ?? "";

  async function change(
    work: () => Promise<AccountOutcome<GroupRunAttended | null>>,
    reread = false,
  ): Promise<boolean> {
    if (apiUrl === null || token === null) {
      return false;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await work();
    setBusy(false);
    if (sessionEnded(outcome)) {
      onSessionEnded();
      return false;
    }
    if (outcome.kind !== "ok") {
      setProblem(attendedProblem(outcome));
      return false;
    }
    if (outcome.value !== null) {
      setLoaded({ kind: "ready", attended: outcome.value });
    } else if (reread) {
      // Removed: who was there is read again.
      const again = await fetchAttended(apiUrl, token, run.id, options);
      if (again.kind === "ok") {
        setLoaded({ kind: "ready", attended: again.value });
      }
    }
    return true;
  }

  function add(key: string) {
    void change(() =>
      addAttended(apiUrl as string, token as string, run.id, key, options),
    ).then((done) => {
      if (done) {
        setChoosing(false);
      }
    });
  }

  function refuse(key: string) {
    void change(() =>
      refuseAttended(apiUrl as string, token as string, run.id, key, options),
    ).then((done) => {
      if (done) {
        setRefused((before) => [...before, key]);
      }
    });
  }

  function remove(one: GroupRunAttendedPerson) {
    const mine = one.mine;
    Alert.alert(
      mine ? t("Remove my activity") : t("Remove from the outing"),
      mine
        ? t(
            "Remove your activity from {title}? The members won't see it here any more.",
            { title: run.title },
          )
        : t("Remove {name}'s activity from {title}?", {
            name: one.person.username,
            title: run.title,
          }),
      [
        { text: t("Not now"), style: "cancel" },
        {
          text: mine ? t("Remove my activity") : t("Remove from the outing"),
          style: "destructive",
          onPress: () => {
            void change(() =>
              removeAttended(
                apiUrl as string,
                token as string,
                run.id,
                mine ? null : one.person.public_id,
                options,
              ),
              true,
            );
          },
        },
      ],
    );
  }

  const lines = attendedLines(attended.people);
  const route = withoutRoute(run) || run.points.length < 2 ? null : run.points;

  return (
    <View style={styles.block} testID="who-was-there">
      {offered !== null && (
        <WasThisTheOuting
          activity={offered}
          groupName={groupName}
          busy={busy}
          onYes={() => add(offered.key)}
          onNo={() => refuse(offered.key)}
        />
      )}
      <Text style={styles.label} accessibilityRole="header">
        {t("Who was there")}
      </Text>
      {attended.count > 0 ? (
        <Text style={styles.facts} testID="who-was-there-count">
          {tPlural(attended.count, "1 was there", "{count} were there")}
        </Text>
      ) : (
        <Text style={styles.muted}>{t("Nobody has added an activity yet.")}</Text>
      )}
      {lines.length > 0 && (
        <View style={styles.map} testID="who-was-there-map">
          <MapView
            start={run.start}
            route={route}
            people={lines}
            // The map says itself when it cannot load, and offers «Retry».
            onError={() => {}}
            style={styles.fill}
          />
        </View>
      )}
      {attended.people.map((one, i) => (
        <View key={one.person.public_id} style={styles.row}>
          <View
            style={[styles.swatch, { backgroundColor: attendedColour(i) }]}
            accessible={false}
          />
          <Tap
            style={styles.person}
            onPress={() => onOpenProfile(one.person)}
            accessibilityRole="button"
            accessibilityLabel={t("{name}'s profile", { name: one.person.username })}
          >
            <PersonPhoto
              person={one.person}
              size={FACE}
              source={personPhotoSource(apiUrl, token, one.person)}
            />
          </Tap>
          <Tap
            style={styles.middle}
            onPress={one.post_id === null ? undefined : () => onOpenPost(one.post_id as string)}
            disabled={one.post_id === null}
            accessibilityRole={one.post_id === null ? "text" : "button"}
            testID={`who-was-there-${one.person.public_id}`}
          >
            <Text style={styles.name}>{one.person.username}</Text>
            <Text style={styles.muted}>
              {sportName(one.activity)} · {distanceLabel(one.distance_m)}
            </Text>
          </Tap>
          {one.may_remove && (
            <Tap
              style={styles.remove}
              onPress={() => remove(one)}
              disabled={busy}
              accessibilityRole="button"
              testID={`who-was-there-remove-${one.person.public_id}`}
            >
              <Text style={styles.removeText}>
                {one.mine ? t("Remove my activity") : t("Remove from the outing")}
              </Text>
            </Tap>
          )}
        </View>
      ))}
      {problem !== null && (
        <Text style={styles.problem} accessibilityRole="alert">
          {problem}
        </Text>
      )}
      {attended.may_add && offered === null && !choosing && (
        <Tap
          style={styles.button}
          onPress={() => setChoosing(true)}
          accessibilityRole="button"
          testID="i-was-there"
        >
          <Text style={styles.buttonText}>{t("I was there")}</Text>
        </Tap>
      )}
      {attended.may_add && choosing && (
        <View style={styles.choice} testID="attended-choice">
          <Text style={styles.label}>{t("Choose your activity")}</Text>
          {fitting.length === 0 ? (
            <Text style={styles.muted}>
              {t("None of your activities fits this outing's day and place.")}
            </Text>
          ) : (
            fitting.map((one) => (
              <Tap
                key={one.key}
                style={styles.button}
                onPress={() => add(one.key)}
                disabled={busy}
                accessibilityRole="button"
                testID={`attended-choose-${one.key}`}
              >
                <Text style={styles.buttonText}>{fittingLabel(one)}</Text>
              </Tap>
            ))
          )}
          <Tap
            style={styles.button}
            onPress={() => setChoosing(false)}
            accessibilityRole="button"
          >
            <Text style={styles.buttonText}>{t("Not now")}</Text>
          </Tap>
        </View>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    marginTop: space.sm,
  },
  facts: {
    color: color.text,
    fontSize: fontSize.body,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  map: {
    height: MAP_HEIGHT,
    borderRadius: radius.md,
    overflow: "hidden",
  },
  fill: {
    flex: 1,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
  },
  swatch: {
    width: 4,
    alignSelf: "stretch",
    borderRadius: radius.pill,
  },
  person: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  middle: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  remove: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  removeText: {
    color: color.error,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  choice: {
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: space.md,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
});
