import type {
  GroupOutingDetail,
  GroupRunAttended,
  GroupRunAttendedPerson,
  Person,
} from "@shaperoute/shared-types";
import { useEffect, useMemo, useRef, useState } from "react";
import { Alert, StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../../account/messages";
import type { AccountOutcome } from "../../api/accounts";
import {
  type PersonPicture,
  personPhotoSource,
  personPhotoUri,
} from "../../api/people";
import { sportName } from "../../activities/calendarText";
import { t, tPlural } from "../../i18n";
import { MapView } from "../../map/MapView";
import type { PersonLine } from "../../map/messages";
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
import {
  addAttended,
  fetchAttended,
  refuseAttended,
  removeAttended,
} from "./attendedApi";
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

/** The colours of who was there, in the order the API gives them (the
 * order they were added), from the colours a challenge gives its people
 * (ADR-0255): the cyan, the text's white and the orange first, which read
 * apart on the map; the red, close to the orange, only from the fourth; the
 * route's yellow last, as the planned route under them has it. */
const ATTENDED_COLOURS: readonly string[] = [
  color.startHere,
  color.text,
  color.warning,
  color.error,
  color.accent,
];

export function attendedColour(index: number): string {
  return ATTENDED_COLOURS[index % ATTENDED_COLOURS.length];
}

/** The lines on the outing's map, each in its colour, with the face at its
 * end (the user's choice 2026-12-21): the photo the API sent in the answer,
 * or the one read from its own address (`photos`, by public id), or the
 * initial; a line too short to draw is left out. */
export function attendedLines(
  people: readonly GroupRunAttendedPerson[],
  photos: ReadonlyMap<string, string> = NO_PHOTOS,
): PersonLine[] {
  return people.flatMap((one, i) =>
    one.line.length >= 2
      ? [
          {
            line: one.line,
            colour: attendedColour(i),
            face: {
              photo:
                personPhotoUri(one.person) ?? photos.get(one.person.public_id) ?? null,
              initial: one.person.username.slice(0, 1).toUpperCase(),
            },
          },
        ]
      : [],
  );
}

const NO_PHOTOS: ReadonlyMap<string, string> = new Map();

/** A picture read from the API as the map's page shows it, or null. */
async function readPhoto(
  fetchFn: typeof fetch,
  picture: PersonPicture,
): Promise<string | null> {
  try {
    const response = await fetchFn(picture.uri, { headers: picture.headers });
    if (!response.ok) {
      return null;
    }
    const type = response.headers.get("Content-Type") ?? "image/jpeg";
    const bytes = new Uint8Array(await response.arrayBuffer());
    return type.startsWith("image/") ? `data:${type};base64,${toBase64(bytes)}` : null;
  } catch {
    return null;
  }
}

function toBase64(bytes: Uint8Array): string {
  let binary = "";
  // In pieces: a long picture as arguments of one call would be too many.
  for (let start = 0; start < bytes.length; start += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(start, start + 0x8000));
  }
  return btoa(binary);
}

/** The map's height in the page: enough for the lines to read. */
const MAP_HEIGHT = 300;
const FACE = 36;

type Args = {
  /** Null while the page reads the outing. */
  run: GroupOutingDetail | null;
  apiUrl: string | null;
  token: string | null;
  /** Who looks said «I'm going» or organised it: «Was this the outing?» is
   * offered to them (the user's choice D1); anybody else has «I was there». */
  asked: boolean;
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

/** What the card and the section of «Who was there» share on one page. */
export type WhoWasThereState = {
  run: GroupOutingDetail;
  apiUrl: string | null;
  token: string | null;
  attended: GroupRunAttended;
  /** The activities that fit, without those answered «No» here. */
  fitting: GroupRunAttended["fitting"];
  /** The one «Was this the outing?» asks about; null for none. */
  offered: GroupRunAttended["fitting"][number] | null;
  lines: PersonLine[];
  busy: boolean;
  problem: string | null;
  choosing: boolean;
  setChoosing: (choosing: boolean) => void;
  add: (key: string) => void;
  refuse: (key: string) => void;
  remove: (one: GroupRunAttendedPerson) => void;
};

/**
 * «Who was there» of an outing of a group (TASK-612 part B, ADR-0476), read
 * from its start and changed from its page: null when off, before the start,
 * for an outing cancelled or not of a group, before the answer, and when the
 * API says 404 (who looks is not a member, an API of before).
 */
export function useWhoWasThere({
  run,
  apiUrl,
  token,
  asked,
  onSessionEnded,
  on = WHO_WAS_THERE_ON,
  fetchFn,
  apiKey,
}: Args): WhoWasThereState | null {
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [choosing, setChoosing] = useState(false);
  // The activities answered «No» here: the card goes to the next one at once.
  const [refused, setRefused] = useState<readonly string[]>([]);
  // The page gives a new function at each render: it is not read again.
  const ended = useRef(onSessionEnded);
  useEffect(() => {
    ended.current = onSessionEnded;
  });
  const shown =
    on &&
    run !== null &&
    typeof run.group_id === "string" &&
    (run.status === "started" || run.status === "over");
  const options = { fetchFn, key: apiKey };
  const runId = run?.id ?? null;
  // The photos at their own address, read once for the faces on the map.
  const [photos, setPhotos] = useState<ReadonlyMap<string, string>>(NO_PHOTOS);
  // The same lines from one render to the next: the map frames them once.
  const lines = useMemo(
    () =>
      loaded.kind === "ready" ? attendedLines(loaded.attended.people, photos) : [],
    [loaded, photos],
  );

  useEffect(() => {
    if (loaded.kind !== "ready") {
      return;
    }
    const wanted = loaded.attended.people.flatMap((one) => {
      const picture =
        one.person.photo === null && !photos.has(one.person.public_id)
          ? personPhotoSource(
              apiUrl,
              token,
              one.person,
              ...(apiKey === undefined ? [] : [apiKey]),
            )
          : null;
      return picture === null ? [] : [{ id: one.person.public_id, picture }];
    });
    if (wanted.length === 0) {
      return;
    }
    let live = true;
    void Promise.all(
      wanted.map(async ({ id, picture }) => ({
        id,
        photo: await readPhoto(fetchFn ?? fetch, picture),
      })),
    ).then((read) => {
      const found = read.filter((one) => one.photo !== null);
      if (live && found.length > 0) {
        setPhotos((before) => {
          const next = new Map(before);
          found.forEach((one) => next.set(one.id, one.photo as string));
          return next;
        });
      }
    });
    return () => {
      live = false;
    };
    // The photos read are not a reason to read again.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [apiKey, apiUrl, fetchFn, loaded, token]);

  useEffect(() => {
    if (!shown || runId === null || apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchAttended(apiUrl, token, runId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setLoaded({ kind: "ready", attended: outcome.value });
        } else {
          if (sessionEnded(outcome)) {
            ended.current();
          }
          // Not a member, an API of before, no network: nothing shows.
          setLoaded({ kind: "none" });
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, fetchFn, runId, shown, token]);

  if (!shown || run === null || loaded.kind !== "ready") {
    return null;
  }
  const { attended } = loaded;
  // Read in the answers below, after the checks above.
  const outing: GroupOutingDetail = run;
  const fitting = attended.fitting.filter((one) => !refused.includes(one.key));
  const offered = asked && attended.may_add ? (fitting[0] ?? null) : null;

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
      ended.current();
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
      const again = await fetchAttended(apiUrl, token, outing.id, options);
      if (again.kind === "ok") {
        setLoaded({ kind: "ready", attended: again.value });
      }
    }
    return true;
  }

  function add(key: string) {
    void change(() =>
      addAttended(apiUrl as string, token as string, outing.id, key, options),
    ).then((done) => {
      if (done) {
        setChoosing(false);
      }
    });
  }

  function refuse(key: string) {
    void change(() =>
      refuseAttended(apiUrl as string, token as string, outing.id, key, options),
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
            { title: outing.title },
          )
        : t("Remove {name}'s activity from {title}?", {
            name: one.person.username,
            title: outing.title,
          }),
      [
        { text: t("Not now"), style: "cancel" },
        {
          text: mine ? t("Remove my activity") : t("Remove from the outing"),
          style: "destructive",
          onPress: () => {
            void change(
              () =>
                removeAttended(
                  apiUrl as string,
                  token as string,
                  outing.id,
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

  return {
    run,
    apiUrl,
    token,
    attended,
    fitting,
    offered,
    lines,
    busy,
    problem,
    choosing,
    setChoosing,
    add,
    refuse,
    remove,
  };
}

/**
 * «Was this the outing?» at the top of the outing's page (TASK-612 part B):
 * for who went or organised it, with an activity that fits, not added and
 * not refused. Nothing otherwise.
 */
export function AttendedCard({ who }: { who: WhoWasThereState | null }) {
  if (who === null || who.offered === null) {
    return null;
  }
  const { offered } = who;
  return (
    <View style={styles.block}>
      <WasThisTheOuting
        activity={offered}
        groupName={who.run.group_name ?? ""}
        busy={who.busy}
        onYes={() => who.add(offered.key)}
        onNo={() => who.refuse(offered.key)}
      />
      {who.problem !== null && (
        <Text style={styles.problem} accessibilityRole="alert">
          {who.problem}
        </Text>
      )}
    </View>
  );
}

type Props = {
  who: WhoWasThereState | null;
  onOpenProfile: (person: Person) => void;
  /** The activity's post, only when who looks sees it in the Feed already. */
  onOpenPost: (postId: string) => void;
};

/**
 * «Who was there» on the page of an outing of a group (TASK-612 part B,
 * ADR-0476), from its start: the faces of who added their activity, «5
 * were there», their lines together on the outing's map, each in its
 * colour, over the planned route (or the meeting point). A face opens the
 * profile; the sport and the distance open the post, only when who looks
 * sees it in the Feed already. The owner removes their own; the group's
 * admin and co-admins remove another's; who may add an activity has «I was
 * there» and chooses it. Nothing when `who` is null.
 */
export function WhoWasThere({ who, onOpenProfile, onOpenPost }: Props) {
  if (who === null) {
    return null;
  }
  const {
    run,
    apiUrl,
    token,
    attended,
    fitting,
    offered,
    lines,
    busy,
    problem,
    choosing,
    setChoosing,
    add,
    remove,
  } = who;
  const route = withoutRoute(run) || run.points.length < 2 ? null : run.points;

  return (
    <View style={styles.block} testID="who-was-there">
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
            onPress={
              one.post_id === null ? undefined : () => onOpenPost(one.post_id as string)
            }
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
      {problem !== null && offered === null && (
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
