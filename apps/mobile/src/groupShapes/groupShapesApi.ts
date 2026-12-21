import type {
  GroupShape,
  GroupShapeCard,
  GroupShapePiece,
  GroupShapePieceRun,
  GroupShapeRequest,
  GroupShapes,
  GroupShapeStatus,
} from "@shaperoute/shared-types";

import { type AccountOutcome, ask } from "../api/accounts";
import { isRecord } from "../api/guards";
import { isPerson } from "../api/people";

/**
 * The group shapes of the API (TASK-602 part A, ADR-0468, docs/API.md
 * «Group shapes»), read without trusting the answer. Only the members of
 * a group see its shapes: for anyone else, and for an API of before, the
 * addresses say 404 and the app shows nothing.
 */

type Options = { fetchFn?: typeof fetch; key?: string | null };

const STATUSES: readonly GroupShapeStatus[] = ["going", "done", "over", "cancelled"];
const PIECE_STATES: readonly string[] = ["free", "held", "done"];

function isPoint(value: unknown): boolean {
  return (
    Array.isArray(value) &&
    value.length === 2 &&
    value.every((v) => typeof v === "number" && Number.isFinite(v))
  );
}

function isLine(value: unknown): boolean {
  return Array.isArray(value) && value.length >= 2 && value.every(isPoint);
}

function isText(value: unknown): value is string | null {
  return value === null || typeof value === "string";
}

function isTime(value: unknown): boolean {
  return typeof value === "string" && !Number.isNaN(Date.parse(value));
}

export function isGroupShapePiece(body: unknown): body is GroupShapePiece {
  return (
    isRecord(body) &&
    typeof body.n === "number" &&
    isLine(body.points) &&
    typeof body.length_m === "number" &&
    PIECE_STATES.includes(body.state as string) &&
    (body.person === null || isPerson(body.person)) &&
    typeof body.mine === "boolean" &&
    // Part A2; absent from a server before it.
    (body.former_member === undefined || typeof body.former_member === "boolean")
  );
}

export function isGroupShape(body: unknown): body is GroupShape {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.group_id === "string" &&
    typeof body.title === "string" &&
    typeof body.activity === "string" &&
    typeof body.city === "string" &&
    isText(body.shape) &&
    isText(body.word) &&
    typeof body.distance_m === "number" &&
    isLine(body.points) &&
    isTime(body.starts_at) &&
    isTime(body.ends_at) &&
    STATUSES.includes(body.status as GroupShapeStatus) &&
    (body.done_at === null || isTime(body.done_at)) &&
    Array.isArray(body.pieces) &&
    body.pieces.length >= 2 &&
    body.pieces.every(isGroupShapePiece) &&
    typeof body.pieces_done === "number" &&
    (body.started_by === null || isPerson(body.started_by)) &&
    typeof body.can_cancel === "boolean"
  );
}

export function isGroupShapeCard(body: unknown): body is GroupShapeCard {
  return (
    isRecord(body) &&
    typeof body.id === "string" &&
    typeof body.title === "string" &&
    typeof body.activity === "string" &&
    isText(body.shape) &&
    isText(body.word) &&
    typeof body.distance_m === "number" &&
    typeof body.pieces === "number" &&
    typeof body.pieces_done === "number" &&
    isTime(body.starts_at) &&
    isTime(body.ends_at) &&
    STATUSES.includes(body.status as GroupShapeStatus)
  );
}

export function isGroupShapes(body: unknown): body is GroupShapes {
  return (
    isRecord(body) && Array.isArray(body.shapes) && body.shapes.every(isGroupShapeCard)
  );
}

export function isGroupShapePieceRun(body: unknown): body is GroupShapePieceRun {
  return (
    isRecord(body) &&
    typeof body.done === "boolean" &&
    typeof body.covered === "number" &&
    isGroupShape(body.shape)
  );
}

function nothing(_body: unknown, status: number): _body is null {
  return status === 204;
}

function shapePath(id: string, tail = ""): string {
  return `/group-shapes/${encodeURIComponent(id)}${tail}`;
}

function piecePath(id: string, n: number, tail = ""): string {
  return shapePath(id, `/pieces/${n}${tail}`);
}

/** POST /groups/{id}/shapes: a member starts one, from a route of theirs. */
export function createGroupShape(
  baseUrl: string,
  token: string,
  groupId: string,
  body: GroupShapeRequest,
  options: Options = {},
): Promise<AccountOutcome<GroupShape>> {
  return ask(
    baseUrl,
    `/groups/${encodeURIComponent(groupId)}/shapes`,
    { method: "POST", body, token },
    isGroupShape,
    options,
  );
}

/** GET /groups/{id}/shapes: the group's last shapes, the newest first. */
export function fetchGroupShapes(
  baseUrl: string,
  token: string,
  groupId: string,
  options: Options = {},
): Promise<AccountOutcome<GroupShapes>> {
  return ask(
    baseUrl,
    `/groups/${encodeURIComponent(groupId)}/shapes`,
    { method: "GET", token },
    isGroupShapes,
    options,
  );
}

/** GET /group-shapes/{id}: the shape, its pieces and who holds them. */
export function fetchGroupShape(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<GroupShape>> {
  return ask(baseUrl, shapePath(id), { method: "GET", token }, isGroupShape, options);
}

/** DELETE /group-shapes/{id}: who started it, or the group's admins. */
export function cancelGroupShape(
  baseUrl: string,
  token: string,
  id: string,
  options: Options = {},
): Promise<AccountOutcome<null>> {
  return ask(baseUrl, shapePath(id), { method: "DELETE", token }, nothing, options);
}

/** «Take this piece» (PUT) or «Leave» (DELETE): the shape as it is after. */
export function holdPiece(
  baseUrl: string,
  token: string,
  id: string,
  n: number,
  hold: boolean,
  options: Options = {},
): Promise<AccountOutcome<GroupShape>> {
  return ask(
    baseUrl,
    piecePath(id, n),
    { method: hold ? "PUT" : "DELETE", token },
    isGroupShape,
    options,
  );
}

/** «Use an activity I did»: the saved activity `key` judged against the
 * piece; done when it covers enough of it. */
export function drawPiece(
  baseUrl: string,
  token: string,
  id: string,
  n: number,
  key: string,
  options: Options = {},
): Promise<AccountOutcome<GroupShapePieceRun>> {
  return ask(
    baseUrl,
    piecePath(id, n, "/run"),
    { method: "POST", body: { key }, token },
    isGroupShapePieceRun,
    options,
  );
}
