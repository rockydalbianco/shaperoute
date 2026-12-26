import type { ReactionKind, ReactionsSummary } from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";

import { commentProblem } from "../api/comments";
import { reactionNotSaved } from "../api/reactions";
import {
  endChange,
  nextTurn,
  reactionsRead,
  startChange,
  useReactionsNow,
} from "./drawingCounts";
import { type EmojiKind, withMine } from "./reactionKinds";
import { type ReactionsDoor, useReactionsDoor } from "./reactionsDoor";

/** The reactions of one drawing as its card shows them. */
export type DrawingReactions = {
  /** `off`: nobody signed in, or an API without reactions: nothing shows. */
  status: "loading" | "ready" | "off";
  counts: ReactionsSummary["counts"];
  total: number;
  /** The reaction of who looks; null without one. */
  mine: ReactionKind | null;
  /** Why the last reaction came back as it was; null when it stayed. */
  problem: string | null;
  /**
   * Leaves an emoji in place of one's own, or takes it away when it is
   * one's own already. Shown at once, and back as it was if the API
   * refuses.
   */
  choose: (kind: EmojiKind) => void;
  /** Takes one's own away, whichever it is. */
  remove: () => void;
  /** True while a super like and its comment are on their way. */
  sending: boolean;
  /** Why the last super like did not go; null when it did. */
  sendProblem: string | null;
  /**
   * The super like with its comment. Never shown before the API keeps it:
   * the comment can be refused. `rejected`: a negative comment, which the
   * sheet says in an alert (ADR-0176).
   */
  superLike: (comment: string) => Promise<SuperLiked>;
  /** Forgets why the last super like did not go: the sheet opens clean. */
  forgetSendProblem: () => void;
};

/** What came of a super like. */
export type SuperLiked = "sent" | "rejected" | "failed";

const NO_COUNTS: ReactionsSummary["counts"] = {
  super_like: 0,
  fire: 0,
  clap: 0,
  strong: 0,
  laugh: 0,
  wow: 0,
};

type Shown = { status: DrawingReactions["status"]; summary: ReactionsSummary };

const LOADING: Shown = {
  status: "loading",
  summary: { counts: NO_COUNTS, total: 0, mine: null },
};

/** What a page of the Feed already says of a post's reactions (TASK-355
 * part B): how many, and one's own. */
export type KnownReactions = { total: number; mine: ReactionKind | null };

/** The counts a card keeps beside what it was told: only one's own, which
 * is all `withMine` needs to move the total by one. */
function knownShown(known: KnownReactions): Shown {
  const counts = { ...NO_COUNTS };
  if (known.mine !== null) {
    counts[known.mine] = 1;
  }
  return { status: "ready", summary: { counts, total: known.total, mine: known.mine } };
}

/**
 * The reactions of `drawingId`, and the ways to leave one. With `known`,
 * from a page of the Feed, nothing is asked: the card starts from it, and
 * the API's answer to one's own reaction takes its place (TASK-355 part B).
 * What the API answers, and a change on its way, are shared by every copy of
 * the drawing on the screen (TASK-679, `drawingCounts`): only why a change
 * did not go stays where it was tried.
 */
export function useDrawingReactions(
  drawingId: string,
  known?: KnownReactions,
): DrawingReactions {
  const door = useReactionsDoor();
  // What every copy of this drawing shows; null until one of them asked.
  const now = useReactionsNow(door, drawingId);
  // The read that came to nothing: another drawing's, or another account's,
  // is not this one's.
  const [off, setOff] = useState<{ door: ReactionsDoor; asked: string } | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [sending, setSending] = useState(false);
  const [sendProblem, setSendProblem] = useState<string | null>(null);

  const told = known !== undefined;
  useEffect(() => {
    // Told by the Feed: no request for this card.
    if (told) {
      return;
    }
    let live = true;
    const at = nextTurn();
    void door.of(drawingId).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome !== null && outcome.kind === "ok") {
        reactionsRead(door, drawingId, outcome.value, at);
      } else {
        // Nobody signed in, an API from before reactions, a drawing gone
        // private, no connection: nothing to show, but what is known.
        setOff({ door, asked: drawingId });
      }
    });
    return () => {
      live = false;
    };
  }, [door, drawingId, told]);

  const shown: Shown =
    now !== null
      ? { status: "ready", summary: now }
      : known !== undefined
        ? knownShown(known)
        : off !== null && off.door === door && off.asked === drawingId
          ? { ...LOADING, status: "off" }
          : LOADING;
  const ready = shown.status === "ready";
  const { summary } = shown;

  /** One's own becomes `kind` (null: none), at once; back if the API refuses. */
  const change = useCallback(
    (kind: EmojiKind | null) => {
      const asked = drawingId;
      // One change at a time: the next waits for the API's answer to this one.
      if (
        !ready ||
        summary.mine === kind ||
        !startChange(door, asked, withMine(summary, kind))
      ) {
        return;
      }
      setProblem(null);
      const answered =
        kind === null
          ? door.remove(asked)
          : door.leave(asked, kind, null).then((outcome) =>
              // Only the reactions of the answer: an emoji has no comment.
              outcome !== null && outcome.kind === "ok"
                ? { kind: "ok" as const, value: outcome.value.reactions }
                : outcome,
            );
      void answered.then((outcome) => {
        if (outcome !== null && outcome.kind === "ok") {
          endChange(door, asked, outcome.value);
        } else {
          endChange(door, asked, null);
          setProblem(reactionNotSaved());
        }
      });
    },
    [door, drawingId, ready, summary],
  );

  const mine = summary.mine;
  const choose = useCallback(
    // One's own again takes it away.
    (kind: EmojiKind) => change(mine === kind ? null : kind),
    [change, mine],
  );
  const remove = useCallback(() => change(null), [change]);

  const superLike = useCallback(
    async (comment: string): Promise<SuperLiked> => {
      const asked = drawingId;
      if (!ready || !startChange(door, asked, null)) {
        return "failed";
      }
      setSending(true);
      setSendProblem(null);
      setProblem(null);
      const outcome = await door.leave(asked, "super_like", comment);
      const kept = outcome !== null && outcome.kind === "ok";
      endChange(door, asked, kept ? outcome.value.reactions : null);
      setSending(false);
      if (outcome === null) {
        return "failed";
      }
      if (outcome.kind === "api_error" && outcome.code === "comment_rejected") {
        return "rejected";
      }
      if (outcome.kind !== "ok") {
        setSendProblem(commentProblem(outcome));
        return "failed";
      }
      return "sent";
    },
    [door, drawingId, ready],
  );

  const forgetSendProblem = useCallback(() => setSendProblem(null), []);

  return {
    status: shown.status,
    counts: summary.counts,
    total: summary.total,
    mine,
    problem,
    choose,
    remove,
    sending,
    sendProblem,
    superLike,
    forgetSendProblem,
  };
}
