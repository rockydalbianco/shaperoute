import { useEffect, useRef, useState } from "react";
import {
  AccessibilityInfo,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { onOwnerChange } from "../account/currentOwner";
import { selectionFeel } from "../haptics/haptics";
import { t } from "../i18n";
import { color, font, fontWeight, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { MarkButton } from "../watermarks/MarkButton";
import { removeMark } from "../watermarks/marksStore";
import type { CatchPlace } from "./catches";
import { addCatch, catchesNow, removeCatch } from "./catchStore";
import { FirstCatchSheet } from "./FirstCatchSheet";

/** Drawn for MuW on Lucide's grid, as the other signs of `sports/`. */
const FISH_SIGN = require("../../assets/ui/sports/fish.png");

/** A second tap this soon is the same catch, tapped twice, in ms. */
export const DOUBLE_TAP_MS = 1000;

/** How long what came of a tap stays on screen, in ms. */
export const LINE_MS = 8000;

/** From this size of the phone's text «Undo» goes under the words. */
const LARGE_TEXT = 1.3;

type Props = {
  /** The latest position, or null when there is none: not found yet, or not
   * allowed. Whoever records the outing has it: nothing is asked here. */
  fix: CatchPlace | null;
};

/** One tap: when, and where the phone was. */
type Tapped = { atMs: number; place: CatchPlace | null };

/** What came of a tap, in words; `undoId` is the catch «Undo» deletes. */
type Line = { text: string; undoId: string | null };

/**
 * «Catch» (TASK-693 part A2, ADR-0501; the user's D2): one tap and the catch
 * is kept on the phone, with its place when there is one. Before the first
 * one a notice says what MuW is not (D6): «Got it» saves that catch, with
 * the instant and the place of the tap; closing it saves nothing. What came
 * of it is written over the button, and said to a screen reader, with
 * «Undo» for a catch just saved.
 *
 * Nothing goes from an account to another: signing out or in clears the
 * notice and the line. Mounted by nobody until `FISHING_ON`.
 */
export function CatchButton({ fix }: Props) {
  const large = useWindowDimensions().fontScale >= LARGE_TEXT;
  const [asking, setAsking] = useState(false);
  const [line, setLine] = useState<Line | null>(null);
  // Read and emptied as a finger lands, before anything is drawn again: a
  // second touch finds nothing left to do.
  const waiting = useRef<Tapped | null>(null);
  const undoing = useRef<string | null>(null);
  const lastTapMs = useRef<number | null>(null);
  // What to say once the notice is gone: said under it, it would be lost.
  const toSay = useRef<string | null>(null);

  useEffect(
    () =>
      onOwnerChange(() => {
        waiting.current = null;
        undoing.current = null;
        lastTapMs.current = null;
        toSay.current = null;
        setAsking(false);
        setLine(null);
      }),
    [],
  );

  useEffect(() => {
    if (line === null) {
      return;
    }
    const timer = setTimeout(() => {
      undoing.current = null;
      setLine(null);
    }, LINE_MS);
    return () => clearTimeout(timer);
  }, [line]);

  function show(text: string, undoId: string | null, afterNotice = false) {
    undoing.current = undoId;
    setLine({ text, undoId });
    if (afterNotice) {
      toSay.current = text;
    } else {
      AccessibilityInfo.announceForAccessibility(text);
    }
  }

  function save({ atMs, place }: Tapped, afterNotice = false) {
    const result = addCatch(atMs, place);
    if (result.kind === "caught") {
      selectionFeel();
      const text =
        place === null
          ? t("No position yet: the catch is saved without a spot.")
          : t("Catch saved");
      show(text, result.caught.id, afterNotice);
    } else if (result.kind === "full") {
      show(
        t("You already have 1000 catches: delete one to add this."),
        null,
        afterNotice,
      );
    } else {
      if (result.strayMarkId !== null) {
        removeMark(result.strayMarkId);
      }
      show(t("This could not be kept on the phone. Try again."), null, afterNotice);
    }
  }

  /** Whether the finger is still on the same tap. */
  function sameTap(nowMs: number): boolean {
    // Either way: the phone's clock may be put back.
    return (
      lastTapMs.current !== null && Math.abs(nowMs - lastTapMs.current) < DOUBLE_TAP_MS
    );
  }

  function tap() {
    const atMs = Date.now();
    if (sameTap(atMs) || waiting.current !== null) {
      return;
    }
    lastTapMs.current = atMs;
    if (catchesNow().length === 0) {
      waiting.current = { atMs, place: fix };
      setLine(null);
      undoing.current = null;
      setAsking(true);
      return;
    }
    save({ atMs, place: fix });
  }

  // The second touch of a double tap may land on the notice as it comes up:
  // it neither accepts it unread nor closes it.
  function accept() {
    if (sameTap(Date.now())) {
      return;
    }
    const tapped = waiting.current;
    waiting.current = null;
    setAsking(false);
    if (tapped !== null) {
      save(tapped, true);
    }
  }

  function close() {
    if (sameTap(Date.now())) {
      return;
    }
    waiting.current = null;
    setAsking(false);
  }

  function noticeGone() {
    const text = toSay.current;
    toSay.current = null;
    if (text !== null) {
      AccessibilityInfo.announceForAccessibility(text);
    }
  }

  function undo() {
    const id = undoing.current;
    undoing.current = null;
    if (id === null) {
      return;
    }
    if (removeCatch(id).kind === "removed") {
      setLine(null);
    } else {
      // Still there, and «Undo» with it, to try again.
      show(t("Something went wrong."), id);
    }
  }

  return (
    <View style={styles.all} pointerEvents="box-none">
      {line !== null && (
        <View style={[styles.line, large && styles.lineLarge]} testID="catch-line">
          <Text style={[styles.text, !large && styles.textBeside]}>{line.text}</Text>
          {line.undoId !== null && (
            <Tap
              style={styles.undo}
              onPress={undo}
              accessibilityRole="button"
              testID="catch-undo"
            >
              <Text style={styles.undoText}>{t("Undo")}</Text>
            </Tap>
          )}
        </View>
      )}
      <MarkButton label={t("Catch")} icon={FISH_SIGN} onPress={tap} testID="catch" />
      <FirstCatchSheet
        visible={asking}
        onAccept={accept}
        onClose={close}
        onHidden={noticeGone}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  all: {
    alignItems: "flex-end",
    gap: space.md,
  },
  line: {
    alignSelf: "stretch",
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    paddingHorizontal: space.lg,
    paddingVertical: space.md,
    borderRadius: radius.xl,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  lineLarge: {
    flexDirection: "column",
    alignItems: "stretch",
  },
  text: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
  textBeside: {
    flex: 1,
  },
  undo: {
    minHeight: MIN_TAP_SIZE,
    minWidth: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  undoText: {
    ...font.body,
    color: color.text,
    fontWeight: fontWeight.semibold,
  },
});
