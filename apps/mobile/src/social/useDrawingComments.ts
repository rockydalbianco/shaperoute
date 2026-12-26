import type {
  Comment,
  CommentReactionKind,
  CommentsPage,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useRef, useState } from "react";

import { commentProblem } from "../api/comments";
import { reactionNotSaved } from "../api/reactions";
import { useCommentsDoor } from "./commentsDoor";
import {
  withMoreReplies,
  withMyReaction,
  withoutComment,
  withReactions,
  withReply,
} from "./commentThreads";
import { commentsMoved, commentsRead, nextTurn, useCommentsNow } from "./drawingCounts";

/** The comments of one drawing as its card and its sheet show them. */
export type DrawingComments = {
  /** `off`: nobody signed in, or an API without comments: no button. */
  status: "loading" | "ready" | "failed" | "off";
  /** The comments, each with the replies shown under it (TASK-454). */
  comments: Comment[];
  /** How many the drawing has, replies too, also on pages not asked for yet. */
  total: number;
  /** True while there are older pages to ask for: «Show more». */
  more: boolean;
  /** Why the list did not come; null when it did. */
  problem: string | null;
  sending: boolean;
  /** Why the last comment did not go, or the last delete; null when it did. */
  sendProblem: string | null;
  reload: () => void;
  showMore: () => void;
  /**
   * `sent`: the field empties. `rejected`: a negative comment, which the
   * sheet says in an alert (ADR-0176); the words stay to be changed. With
   * `replyTo`, a comment or a reply, the words go under its comment.
   */
  send: (text: string, replyTo?: Comment) => Promise<Sent>;
  /** A comment takes its replies along; a reply goes alone. */
  remove: (commentId: string) => void;
  /** The app reaches the replies and the reactions (TASK-454 part C); a
   * comment offers them when the API sent its own too (`hasThreads`). */
  threads: boolean;
  /** The next replies of a comment: «View N more replies». */
  showReplies: (commentId: string) => void;
  /**
   * One's own reaction to a comment or a reply becomes `kind`, or goes when
   * it is `kind` already. Shown at once, and back as it was, with
   * `sendProblem`, if the API refuses.
   */
  react: (comment: Comment, kind: CommentReactionKind) => void;
};

/** What came of a comment written. */
export type Sent = "sent" | "rejected" | "failed";

type Shown = {
  status: DrawingComments["status"];
  comments: Comment[];
  total: number;
  next: string | null;
  problem: string | null;
};

const LOADING: Shown = {
  status: "loading",
  comments: [],
  total: 0,
  next: null,
  problem: null,
};

/** The first page, as the list shows it. */
function firstPage({ comments, next, total }: CommentsPage): Shown {
  return { status: "ready", comments, next, total, problem: null };
}

/**
 * The comments of `drawingId`, the oldest first, a page at a time. How many
 * there are is the same in every copy of the drawing on the screen (TASK-679,
 * `drawingCounts`): one written on its page counts on its card too.
 */
export function useDrawingComments(
  drawingId: string,
  /** Asks nothing yet (TASK-355 part B): a card of the Feed knows how many
   * there are, and reads them when its sheet first opens. */
  wait = false,
): DrawingComments {
  const door = useCommentsDoor();
  // How many there are for every copy; null until one of them asked.
  const now = useCommentsNow(door, drawingId);
  // The answer for one drawing: another's is not this one's.
  const [answer, setAnswer] = useState<{ asked: string; shown: Shown } | null>(null);
  // «Try again», or a comment gone from another phone, asks once more.
  const [tries, setTries] = useState(0);
  const [sending, setSending] = useState(false);
  const [sendProblem, setSendProblem] = useState<string | null>(null);
  // Where the replies of each comment go on, by comment: the `next` of the
  // last page asked for. A list asked again starts each from the beginning.
  const repliesNext = useRef(new Map<string, string | null>());
  // One reaction at a time: the next waits for the API's answer to this one.
  const reacting = useRef(false);

  useEffect(() => {
    if (wait) {
      return;
    }
    let live = true;
    const at = nextTurn();
    repliesNext.current = new Map();
    void door.pageOf(drawingId, null).then((outcome) => {
      if (!live) {
        return;
      }
      let shown: Shown;
      if (outcome === null) {
        shown = { ...LOADING, status: "off" };
      } else if (outcome.kind === "ok") {
        shown = firstPage(outcome.value);
        commentsRead(door, drawingId, shown.total, at);
      } else if (outcome.kind === "api_error" && outcome.code === "http_error") {
        // An API from before comments, or a drawing gone private: nothing to show.
        shown = { ...LOADING, status: "off" };
      } else {
        shown = { ...LOADING, status: "failed", problem: commentProblem(outcome) };
      }
      setAnswer({ asked: drawingId, shown });
    });
    return () => {
      live = false;
    };
  }, [door, drawingId, tries, wait]);

  const shown = answer !== null && answer.asked === drawingId ? answer.shown : LOADING;
  // A card that has not read its list yet says how many there are, if known.
  const status =
    wait && shown.status === "loading" && now !== null ? "ready" : shown.status;

  // Written or deleted elsewhere, on another copy or before a page of «Feed»
  // that counts it: the number is right at once, and the list is read again
  // behind the one that shows, which stays when it does not come.
  const behind = shown.status === "ready" && now !== null && now !== shown.total;
  useEffect(() => {
    if (!behind) {
      return;
    }
    let live = true;
    const at = nextTurn();
    void door.pageOf(drawingId, null).then((outcome) => {
      if (live && outcome !== null && outcome.kind === "ok") {
        repliesNext.current = new Map();
        commentsRead(door, drawingId, outcome.value.total, at);
        setAnswer({ asked: drawingId, shown: firstPage(outcome.value) });
      }
    });
    return () => {
      live = false;
    };
  }, [behind, door, drawingId, now]);

  // The list that shows, for what a delete takes with it.
  const list = useRef(shown.comments);
  useEffect(() => {
    list.current = shown.comments;
  }, [shown.comments]);

  /** `change` on what is shown, if it is still this drawing's list. */
  const update = useCallback(
    (asked: string, change: (was: Shown) => Shown) =>
      setAnswer((was) =>
        was === null || was.asked !== asked || was.shown.status !== "ready"
          ? was
          : { asked, shown: change(was.shown) },
      ),
    [],
  );

  const reload = useCallback(() => {
    setAnswer(null);
    setTries((n) => n + 1);
  }, []);

  const next = shown.status === "ready" ? shown.next : null;
  const showMore = useCallback(() => {
    if (next === null) {
      return;
    }
    const asked = drawingId;
    const at = nextTurn();
    void door.pageOf(asked, next).then((outcome) => {
      if (outcome === null) {
        return;
      }
      if (outcome.kind !== "ok") {
        setSendProblem(commentProblem(outcome));
        return;
      }
      const page = outcome.value;
      const total = commentsRead(door, asked, page.total, at);
      update(asked, (was) => {
        // One written here meanwhile may come again in the page: once.
        const seen = new Set(was.comments.map((c) => c.id));
        return {
          ...was,
          comments: [...was.comments, ...page.comments.filter((c) => !seen.has(c.id))],
          next: page.next,
          total,
        };
      });
    });
  }, [door, drawingId, next, update]);

  const send = useCallback(
    async (text: string, replyTo?: Comment): Promise<Sent> => {
      const asked = drawingId;
      setSending(true);
      setSendProblem(null);
      const outcome =
        replyTo === undefined
          ? await door.write(asked, text)
          : await door.write(asked, text, replyTo.id);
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
      const added = outcome.value;
      commentsMoved(door, asked, 1);
      update(asked, (was) => {
        // A reply goes under its comment, wherever that is in the list.
        const under = withReply(was.comments, added);
        if (under !== null) {
          return { ...was, comments: under, total: was.total + 1 };
        }
        // A comment is the newest: shown now only when the end is shown. A
        // reply whose comment is on a page not asked for comes with it.
        const atEnd = was.next === null && (added.parent_id ?? null) === null;
        return {
          ...was,
          comments: atEnd ? [...was.comments, added] : was.comments,
          total: was.total + 1,
        };
      });
      return "sent";
    },
    [door, drawingId, update],
  );

  const remove = useCallback(
    (commentId: string) => {
      const asked = drawingId;
      setSendProblem(null);
      void door.remove(commentId).then((outcome) => {
        if (outcome === null) {
          return;
        }
        if (outcome.kind === "ok") {
          // Its replies went with it, shown or not.
          const gone = Math.max(1, withoutComment(list.current, commentId).gone);
          commentsMoved(door, asked, -gone);
          update(asked, (was) => ({
            ...was,
            comments: withoutComment(was.comments, commentId).comments,
            total: Math.max(0, was.total - gone),
          }));
        } else if (outcome.kind === "api_error" && outcome.code === "http_error") {
          // Already gone, or no longer ours to delete: the list as it is now.
          reload();
        } else {
          setSendProblem(commentProblem(outcome));
        }
      });
    },
    [door, drawingId, reload, update],
  );

  const { threads } = door;
  const showReplies = useCallback(
    (commentId: string) => {
      if (threads === undefined) {
        return;
      }
      const asked = drawingId;
      const cursors = repliesNext.current;
      void threads
        .repliesOf(commentId, cursors.get(commentId) ?? null)
        .then((outcome) => {
          if (outcome === null) {
            return;
          }
          if (outcome.kind !== "ok") {
            setSendProblem(commentProblem(outcome));
            return;
          }
          const page = outcome.value;
          cursors.set(commentId, page.next);
          update(asked, (was) => ({
            ...was,
            comments: withMoreReplies(
              was.comments,
              commentId,
              page.comments,
              page.total,
            ),
          }));
        });
    },
    [drawingId, threads, update],
  );

  const react = useCallback(
    (comment: Comment, kind: CommentReactionKind) => {
      const before = comment.reactions;
      if (threads === undefined || before === undefined || reacting.current) {
        return;
      }
      const asked = drawingId;
      // One's own again takes it away.
      const mine = before.mine === kind ? null : kind;
      const show = (reactions: typeof before) =>
        update(asked, (was) => ({
          ...was,
          comments: withReactions(was.comments, comment.id, reactions),
        }));
      reacting.current = true;
      setSendProblem(null);
      show(withMyReaction(before, mine));
      void threads.react(comment.id, mine).then((outcome) => {
        reacting.current = false;
        if (outcome !== null && outcome.kind === "ok") {
          // What the API counts is what stays.
          show(outcome.value);
        } else {
          show(before);
          setSendProblem(reactionNotSaved());
        }
      });
    },
    [drawingId, threads, update],
  );

  return {
    status,
    comments: shown.comments,
    total: status === "ready" ? (now ?? shown.total) : shown.total,
    more: shown.status === "ready" && shown.next !== null,
    problem: shown.problem,
    sending,
    sendProblem,
    reload,
    showMore,
    send,
    remove,
    threads: threads !== undefined,
    showReplies,
    react,
  };
}
