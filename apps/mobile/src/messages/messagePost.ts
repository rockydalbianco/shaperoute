import {
  type DrawingDetail,
  type FeedPost,
  type MessagePostCard,
  type MessagePostRequest,
  PLAN_SOURCE,
  RECIPE_SOURCE,
  ROUTINE_SOURCE,
} from "@shaperoute/shared-types";

import { drawingThumbSource } from "../api/drawings";
import { t, tLater } from "../i18n";
import { shapeName } from "../i18n/shapeNames";
import { distanceLabel } from "../units/format";

/** Said in place of the card of a post who reads may not open, or gone
 * (text approved on 2026-11-12). */
export const POST_GONE = tLater("This post is no longer available.");

/**
 * A post sent in a message (TASK-455, ADR-0382, the user's choices of
 * 2026-11-12): a pointer to a drawing somebody published, never a copy. The
 * message carries the drawing's id and nothing of it; whoever reads it is
 * shown its card only while they may open the post itself. So a post for
 * its owner's followers can be sent to anyone, and opens only for who
 * follows them.
 */
export type PostToSend = {
  /** The drawing's id. */
  id: string;
  author: { public_id: string; username: string };
  /** Every member sees it; false: only who follows its author. */
  everyone: boolean;
};

/** A post of the Feed or of a profile's list, to send. */
export function postOfFeed(
  post: Pick<FeedPost, "id" | "author" | "visibility">,
): PostToSend {
  return {
    id: post.id,
    author: post.author,
    // An API before TASK-208 has no visibility: its drawings are for all.
    everyone: post.visibility === undefined || post.visibility === "everyone",
  };
}

/** A drawing opened whole on the map, to send. */
export function postOfDrawing(
  drawing: Pick<DrawingDetail, "id" | "author" | "public">,
): PostToSend {
  return { id: drawing.id, author: drawing.author, everyone: drawing.public };
}

/** What POST /conversations/{public_id}/messages takes for it. */
export function postAttachment(post: PostToSend): MessagePostRequest {
  return { post_id: post.id };
}

/**
 * What the choice of the friend says before a post for its owner's
 * followers is sent (text approved on 2026-11-12); null for a post everyone
 * sees, and for one's own, which its followers are told nothing about.
 */
export function followersNote(post: PostToSend, me: string | null): string | null {
  if (post.everyone || post.author.public_id === me) {
    return null;
  }
  return t("Only people who follow {user} can open it.", {
    user: post.author.username,
  });
}

/** What the card calls the post: its owner's title, else what it draws, or
 * the name of the plan or the routine posted (TASK-562), or of the recipe
 * (TASK-564 part D); empty for a run without a title, a shape or a word. */
export function postTitle(
  card: Pick<MessagePostCard, "title" | "shape" | "word" | "route_title" | "name">,
): string {
  if (card.title !== null && card.title !== "") {
    return card.title;
  }
  if (card.name !== undefined && card.name !== null && card.name !== "") {
    return card.name;
  }
  if (card.shape !== null) {
    return shapeName(card.shape);
  }
  return card.word ?? card.route_title ?? "";
}

/** What a post without a run sent in a message is (TASK-562): «Workout
 * plan» or «Stretching routine», the words of its tile in the Feed
 * (PlanPostTile, RoutinePostTile); null for the post of a run, and from an
 * API of before. */
export function postKind(card: Pick<MessagePostCard, "source">): string | null {
  if (card.source === PLAN_SOURCE) {
    return t("Workout plan");
  }
  if (card.source === ROUTINE_SOURCE) {
    return t("Stretching routine");
  }
  return null;
}

/** «by ada · 4.0 km»: who published it and how long it is (the text «by
 * {user}» approved on 2026-11-12); a post without a line has no length. A
 * recipe (TASK-564 part D) says what it is and whose in one line, «Recipe
 * by ada», the words of its card in «Community recipes» (approved on
 * 2026-12-05). */
export function postByline(
  card: Pick<MessagePostCard, "author" | "distance_m" | "preview" | "source">,
): string {
  if (card.source === RECIPE_SOURCE) {
    return t("Recipe by {name}", { name: card.author.username });
  }
  const by = t("by {user}", { user: card.author.username });
  return card.preview.length < 2 ? by : `${by} · ${distanceLabel(card.distance_m)}`;
}

/** Where the cover of a recipe sent in a message is read (TASK-564 part
 * D): its thumbnail, a photo of the post fetched with the token; null for
 * any other post, for a recipe whose card has no cover, and while nobody
 * is in. */
export function postCover(
  card: Pick<MessagePostCard, "source" | "cover">,
  apiUrl: string | null | undefined,
  token: string | null | undefined,
  apiKey?: string | null,
): { uri: string; headers: Record<string, string> } | null {
  const cover = card.cover;
  if (card.source !== RECIPE_SOURCE || !cover || !apiUrl || !token) {
    return null;
  }
  // Its place is not said on the card, and the address already carries it.
  const photo = { n: 1, url: cover.url, width: cover.width, height: cover.height };
  return apiKey === undefined
    ? drawingThumbSource(apiUrl, token, photo)
    : drawingThumbSource(apiUrl, token, photo, apiKey);
}
