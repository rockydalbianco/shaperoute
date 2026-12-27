import { mayBeFollowed } from "../routesOnly/followedAs";
import type {
  GroupOutingDetail,
  GroupRunSeries,
  Person,
} from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import { startedLabel } from "../activities/activityText";
import type { FavoriteDetail } from "../api/favorites";
import { useFavoritesDoor } from "../favorites/favoritesDoor";
import { closeGroupPage, openGroupChat, openGroupPage } from "../groups/groupDoor";
import { fetchGroup } from "../groups/groupsApi";
import { t, tPlural } from "../i18n";
import { ReportMenu } from "../social/ReportMenu";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { useBackCloses } from "../ui/backLayers";
import { useEdgeBack } from "../ui/EdgeBack";
import { Tap } from "../ui/Tap";
import { distanceLabel } from "../units/format";
import { AttendedCard, useWhoWasThere, WhoWasThere } from "./attended/WhoWasThere";
import { GroupRunForm, groupRunProblem } from "./GroupRunForm";
import { closeGroupRunPage, openGroupRunPage, useAskedGroupRun } from "./groupRunDoor";
import { cancelGroupRun, fetchGroupRun, setGoing, withoutRoute } from "./groupRunsApi";
import { fetchGroupRunSeries, repeatLine, stopGroupRunSeries } from "./groupSeries";
import { GROUP_SERIES_ON } from "./groupSeriesOn";
import { askStopRepeating, askWhichDates } from "./RepeatChoice";
import { askRecord, sportOfActivity } from "./recordDoor";
import { RidesSection } from "./rides/RidesSection";
import { OutingWeather } from "./weather/OutingWeather";

/** The group run as the map shows it, as a favorite: «Start» runs it. */
export function favoriteOfGroupRun(run: GroupOutingDetail): FavoriteDetail {
  return {
    id: `group-run-${run.id}`,
    city: run.city,
    shape: run.shape,
    word: run.word,
    style: run.style === "round" || run.style === "block" ? run.style : null,
    title: run.title,
    distance_m: run.distance_m ?? 0,
    route_m: run.route_m ?? 0,
    similarity: run.similarity ?? 0,
    created_at: run.created_at,
    points: run.points,
    walks: run.walks,
    on_foot: run.on_foot,
    activity: run.activity,
    ...(run.rotation_deg === null ? {} : { rotation_deg: run.rotation_deg }),
  };
}

/** Whether who goes may still say «I'm going» or «Not going». */
function open(run: GroupOutingDetail): boolean {
  return run.status === "upcoming" || run.status === "started";
}

type Loaded =
  | { kind: "loading" }
  | { kind: "failed"; problem: string }
  | { kind: "ready"; run: GroupOutingDetail };

type Props = {
  groupRunId: string;
  onBack: () => void;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * The page of a group run (TASK-309 part B, docs/EVENTI.md §4), over the app
 * as the page of a monthly challenge: its title, when on the phone's clock,
 * «Where exactly», the route's distance, the notes, the organiser and who
 * goes. «I'm going» and «Not going» until it is over; «Start» puts the route
 * on the map, as a favorite opened. The organiser changes it or cancels it
 * before it starts; anybody else may report it.
 *
 * An outing of a group (TASK-495 part C2, docs/GRUPPI.md §6) says its group,
 * which opens the group's page; without a route it has its «Destination» in
 * place of the km, and «Start» records its sport without a route. The
 * group's admin and co-admins may cancel it too.
 */
export function GroupRunPage({ groupRunId, onBack, fetchFn, apiKey }: Props) {
  const insets = useSafeAreaInsets();
  const { apiUrl, account, openProfile: showProfile } = useFollowsDoor();
  // A name opens the member's profile in place of the page: the page lies
  // over the profiles, so it goes first.
  const openProfile = (person: Person) => {
    onBack();
    showProfile(person);
  };
  // An activity's post, from «Who was there» (TASK-612): over the page too.
  const drawings = useDrawingsDoor();
  const openPost = (postId: string) => {
    onBack();
    drawings.open({ id: postId });
  };
  const favorites = useFavoritesDoor();
  const { state } = account;
  const signedIn = state.status === "signedIn";
  const token = signedIn ? state.session.token : null;
  const me = signedIn ? (state.session.user.public_id ?? null) : null;
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  // Changing the date alone, or «This and the next dates» of its series.
  const [changing, setChanging] = useState<"only" | "next" | null>(null);
  // The series of a date of a repeating outing (TASK-610), which says who
  // may change and stop it; null for an outing alone, with the switch off,
  // and for who may not read it (404: an admin who blocked its creator):
  // the page is then as before.
  const [read, setRead] = useState<{ id: string; series: GroupRunSeries } | null>(null);
  // Of an outing of a group: whether who looks may cancel it, as the API
  // says (`may_cancel`), or, from an API of before, leads the group.
  const [leads, setLeads] = useState(false);
  useBackCloses(true, onBack);
  const edge = useEdgeBack(onBack, true);
  const options = { fetchFn, key: apiKey };

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGroupRun(apiUrl, token, groupRunId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setLoaded({ kind: "ready", run: outcome.value });
          const groupId = outcome.value.group_id;
          // In every answer since TASK-543, outings too (not yet in the
          // outing's type of shared-types).
          const mayCancel = (outcome.value as { may_cancel?: unknown }).may_cancel;
          if (typeof mayCancel === "boolean") {
            // The API says it (TASK-543): no group to read for a yes or no.
            setLeads(mayCancel);
          } else if (typeof groupId === "string") {
            // An API of before: whether who looks leads the group.
            void fetchGroup(apiUrl, token, groupId, { fetchFn, key: apiKey }).then(
              (group) => {
                if (live && group.kind === "ok") {
                  setLeads(group.value.me === "admin" || group.value.me === "coadmin");
                }
              },
            );
          }
          return;
        }
        if (sessionEnded(outcome)) {
          account.sessionEnded(token);
        }
        setLoaded({
          kind: "failed",
          problem: groupRunProblem(outcome) ?? t("Something went wrong."),
        });
      },
    );
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, asked, fetchFn, groupRunId, token]);

  const seriesId =
    GROUP_SERIES_ON && loaded.kind === "ready" ? (loaded.run.series_id ?? null) : null;
  useEffect(() => {
    if (apiUrl === null || token === null || seriesId === null) {
      return;
    }
    let live = true;
    void fetchGroupRunSeries(apiUrl, token, seriesId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (live) {
          setRead(
            outcome.kind === "ok" ? { id: seriesId, series: outcome.value } : null,
          );
        }
      },
    );
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, asked, fetchFn, seriesId, token]);
  // Of this date's series only: another date's answer is not this one's.
  const series = read !== null && read.id === seriesId ? read.series : null;

  async function going(next: boolean) {
    if (apiUrl === null || token === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await setGoing(apiUrl, token, groupRunId, next, options);
    setBusy(false);
    if (outcome.kind === "ok") {
      setAsked((n) => n + 1);
      return;
    }
    if (sessionEnded(outcome)) {
      account.sessionEnded(token);
    }
    setProblem(groupRunProblem(outcome));
  }

  function cancel() {
    Alert.alert(
      t("Cancel group run"),
      t("Cancel this group run? Everyone going gets a notice."),
      [
        { text: t("Not now"), style: "cancel" },
        {
          text: t("Cancel group run"),
          style: "destructive",
          onPress: () => {
            if (apiUrl === null || token === null) {
              return;
            }
            void cancelGroupRun(apiUrl, token, groupRunId, options).then((outcome) => {
              if (outcome.kind === "ok") {
                setAsked((n) => n + 1);
              } else {
                setProblem(groupRunProblem(outcome));
              }
            });
          },
        },
      ],
    );
  }

  /** «This and the next dates» cancelled: the series stops from this date. */
  function stopFrom(run: GroupOutingDetail, stopped: GroupRunSeries) {
    askStopRepeating(run.title, () => {
      if (apiUrl === null || token === null) {
        return;
      }
      void stopGroupRunSeries(apiUrl, token, stopped.id, run.id, options).then(
        (outcome) => {
          if (outcome.kind === "ok") {
            setAsked((n) => n + 1);
          } else {
            setProblem(groupRunProblem(outcome));
          }
        },
      );
    });
  }

  function start(run: GroupOutingDetail) {
    if (withoutRoute(run)) {
      // Its sport's recording, without a route; never over a run going on.
      if (!askRecord(run.activity)) {
        setProblem(t("Finish the activity under way first."));
        return;
      }
    } else {
      favorites.show(favoriteOfGroupRun(run), () => openGroupRunPage(run.id));
    }
    closeGroupRunPage();
    closeGroupPage();
  }

  function openGroup(groupId: string) {
    openGroupPage(groupId);
    closeGroupRunPage();
  }

  function openChat(groupId: string) {
    openGroupChat(groupId);
    closeGroupRunPage();
  }

  const paddingTop = insets.top + space.lg;
  const paddingBottom = insets.bottom + space.xl;
  const run = loaded.kind === "ready" ? loaded.run : null;
  const mine = run !== null && me !== null && run.organiser.public_id === me;
  const free = run !== null && withoutRoute(run);
  const every = run === null || series?.stopped ? null : repeatLine(run, series);
  // «Who was there» (TASK-612 part B, ADR-0476): off, null, and the page
  // is as before.
  const who = useWhoWasThere({
    run,
    apiUrl,
    token,
    asked: mine || (run?.i_am_going ?? false),
    onSessionEnded: () => {
      if (token !== null) {
        account.sessionEnded(token);
      }
    },
    fetchFn,
    apiKey,
  });

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.screen, edge.style]}
      {...edge.handlers}
      testID="group-run-page"
    >
      {edge.shade}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]}
      >
        <View style={styles.titleRow}>
          <BackButton onPress={onBack} />
          <Text style={styles.eyebrow} accessibilityRole="header">
            {t("Group runs")}
          </Text>
          <View style={styles.fill} />
          {run !== null && !mine && apiUrl !== null && token !== null && (
            <ReportMenu
              apiUrl={apiUrl}
              token={token}
              target={{ kind: "group_run", id: run.id }}
              person={run.organiser}
              onBlocked={onBack}
              onSessionEnded={account.sessionEnded}
              fetchFn={fetchFn}
              apiKey={apiKey}
            />
          )}
        </View>
        {loaded.kind === "loading" && (
          <ActivityIndicator color={color.textMuted} testID="group-run-loading" />
        )}
        {loaded.kind === "failed" && (
          <View style={styles.block}>
            <Text style={styles.problem} accessibilityRole="alert">
              {loaded.problem}
            </Text>
            <Tap
              style={styles.button}
              onPress={() => {
                setLoaded({ kind: "loading" });
                setAsked((n) => n + 1);
              }}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>{t("Try again")}</Text>
            </Tap>
          </View>
        )}
        {run !== null && (
          <>
            <Text style={styles.title}>{run.title}</Text>
            {run.status === "cancelled" && (
              <Text style={styles.status}>{t("Cancelled")}</Text>
            )}
            {run.status === "over" && <Text style={styles.status}>{t("Over")}</Text>}
            <Text style={styles.facts}>{startedLabel(run.starts_at)}</Text>
            {every !== null && (
              <Text style={styles.facts} testID="group-run-repeat">
                {every}
              </Text>
            )}
            {typeof run.group_id === "string" && typeof run.group_name === "string" && (
              <Tap
                style={styles.person}
                onPress={() => openGroup(run.group_id as string)}
                accessibilityRole="button"
                testID="group-run-group"
              >
                <Text style={styles.personName}>{run.group_name}</Text>
              </Tap>
            )}
            <AttendedCard who={who} />
            {free && (
              <>
                <Text style={styles.label}>{t("Destination")}</Text>
                <Text style={styles.facts} testID="group-run-destination">
                  {run.destination}
                </Text>
              </>
            )}
            {run.meeting_note !== null && (
              <Text style={styles.facts}>{run.meeting_note}</Text>
            )}
            {!free && run.distance_m !== null && (
              <Text style={styles.facts}>{distanceLabel(run.distance_m)}</Text>
            )}
            {/* The weather at the meeting point (TASK-616 part B): off, nothing. */}
            <OutingWeather
              run={run}
              apiUrl={apiUrl}
              token={token}
              fetchFn={fetchFn}
              apiKey={apiKey}
            />
            {run.description !== null && (
              <Text style={styles.notes}>{run.description}</Text>
            )}
            <Text style={styles.label}>{t("Organiser")}</Text>
            <PersonRow person={run.organiser} onOpen={openProfile} />
            <Text style={styles.label}>
              {tPlural(run.going, "1 going", "{count} going")}
            </Text>
            {run.people
              .filter((person) => person.public_id !== run.organiser.public_id)
              .map((person) => (
                <PersonRow
                  key={person.public_id}
                  person={person}
                  onOpen={openProfile}
                />
              ))}
            <WhoWasThere who={who} onOpenProfile={openProfile} onOpenPost={openPost} />
            {problem !== null && (
              <Text style={styles.problem} accessibilityRole="alert">
                {problem}
              </Text>
            )}
            {open(run) && (
              <View style={styles.buttons}>
                {/* An outing without a route of a sport this app does not record
                    has no «Start», nor a route it does not follow: «Not going» and
                    «Cancel» stay. */}
                {(withoutRoute(run)
                  ? sportOfActivity(run.activity) !== null
                  : mayBeFollowed(run.activity)) && (
                  <Tap
                    style={[styles.button, styles.primary]}
                    onPress={() => start(run)}
                    accessibilityRole="button"
                    testID="group-run-start"
                  >
                    <Text style={[styles.buttonText, styles.primaryText]}>
                      {t("Start")}
                    </Text>
                  </Tap>
                )}
                {!mine &&
                  (run.i_am_going ? (
                    <Tap
                      style={styles.button}
                      onPress={() => void going(false)}
                      disabled={busy}
                      accessibilityRole="button"
                      accessibilityHint={t("You're going")}
                      testID="group-run-not-going"
                    >
                      <Text style={styles.buttonText}>{t("Not going")}</Text>
                    </Tap>
                  ) : (
                    <Tap
                      style={styles.button}
                      onPress={() => void going(true)}
                      disabled={busy}
                      accessibilityRole="button"
                      testID="group-run-going"
                    >
                      <Text style={styles.buttonText}>{t("I'm going")}</Text>
                    </Tap>
                  ))}
              </View>
            )}
            {!mine && run.i_am_going && open(run) && (
              <Text style={styles.going}>{t("You're going")}</Text>
            )}
            {/* Car rides (TASK-626 part B, ADR-0478): off, nothing. */}
            <RidesSection
              run={run}
              goes={mine || run.i_am_going}
              apiUrl={apiUrl}
              token={token}
              onSessionEnded={() => {
                if (token !== null) {
                  account.sessionEnded(token);
                }
              }}
              onOpenProfile={openProfile}
              onOpenChat={openChat}
              fetchFn={fetchFn}
              apiKey={apiKey}
            />
            {(mine || leads) && run.status === "upcoming" && (
              <View style={styles.buttons}>
                {mine && (
                  <Tap
                    style={styles.button}
                    onPress={() =>
                      series?.may_change
                        ? askWhichDates(
                            () => setChanging("only"),
                            () => setChanging("next"),
                          )
                        : setChanging("only")
                    }
                    accessibilityRole="button"
                    testID="group-run-edit"
                  >
                    <Text style={styles.buttonText}>{t("Edit")}</Text>
                  </Tap>
                )}
                <Tap
                  style={styles.button}
                  onPress={() =>
                    series?.may_stop
                      ? askWhichDates(cancel, () => stopFrom(run, series))
                      : cancel()
                  }
                  accessibilityRole="button"
                  testID="group-run-cancel"
                >
                  <Text style={[styles.buttonText, styles.danger]}>
                    {t("Cancel group run")}
                  </Text>
                </Tap>
              </View>
            )}
            {changing !== null && (
              <GroupRunForm
                mode={
                  changing === "next" && series !== null
                    ? { kind: "change", run, series }
                    : { kind: "change", run }
                }
                onClose={() => setChanging(null)}
                onDone={(changed) => {
                  const next = changing === "next";
                  setChanging(null);
                  setLoaded({ kind: "ready", run: changed });
                  if (next) {
                    // The series moved its dates: the page reads them again.
                    setAsked((n) => n + 1);
                  }
                }}
                fetchFn={fetchFn}
                apiKey={apiKey}
              />
            )}
          </>
        )}
      </ScrollView>
    </Animated.View>
  );
}

/** A member who goes: the name opens the profile. */
function PersonRow({
  person,
  onOpen,
}: {
  person: Person;
  onOpen: (person: Person) => void;
}) {
  return (
    <Tap
      style={styles.person}
      onPress={() => onOpen(person)}
      accessibilityRole="button"
      accessibilityLabel={t("{name}'s profile", { name: person.username })}
    >
      <Text style={styles.personName}>{person.username}</Text>
    </Tap>
  );
}

/**
 * The page where the app asks for it (`groupRunDoor`): `ProfileLayer` puts
 * this over the app.
 */
export function GroupRunPageHost() {
  const asked = useAskedGroupRun();
  if (asked === null) {
    return null;
  }
  return (
    <GroupRunPage key={asked.id} groupRunId={asked.id} onBack={closeGroupRunPage} />
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: color.background,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  eyebrow: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  fill: {
    flex: 1,
  },
  block: {
    gap: space.md,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  status: {
    color: color.error,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  facts: {
    color: color.text,
    fontSize: fontSize.body,
  },
  notes: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    marginTop: space.sm,
  },
  person: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
  },
  personName: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  going: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  buttons: {
    flexDirection: "row",
    gap: space.sm,
    marginTop: space.sm,
  },
  button: {
    flex: 1,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: space.md,
  },
  primary: {
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.onAccent,
  },
  danger: {
    color: color.error,
  },
});
