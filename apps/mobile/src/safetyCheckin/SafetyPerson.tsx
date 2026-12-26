import type { Person } from "@shaperoute/shared-types";
import type { ReactNode } from "react";
import { StyleSheet, Text, View } from "react-native";

import { personPhotoSource } from "../api/people";
import { PersonPhoto } from "../profile/PersonPhoto";
import { color, fontSize, fontWeight, MIN_TAP_SIZE, space } from "../theme/tokens";
import type { SafetyApi } from "./safetyApi";

/** The side of a member's picture, as in the other lists of people. */
const PHOTO_SIDE = 40;

type Props = {
  api: SafetyApi;
  /** A member of MuW, or null for an address. */
  person: Person | null;
  /** The address, when there is no person. */
  email?: string | null;
  /** How they stand, under the name. */
  note?: string | null;
  /** Not a contact one can count on now: the name in grey. */
  dim?: boolean;
  /** What can be done, at the end of the line. */
  children?: ReactNode;
};

/** One line of the lists of «Safety contacts» (TASK-597 part C1): who, how
 * they stand, and what can be done. */
export function SafetyPerson({
  api,
  person,
  email = null,
  note = null,
  dim = false,
  children,
}: Props) {
  return (
    <View style={styles.line}>
      {person !== null && (
        <PersonPhoto
          person={person}
          size={PHOTO_SIDE}
          source={personPhotoSource(api.baseUrl, api.token, person, api.key)}
        />
      )}
      <View style={styles.words}>
        <Text style={[styles.name, dim && styles.dim]} numberOfLines={1}>
          {person?.username ?? email}
        </Text>
        {note !== null && <Text style={styles.note}>{note}</Text>}
      </View>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  line: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  dim: {
    color: color.textMuted,
  },
  note: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
});
