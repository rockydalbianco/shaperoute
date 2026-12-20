import type { GroupShape, GroupShapeCard } from "@shaperoute/shared-types";
import { useEffect, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../account/messages";
import { t } from "../i18n";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { GroupShapeForm } from "./GroupShapeForm";
import { fetchGroupShapes } from "./groupShapesApi";

/** The shape the group's page shows: the newest not cancelled, going or
 * as far as it got; null when there is none. */
export function shownShape(shapes: readonly GroupShapeCard[]): GroupShapeCard | null {
  return shapes.find((one) => one.status !== "cancelled") ?? null;
}

/** What the card says under the title: how far the group got. */
export function cardStatus(card: GroupShapeCard): string {
  const done = card.pieces_done;
  const total = card.pieces;
  if (card.status === "done") {
    return t("Done together");
  }
  if (card.status === "over") {
    return t("Time is up: {done} of {total} pieces drawn.", { done, total });
  }
  return t("{done} of {total} pieces done", { done, total });
}

type Listed =
  { kind: "loading" } | { kind: "none" } | { kind: "ready"; shapes: GroupShapeCard[] };

type Props = {
  groupId: string;
  /** How many members the group has: as many pieces at most. */
  members: number;
  /** Opens the page of a shape over the group's. */
  onOpen: (shapeId: string) => void;
  /** Changes when a shape changed elsewhere: the shapes are read again. */
  asked: number;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Group shape» on a group's page, for its members (TASK-602 part B,
 * ADR-0468): the group's shape, going or as far as it got, and «New group
 * shape» when none is going. An API of before says 404: nothing shows.
 */
export function GroupShapesSection({
  groupId,
  members,
  onOpen,
  asked,
  fetchFn,
  apiKey,
}: Props) {
  const { apiUrl, account } = useFollowsDoor();
  const token =
    account.state.status === "signedIn" ? account.state.session.token : null;
  const [listed, setListed] = useState<Listed>({ kind: "loading" });
  const [creating, setCreating] = useState(false);
  const [created, setCreated] = useState(0);

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchGroupShapes(apiUrl, token, groupId, { fetchFn, key: apiKey }).then(
      (outcome) => {
        if (!live) {
          return;
        }
        if (outcome.kind === "ok") {
          setListed({ kind: "ready", shapes: outcome.value.shapes });
          return;
        }
        if (sessionEnded(outcome)) {
          account.sessionEnded(token);
        }
        setListed({ kind: "none" });
      },
    );
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, asked, created, fetchFn, groupId, token]);

  if (listed.kind === "loading") {
    return <ActivityIndicator color={color.textMuted} />;
  }
  if (listed.kind === "none") {
    return null;
  }
  const card = shownShape(listed.shapes);
  const going = card?.status === "going";
  return (
    <View style={styles.section} testID="group-shapes">
      {card !== null && (
        <Tap
          style={styles.card}
          onPress={() => onOpen(card.id)}
          accessibilityRole="button"
          testID={`group-shape-card-${card.id}`}
        >
          <Text style={styles.cardTitle} numberOfLines={1}>
            {card.title}
          </Text>
          <Text style={styles.cardStatus}>{cardStatus(card)}</Text>
        </Tap>
      )}
      {!going && (
        <>
          <Text style={styles.hint}>
            {t("Draw one big shape together: each member runs one piece.")}
          </Text>
          <Tap
            style={styles.button}
            onPress={() => setCreating(true)}
            accessibilityRole="button"
            testID="group-new-shape"
          >
            <Text style={styles.buttonText}>{t("New group shape")}</Text>
          </Tap>
        </>
      )}
      {creating && (
        <GroupShapeForm
          groupId={groupId}
          members={members}
          onClose={() => setCreating(false)}
          onDone={(shape: GroupShape) => {
            setCreating(false);
            setCreated((n) => n + 1);
            onOpen(shape.id);
          }}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space.sm,
  },
  card: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  cardTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  cardStatus: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  hint: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  button: {
    alignSelf: "flex-start",
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.md,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
