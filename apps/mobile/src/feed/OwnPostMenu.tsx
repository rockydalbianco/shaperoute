import type { GalleryState } from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useState, useSyncExternalStore } from "react";
import { Pressable, StyleSheet, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import { PostSheet } from "../activities/ActivityPost";
import { type Activity, isImported } from "../api/activities";
import type { AccountOutcome } from "../api/accounts";
import {
  fetchDrawingGallery,
  fetchGallery,
  GALLERY_ON,
  saveDrawingGallery,
} from "../api/gallery";
import { t, tLater } from "../i18n";
import { moderationProblem } from "../social/ReportMenu";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { buttonGlass } from "../ui/buttonGlass";
import { useGlassSheet } from "../ui/SheetGlass";
import { SheetModal } from "../ui/SheetModal";
import { Tap } from "../ui/Tap";
import { useGlassMode } from "../ui/useGlassMode";
import { findOwnActivity } from "./ownPostActivity";

/** The texts of the post's «…», approved by the user on 2026-12-08
 * (TASK-596, «Testi visibili»); the place, the «…» of one's own posts, on
 * 2026-12-09. */
export const REMOVE_FROM_GALLERY = tLater("Remove from gallery");
export const SHOW_IN_GALLERY = tLater("Show in gallery");
export const WAITING_FOR_GALLERY = tLater("Waiting to be checked for the gallery");
/** New, for the user's look before the part is ready: a post the gallery
 * cannot show (not for «Everyone», no drawn route, hidden), or one looked
 * at and left out. */
export const NOT_IN_GALLERY = tLater("This post is not in the gallery.");
/** A post let in whose activity ended less than 24 hours ago (part F, the
 * user's choice of 2026-12-10; the words approved by the user on
 * 2026-12-12): it can be taken out before it shows. */
export const SOON_IN_GALLERY = tLater(
  "Shows in the gallery 24 hours after the activity.",
);

// --- «Public gallery», as the API last said it for a session ---

// Read once per session while the app is open, or as «Settings» has just
// turned it: the «…» of one's own posts is there only while it is on.
let own: { token: string; on: boolean } | null = null;
let asking: string | null = null;
// A read that did not come (no network, a server error): not «off», only
// not known. Asked again by the next post that needs it, not before this.
export const RETRY_AFTER_MS = 60_000;
let failed: { token: string; at: number } | null = null;
const listeners = new Set<() => void>();

/** «Public gallery» as the API has just said it is for this session. */
export function ownGalleryIs(token: string, on: boolean): void {
  if (own !== null && own.token === token && own.on === on) {
    return;
  }
  own = { token, on };
  listeners.forEach((listener) => listener());
}

/** Forgets it: a session that ended, and the tests. */
export function forgetOwnGallery(): void {
  own = null;
  asking = null;
  failed = null;
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

type Api = { fetchFn?: typeof fetch; key?: string | null };

/** Whether an answer says how the switch stands: on or off, an API
 * without the gallery (404: off), or a session that ended (off). A network
 * failure or a server error says nothing. */
function settles(outcome: AccountOutcome<unknown>): boolean {
  return (
    outcome.kind === "ok" ||
    (outcome.kind === "api_error" &&
      (outcome.code === "http_error" || sessionEnded(outcome)))
  );
}

/**
 * Whether «Public gallery» is on for the session `token`: asked of the API
 * once, the first time a post of one's own needs it. False until known,
 * and for an API without the gallery (404). A read that did not come is
 * asked again by a post that needs it at least RETRY_AFTER_MS later.
 */
export function useOwnGallery(
  apiUrl: string,
  token: string,
  enabled: boolean,
  api: Api,
): boolean {
  const known = useSyncExternalStore(subscribe, () => own);
  const { fetchFn, key } = api;
  const needed = enabled && (known === null || known.token !== token);
  useEffect(() => {
    if (!needed || asking === token) {
      return;
    }
    if (
      failed !== null &&
      failed.token === token &&
      Date.now() - failed.at < RETRY_AFTER_MS
    ) {
      return;
    }
    asking = token;
    void fetchGallery(apiUrl, token, { fetchFn, key }).then((outcome) => {
      if (asking !== token) {
        return;
      }
      asking = null;
      if (!settles(outcome)) {
        failed = { token, at: Date.now() };
        return;
      }
      failed = null;
      // An API of before: no «…», and nothing asked again.
      ownGalleryIs(token, outcome.kind === "ok" && outcome.value.gallery);
    });
  }, [apiUrl, fetchFn, key, needed, token]);
  return enabled && known !== null && known.token === token && known.on;
}

// --- The «…» ---

type Step =
  | { kind: "closed" }
  | { kind: "reading" }
  // "off": «Public gallery» is off, the sheet has «Edit post» only.
  | { kind: "state"; gallery: GalleryState | null | "off" }
  | { kind: "finding" }
  | { kind: "sending" }
  | { kind: "said"; words: string };

type Props = {
  apiUrl: string;
  token: string;
  /** The id of the post's drawing. */
  drawingId: string;
  /** When its run started: how «Edit post» finds the activity. */
  startedAt: string;
  onSessionEnded: (token: string) => void;
  /** GALLERY_ON: the gallery's choices; the tests turn it on. */
  enabled?: boolean;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * The «…» of one's own post (TASK-596 part C, ADR-0462; the user's choice
 * of 2026-12-09): only while «Public gallery» is on. Opened, it asks how the
 * post stands and offers «Remove from gallery» or «Show in gallery»; a post
 * waiting to be looked at says so. One tap, no question: the island is not
 * needed, the sheet says what changed.
 *
 * «Edit post» first, always (TASK-621 part A, the user's «Sì, prepara» of
 * 2026-12-17): the form of «My activities» (`PostSheet`) for the post's
 * activity, so one's own post is edited from the Feed too. The «…» is
 * there with the gallery off as well, with «Edit post» only.
 */
export function OwnPostMenu({
  apiUrl,
  token,
  drawingId,
  startedAt,
  onSessionEnded,
  enabled = GALLERY_ON,
  fetchFn,
  apiKey,
}: Props) {
  const api = { fetchFn, key: apiKey };
  const on = useOwnGallery(apiUrl, token, enabled, api);
  const [step, setStep] = useState<Step>({ kind: "closed" });
  // The activity whose post is being edited.
  const [editing, setEditing] = useState<Activity | null>(null);
  const close = () => setStep({ kind: "closed" });

  function shown(outcome: AccountOutcome<{ gallery: GalleryState | null }>) {
    if (outcome.kind === "ok") {
      setStep({ kind: "state", gallery: outcome.value.gallery });
      return;
    }
    setStep({ kind: "said", words: moderationProblem(outcome) });
    if (sessionEnded(outcome)) {
      onSessionEnded(token);
    }
  }

  function open() {
    if (!on) {
      setStep({ kind: "state", gallery: "off" });
      return;
    }
    setStep({ kind: "reading" });
    void fetchDrawingGallery(apiUrl, token, drawingId, api).then(shown);
  }

  function edit() {
    setStep({ kind: "finding" });
    void findOwnActivity(apiUrl, token, startedAt, api).then((found) => {
      if (found.kind === "found") {
        setStep({ kind: "closed" });
        setEditing(found.activity);
        return;
      }
      if (found.kind === "missing") {
        setStep({ kind: "said", words: t("Something went wrong.") });
        return;
      }
      setStep({ kind: "said", words: moderationProblem(found.outcome) });
      if (sessionEnded(found.outcome)) {
        onSessionEnded(token);
      }
    });
  }

  function keep(inGallery: boolean) {
    setStep({ kind: "sending" });
    void saveDrawingGallery(apiUrl, token, drawingId, inGallery, api).then(shown);
  }

  return (
    <>
      <Tap
        style={styles.more}
        onPress={open}
        accessibilityRole="button"
        accessibilityLabel={t("More")}
        hitSlop={space.sm}
        testID="own-post-menu"
      >
        <Text style={styles.moreText}>…</Text>
      </Tap>
      <SheetModal visible={step.kind !== "closed"} onRequestClose={close}>
        <Pressable
          style={styles.backdrop}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
          testID="own-post-backdrop"
        />
        <Sheet>
          {(step.kind === "reading" || step.kind === "finding") && (
            <Text style={styles.words} accessibilityLiveRegion="polite">
              {t("Loading…")}
            </Text>
          )}
          {step.kind === "state" && (
            <>
              <Choice label={t("Edit post")} onPress={edit} />
              {step.gallery !== "off" && <Choices gallery={step.gallery} keep={keep} />}
            </>
          )}
          {step.kind === "sending" && (
            <Text style={styles.words} accessibilityLiveRegion="polite">
              {t("Sending…")}
            </Text>
          )}
          {step.kind === "said" && (
            <Text style={styles.words} accessibilityLiveRegion="polite">
              {step.words}
            </Text>
          )}
          <Choice
            label={step.kind === "said" ? t("Close") : t("Cancel")}
            onPress={close}
          />
        </Sheet>
      </SheetModal>
      {editing !== null && (
        <PostSheet
          visible
          onClose={() => setEditing(null)}
          activityKey={editing.id}
          inFeed
          imported={isImported(editing)}
          track={editing.track_preview}
          rotationDeg={editing.rotation_deg ?? null}
        />
      )}
    </>
  );
}

function Choices({
  gallery,
  keep,
}: {
  gallery: GalleryState | null;
  keep: (inGallery: boolean) => void;
}) {
  if (gallery === "out") {
    return <Choice label={t(SHOW_IN_GALLERY)} onPress={() => keep(true)} />;
  }
  if (gallery === "in") {
    return <Choice label={t(REMOVE_FROM_GALLERY)} onPress={() => keep(false)} />;
  }
  if (gallery === "waiting" || gallery === "soon") {
    return (
      <>
        <Text style={styles.words} accessibilityLiveRegion="polite">
          {t(gallery === "soon" ? SOON_IN_GALLERY : WAITING_FOR_GALLERY)}
        </Text>
        <Choice label={t(REMOVE_FROM_GALLERY)} onPress={() => keep(false)} />
      </>
    );
  }
  return (
    <Text style={styles.words} accessibilityLiveRegion="polite">
      {t(NOT_IN_GALLERY)}
    </Text>
  );
}

/** As the sheet of «…» (social/ReportMenu.tsx). */
function Sheet({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  const [glassSheet, glassBack] = useGlassSheet();
  return (
    <View
      style={[styles.sheet, glassSheet, { paddingBottom: insets.bottom + space.sm }]}
    >
      {glassBack}
      {children}
    </View>
  );
}

function Choice({ label, onPress }: { label: string; onPress: () => void }) {
  const plain = buttonGlass(useGlassMode(), "plain");
  return (
    <Tap style={[styles.choice, plain]} onPress={onPress} accessibilityRole="button">
      <Text style={styles.choiceText}>{label}</Text>
    </Tap>
  );
}

// As social/ReportMenu.tsx.
const styles = StyleSheet.create({
  more: {
    minWidth: MIN_TAP_SIZE,
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  moreText: {
    color: color.textMuted,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  backdrop: {
    flex: 1,
  },
  sheet: {
    gap: space.sm,
    padding: space.lg,
    borderTopLeftRadius: radius.lg,
    borderTopRightRadius: radius.lg,
    borderTopWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  words: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  choice: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    backgroundColor: color.surfaceRaised,
  },
  choiceText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    textAlign: "center",
  },
});
