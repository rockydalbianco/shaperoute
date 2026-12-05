import type {
  RoutinePostVisibility,
  StretchRoutinePosted,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";
import { AppState, Pressable, StyleSheet, Text, TextInput, View } from "react-native";

import { oneRoundAtATime } from "../api/oneRoundAtATime";
import {
  keepRoutinePost,
  keepRoutinePostDeleted,
  type RoutinePostKeep,
  sendWaitingRoutinePosts,
} from "../api/routinePosts";
import { gymKey } from "../gym/gymKey";
import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { useMyRoutines } from "../stretch/routineStore";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { glassRaise } from "../ui/glassRaise";
import { useGlassMode } from "../ui/useGlassMode";
import { routineLine, RoutinePostTile } from "./RoutinePostTile";

/**
 * «Stretching routine» of the Feed's «+» and «Post» of «My routines»
 * (TASK-466 part EB, ADR-0378, the user's texts of 2026-11-26): «Choose a
 * routine» among one's own, as «My routines» has them; then a line about
 * it, optional, «Who sees it: Everyone», which can be changed there, and
 * «Post». The post goes into a file on the phone first and up from there,
 * now or when there is a network (api/routinePosts.ts), with the phone's
 * key, as the gym plans posted (PlanPostFlow.tsx).
 */

/** At most this many characters of the line (a drawing's description). */
const MAX_LINE = 500;

type Listener = () => void;
const listeners = new Set<Listener>();

/** One round at a time for the whole app, and a post made during one
 * makes it go again as soon as it ends (TASK-569). */
const sendRound = oneRoundAtATime(
  async (url: string, token: string, owner: number, fetchFn?: typeof fetch) => {
    const { sent } = await sendWaitingRoutinePosts(url, token, owner, { fetchFn });
    if (sent) {
      for (const listener of [...listeners]) {
        listener();
      }
    }
  },
);

/** Called after a round that reached the API (the Feed reads again);
 * returns the way to stop. */
export function onRoutinePostsSent(listener: Listener): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

/** What «Post» or a deletion did: kept, too many, the phone refused, or
 * nobody signed in. */
export type RoutinePostSaved = RoutinePostKeep | "signed_out";

/** The copy a post carries: its name and exercises, nothing of the phone's
 * own (key, place, time). */
export function postedRoutine(routine: StretchRoutinePosted): StretchRoutinePosted {
  return {
    name: routine.name,
    items: routine.items.map(({ exercise, seconds }) => ({ exercise, seconds })),
  };
}

/**
 * The routines posted, into the file and up to the API: those left from
 * before go when somebody is signed in and when the app comes back to the
 * front; one round at a time for the whole app.
 */
export function useRoutinePostOutbox(fetchFn?: typeof fetch): {
  post: (
    routine: StretchRoutinePosted,
    description: string,
    visibility: RoutinePostVisibility,
  ) => RoutinePostSaved;
  remove: (key: string) => RoutinePostSaved;
  owner: number | null;
} {
  const { apiUrl, account } = useFollowsDoor();
  const session = account.state.status === "signedIn" ? account.state.session : null;
  const token = session?.token ?? null;
  const owner = session?.user.id ?? null;
  const latest = useRef({ apiUrl, token, owner, fetchFn });
  useEffect(() => {
    latest.current = { apiUrl, token, owner, fetchFn };
  });

  const send = useCallback(async () => {
    const { apiUrl: url, token: key, owner: who, fetchFn: fetching } = latest.current;
    if (url === null || key === null || who === null) {
      return;
    }
    await sendRound(url, key, who, fetching);
  }, []);

  useEffect(() => {
    void send();
  }, [send, token, owner]);
  useEffect(() => {
    const subscription = AppState.addEventListener("change", (next) => {
      if (next === "active") {
        void send();
      }
    });
    return () => subscription.remove();
  }, [send]);

  const post = useCallback(
    (
      routine: StretchRoutinePosted,
      description: string,
      visibility: RoutinePostVisibility,
    ) => {
      const who = latest.current.owner;
      if (who === null) {
        return "signed_out" as const;
      }
      const line = description.trim().slice(0, MAX_LINE);
      const kept = keepRoutinePost(who, gymKey(Date.now()), {
        routine: postedRoutine(routine),
        description: line === "" ? null : line,
        visibility,
      });
      if (kept === "kept") {
        void send();
      }
      return kept;
    },
    [send],
  );

  const remove = useCallback(
    (key: string) => {
      const who = latest.current.owner;
      if (who === null) {
        return "signed_out" as const;
      }
      if (!keepRoutinePostDeleted(who, key)) {
        return "not_written" as const;
      }
      void send();
      return "kept" as const;
    },
    [send],
  );

  return { post, remove, owner };
}

/**
 * For the Feed (FeedScreen.tsx), the page always built: the routines left
 * on the phone go from there, and once one reaches the API the Feed reads
 * again with `refresh`.
 */
export function useRoutinePostsInFeed(...refresh: (() => void)[]): void {
  useRoutinePostOutbox();
  const latest = useRef(refresh);
  useEffect(() => {
    latest.current = refresh;
  });
  useEffect(
    () =>
      onRoutinePostsSent(() => {
        for (const one of latest.current) {
          one();
        }
      }),
    [],
  );
}

type Props = {
  /** Posted, or nothing to post: the sheet closes. */
  onDone: () => void;
  /** «Post» of «My routines»: this routine, without choosing. */
  chosenKey?: string;
  /** The tests' fake network. */
  fetchFn?: typeof fetch;
  /** The sheet's width less its sides, for the routine shown before «Post». */
  width?: number;
};

export function RoutinePostFlow({ onDone, chosenKey, fetchFn, width = 320 }: Props) {
  const { routines } = useMyRoutines(fetchFn);
  const outbox = useRoutinePostOutbox(fetchFn);
  const [chosen, setChosen] = useState<string | null>(chosenKey ?? null);
  const [line, setLine] = useState("");
  const [visibility, setVisibility] = useState<RoutinePostVisibility>("everyone");
  // The chip stands out of the glass (TASK-469 A7c).
  const chipRaise = glassRaise(useGlassMode());
  const [choosingWho, setChoosingWho] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const routine = routines.find((one) => one.key === chosen) ?? null;

  if (routine === null) {
    return (
      <View style={styles.flow} testID="routine-post-choose">
        <Text style={styles.title} accessibilityRole="header">
          {t("Choose a routine")}
        </Text>
        {routines.length === 0 ? (
          <Text style={gymStyles.muted} testID="routine-post-none">
            {t("No routines yet: make one in Draw › Stretching.")}
          </Text>
        ) : (
          routines.map((one) => (
            <Pressable
              key={one.key}
              style={({ pressed }) => [styles.routine, pressed && styles.pressed]}
              onPress={() => setChosen(one.key)}
              accessibilityRole="button"
              testID="routine-post-routine"
            >
              <View style={styles.routineText}>
                <Text style={styles.name}>{one.name}</Text>
                <Text style={gymStyles.muted}>{routineLine(one)}</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </Pressable>
          ))
        )}
      </View>
    );
  }

  const who = visibility === "everyone" ? t("Everyone") : t("Followers");
  function onPost() {
    if (routine === null) {
      return;
    }
    const kept = outbox.post(routine, line, visibility);
    if (kept === "kept") {
      onDone();
      return;
    }
    setProblem(
      kept === "signed_out"
        ? t("Your session has ended. Log in again.")
        : t("Something went wrong on our side. Try again in a moment."),
    );
  }

  return (
    <View style={styles.flow} testID="routine-post-say">
      <RoutinePostTile routine={postedRoutine(routine)} width={width} />
      <TextInput
        style={[gymStyles.input, styles.line]}
        value={line}
        onChangeText={setLine}
        placeholder={t("Say something about this routine (optional)")}
        placeholderTextColor={color.textFaint}
        maxLength={MAX_LINE}
        multiline
        accessibilityLabel={t("Say something about this routine (optional)")}
        testID="routine-post-line"
      />
      <Pressable
        style={({ pressed }) => [styles.who, pressed && styles.pressed]}
        onPress={() => setChoosingWho(!choosingWho)}
        accessibilityRole="button"
        accessibilityState={{ expanded: choosingWho }}
        testID="routine-post-who"
      >
        <Text style={gymStyles.text}>{t("Who sees it: {who}", { who })}</Text>
        <Text style={styles.chevron}>{choosingWho ? "⌃" : "⌄"}</Text>
      </Pressable>
      {choosingWho && (
        <View style={gymStyles.row}>
          {(["everyone", "followers"] as const).map((one) => (
            <Pressable
              key={one}
              style={[
                gymStyles.chip,
                chipRaise,
                visibility === one && gymStyles.chipOn,
              ]}
              onPress={() => {
                setVisibility(one);
                setChoosingWho(false);
              }}
              accessibilityRole="radio"
              accessibilityState={{ checked: visibility === one }}
              testID={`routine-post-who-${one}`}
            >
              <Text
                style={[gymStyles.chipText, visibility === one && gymStyles.chipTextOn]}
              >
                {one === "everyone" ? t("Everyone") : t("Followers")}
              </Text>
            </Pressable>
          ))}
        </View>
      )}
      {problem !== null && (
        <Text style={[gymStyles.muted, gymStyles.danger]} accessibilityRole="alert">
          {problem}
        </Text>
      )}
      <Pressable
        style={({ pressed }) => [
          gymStyles.button,
          gymStyles.primary,
          pressed && styles.pressed,
        ]}
        onPress={onPost}
        accessibilityRole="button"
        testID="routine-post-post"
      >
        <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>{t("Post")}</Text>
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  flow: {
    gap: space.md,
    paddingBottom: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  routine: {
    flexDirection: "row",
    alignItems: "center",
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  routineText: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.body,
    color: color.text,
  },
  chevron: {
    ...font.body,
    color: color.textMuted,
  },
  line: {
    minHeight: MIN_TAP_SIZE * 2,
    paddingTop: space.sm,
    textAlignVertical: "top",
  },
  who: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    minHeight: MIN_TAP_SIZE,
  },
  pressed: {
    opacity: 0.6,
  },
});
