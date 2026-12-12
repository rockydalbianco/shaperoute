import type { GroupShape, GroupShapePiece, LatLon } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { useFavoritesDoor } from "../favorites/favoritesDoor";
import { FREE_PIECE_COLOR, PERSON_COLORS } from "../game/personColors";
import { timeLeftText } from "../game/timeLeft";
import { closeGroupPage, openGroupShape } from "../groups/groupDoor";
import { GroupSubPage, LineButton } from "../groups/GroupSubPage";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import { color, fontSize, fontWeight, radius, space } from "../theme/tokens";
import { distanceLabel } from "../units/format";
import { ActivityChoice } from "./ActivityChoice";
import {
  cancelGroupShape,
  drawPiece,
  fetchGroupShape,
  holdPiece,
} from "./groupShapesApi";
import { favoriteOfPiece } from "./pieceRoute";

/** The height of the drawing of the shape at the top of its page. */
const DRAWING_HEIGHT = 220;
/** The room around the drawing's line. */
const PAD = 12;

export type Segment = {
  left: number;
  top: number;
  length: number;
  angle: number;
  /** Index into the pieces. */
  piece: number;
};

/**
 * The segments of every piece in a box `width` × `height`, all in one
 * frame: the whole line fitted inside `pad`, north up, metres east and north
 * kept in proportion (as RouteThumb, for one line). Each segment says its
 * piece, for its colour.
 */
export function pieceSegments(
  pieces: readonly { points: readonly LatLon[] }[],
  width: number,
  height: number,
  pad: number,
): Segment[] {
  const all = pieces.flatMap((piece) => piece.points);
  if (all.length < 2) {
    return [];
  }
  const midLat = all.reduce((sum, [lat]) => sum + lat, 0) / all.length;
  const k = Math.cos((midLat * Math.PI) / 180);
  const xs = all.map(([, lon]) => lon * k);
  const ys = all.map(([lat]) => lat);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const spanX = Math.max(Math.max(...xs) - minX, 1e-9);
  const spanY = Math.max(maxY - minY, 1e-9);
  const scale = Math.min((width - 2 * pad) / spanX, (height - 2 * pad) / spanY);
  const offX = (width - spanX * scale) / 2;
  const offY = (height - spanY * scale) / 2;
  const at = ([lat, lon]: LatLon): [number, number] => [
    offX + (lon * k - minX) * scale,
    offY + (maxY - lat) * scale,
  ];
  const segments: Segment[] = [];
  pieces.forEach((piece, index) => {
    for (let i = 1; i < piece.points.length; i += 1) {
      const [x1, y1] = at(piece.points[i - 1]);
      const [x2, y2] = at(piece.points[i]);
      const length = Math.hypot(x2 - x1, y2 - y1);
      if (length < 0.5) {
        continue;
      }
      segments.push({
        left: (x1 + x2) / 2 - length / 2,
        top: (y1 + y2) / 2,
        length,
        angle: (Math.atan2(y2 - y1, x2 - x1) * 180) / Math.PI,
        piece: index,
      });
    }
  });
  return segments;
}

/**
 * The colour of each piece: a free one faint; a held or done one in the
 * colour of its person, the people in the order of the pieces (as the
 * Play's pieces, game/personColors). A held piece is drawn lighter than a
 * done one.
 */
export function pieceColors(pieces: readonly GroupShapePiece[]): string[] {
  const order: string[] = [];
  pieces.forEach((piece) => {
    const id = piece.person?.public_id;
    if (piece.state !== "free" && id !== undefined && !order.includes(id)) {
      order.push(id);
    }
  });
  return pieces.map((piece) => {
    const id = piece.person?.public_id;
    if (piece.state === "free") {
      return FREE_PIECE_COLOR;
    }
    const i = id === undefined ? -1 : order.indexOf(id);
    return i < 0 ? color.textMuted : PERSON_COLORS[i % PERSON_COLORS.length];
  });
}

/** What a piece's line says of it: free, yours, whose. */
export function pieceState(piece: GroupShapePiece): string {
  if (piece.state === "free") {
    return t("Free");
  }
  if (piece.state === "held") {
    if (piece.mine) {
      return t("Yours");
    }
    return piece.person === null
      ? ""
      : t("Taken by {name}", { name: piece.person.username });
  }
  if (piece.former_member === true) {
    // Who left the group (part A2): never a name or a picture.
    return t("Done by a former member");
  }
  return piece.person === null
    ? t("Done")
    : t("Done by {name}", { name: piece.person.username });
}

/**
 * What to say when a change of a piece is refused (TASK-602 part A2): the
 * server's own words when they tell what happened, translated; anything
 * else, «Something went wrong.».
 */
export function problemOf(outcome: AccountOutcome<unknown>): string {
  if (outcome.kind === "api_error") {
    switch (outcome.message) {
      case "Someone holds this piece already.":
        return t("Someone holds this piece already.");
      case "This piece is done already.":
        return t("This piece is done already.");
      case "This group shape is over.":
        return t("This group shape is over.");
      case "This activity drew another piece of this shape already.":
        return t("This activity drew another piece of this shape already.");
    }
  }
  return t("Something went wrong.");
}

/** The line under the drawing: how far the group got, and the time left. */
export function shapeStatus(shape: GroupShape, nowMs: number): string {
  const total = shape.pieces.length;
  const done = shape.pieces_done;
  if (shape.status === "done") {
    return t("Done together");
  }
  if (shape.status === "over") {
    return t("Time is up: {done} of {total} pieces drawn.", { done, total });
  }
  if (shape.status === "cancelled") {
    return "";
  }
  return `${t("{done} of {total} pieces done", { done, total })} · ${timeLeftText(
    shape.ends_at,
    nowMs,
  )}`;
}

type Loaded =
  | { kind: "loading" }
  | { kind: "failed"; problem: string }
  | { kind: "ready"; shape: GroupShape };

type Props = {
  groupId: string;
  shapeId: string;
  onBack: () => void;
  /** The shape changed here (a piece, a cancel): the group's page reads its
   * shapes again. */
  onChanged: () => void;
  /** For the tests: the fake fetch and the clock. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
  now?: () => number;
};

/**
 * The page of a group shape (TASK-602 part B, ADR-0468), over the group's
 * page: the shape drawn with its pieces in the colours of who holds or did
 * them, how far the group got, and the pieces. A member takes a free piece
 * (one at a time), leaves it, «Start» puts it on the map as a route, and
 * «Use an activity I did» sends a saved activity to draw it. Who started
 * it, or the group's admins, cancel it. Never a track, a time or a pace of
 * anyone's run: the pieces are drawn with their planned line.
 */
export function GroupShapePage({
  groupId,
  shapeId,
  onBack,
  onChanged,
  fetchFn,
  apiKey,
  now = Date.now,
}: Props) {
  const { width } = useWindowDimensions();
  const { apiUrl, account } = useFollowsDoor();
  const favorites = useFavoritesDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [note, setNote] = useState<string | null>(null);
  const [choosing, setChoosing] = useState<number | null>(null);
  // Read again after a refused change: the shape moved meanwhile.
  const [reads, setReads] = useState(0);
  const options = { fetchFn, key: apiKey };

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGroupShape(apiUrl, token, shapeId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setLoaded({ kind: "ready", shape: outcome.value });
          return;
        }
        if (sessionEnded(outcome)) {
          account.sessionEnded(token);
        }
        setLoaded({ kind: "failed", problem: t("Something went wrong.") });
      },
    );
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, fetchFn, shapeId, token, reads]);

  function failed(outcome: AccountOutcome<unknown>) {
    if (token !== null && sessionEnded(outcome)) {
      account.sessionEnded(token);
    }
    setProblem(problemOf(outcome));
    if (outcome.kind === "api_error") {
      setReads((n) => n + 1);
    }
  }

  async function act(run: () => Promise<AccountOutcome<GroupShape>>) {
    setBusy(true);
    setProblem(null);
    setNote(null);
    const outcome = await run();
    setBusy(false);
    if (outcome.kind === "ok") {
      setLoaded({ kind: "ready", shape: outcome.value });
      onChanged();
      return;
    }
    failed(outcome);
  }

  function hold(piece: GroupShapePiece, take: boolean) {
    if (apiUrl !== null && token !== null) {
      void act(() => holdPiece(apiUrl, token, shapeId, piece.n, take, options));
    }
  }

  function start(shape: GroupShape, piece: GroupShapePiece) {
    favorites.show(favoriteOfPiece(shape, piece), () =>
      openGroupShape(groupId, shapeId),
    );
    closeGroupPage();
  }

  async function draw(n: number, key: string) {
    setChoosing(null);
    if (apiUrl === null || token === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    setNote(null);
    const outcome = await drawPiece(apiUrl, token, shapeId, n, key, options);
    setBusy(false);
    if (outcome.kind !== "ok") {
      failed(outcome);
      return;
    }
    setLoaded({ kind: "ready", shape: outcome.value.shape });
    onChanged();
    setNote(
      outcome.value.done
        ? t("Piece done!")
        : t("This activity doesn't follow the piece enough: cover at least 80% of it."),
    );
  }

  function cancel() {
    Alert.alert(t("Cancel group shape"), undefined, [
      { text: t("Not now"), style: "cancel" },
      {
        text: t("Cancel group shape"),
        style: "destructive",
        onPress: () => {
          if (apiUrl === null || token === null) {
            return;
          }
          setBusy(true);
          void cancelGroupShape(apiUrl, token, shapeId, options).then((outcome) => {
            setBusy(false);
            if (outcome.kind === "ok") {
              onChanged();
              onBack();
            } else {
              failed(outcome);
            }
          });
        },
      },
    ]);
  }

  const shape = loaded.kind === "ready" ? loaded.shape : null;
  const going = shape?.status === "going";
  const holding = shape?.pieces.some((piece) => piece.mine && piece.state === "held");
  const drawingWidth = width - 2 * space.lg;
  const colors = shape === null ? [] : pieceColors(shape.pieces);
  const segments =
    shape === null
      ? []
      : pieceSegments(shape.pieces, drawingWidth, DRAWING_HEIGHT, PAD);

  return (
    <GroupSubPage
      title={shape?.title ?? t("Group shape")}
      onBack={onBack}
      testID="group-shape-page"
    >
      {loaded.kind === "loading" && <ActivityIndicator color={color.textMuted} />}
      {loaded.kind === "failed" && (
        <Text style={styles.problem} accessibilityRole="alert">
          {loaded.problem}
        </Text>
      )}
      {shape !== null && (
        <>
          <View
            style={[styles.drawing, { width: drawingWidth, height: DRAWING_HEIGHT }]}
            accessible={false}
            testID="group-shape-drawing"
          >
            {segments.map((s, i) => (
              <View
                key={i}
                style={[
                  styles.segment,
                  {
                    left: s.left,
                    top: s.top - 2,
                    width: s.length + 1,
                    backgroundColor: colors[s.piece],
                    opacity: shape.pieces[s.piece].state === "held" ? 0.5 : 1,
                    transform: [{ rotate: `${s.angle}deg` }],
                  },
                ]}
              />
            ))}
          </View>
          <Text style={styles.status} testID="group-shape-status">
            {shapeStatus(shape, now())}
          </Text>
          {note !== null && (
            <Text style={styles.note} accessibilityRole="alert">
              {note}
            </Text>
          )}
          {problem !== null && (
            <Text style={styles.problem} accessibilityRole="alert">
              {problem}
            </Text>
          )}
          <Text style={styles.label} accessibilityRole="header">
            {t("Pieces")}
          </Text>
          {shape.pieces.map((piece, i) => (
            <View
              key={piece.n}
              style={styles.piece}
              testID={`group-shape-piece-${piece.n}`}
            >
              <View style={styles.pieceLine}>
                <View style={[styles.swatch, { backgroundColor: colors[i] }]} />
                <Text style={styles.pieceName}>
                  {`${t("Piece {n}", { n: piece.n })} · ${distanceLabel(piece.length_m)}`}
                </Text>
                <Text style={styles.pieceState}>{pieceState(piece)}</Text>
              </View>
              {going && (
                <View style={styles.actions}>
                  {piece.state === "free" && !holding && (
                    <LineButton
                      label={t("Take this piece")}
                      onPress={() => hold(piece, true)}
                      disabled={busy}
                      testID={`group-shape-take-${piece.n}`}
                    />
                  )}
                  {piece.state === "held" && piece.mine && (
                    <>
                      <LineButton
                        label={t("Start")}
                        onPress={() => start(shape, piece)}
                        disabled={busy}
                        testID={`group-shape-start-${piece.n}`}
                      />
                      <LineButton
                        label={t("Use an activity I did")}
                        onPress={() => setChoosing(piece.n)}
                        disabled={busy}
                        testID={`group-shape-use-${piece.n}`}
                      />
                      <LineButton
                        label={t("Leave")}
                        onPress={() => hold(piece, false)}
                        disabled={busy}
                        testID={`group-shape-leave-${piece.n}`}
                      />
                    </>
                  )}
                </View>
              )}
            </View>
          ))}
          {going && shape.can_cancel && (
            <LineButton
              label={t("Cancel group shape")}
              onPress={cancel}
              disabled={busy}
              danger
              testID="group-shape-cancel"
            />
          )}
          {choosing !== null && (
            <ActivityChoice
              shape={shape}
              onClose={() => setChoosing(null)}
              onChosen={(key) => void draw(choosing, key)}
              fetchFn={fetchFn}
              apiKey={apiKey}
            />
          )}
        </>
      )}
    </GroupSubPage>
  );
}

const styles = StyleSheet.create({
  drawing: {
    alignSelf: "center",
    borderRadius: radius.md,
    backgroundColor: color.surface,
    overflow: "hidden",
  },
  segment: {
    position: "absolute",
    height: 4,
    borderRadius: 2,
  },
  status: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  note: {
    color: color.text,
    fontSize: fontSize.body,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  piece: {
    gap: space.sm,
  },
  pieceLine: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  swatch: {
    width: 12,
    height: 12,
    borderRadius: 6,
  },
  pieceName: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pieceState: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  actions: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
});
