import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Tap } from "../ui/Tap";
import { type InviteApi, mayInvite } from "./outingInviteApi";

/** An answer later than this is dropped: the card is being read by then. */
export const INVITE_WAIT_MS = 2000;

/**
 * «Invite» on the card of somebody one follows on the Live map (TASK-592
 * part E4b): only where the two already write to each other. Asked once,
 * when the card opens, never as the map refreshes. Until the answer, and
 * without one, there is nothing: no error, no empty place. It stands on a
 * line of its own over the other buttons, so that when it comes the card
 * grows upwards and no button moves under the finger.
 */
type Props = {
  api: InviteApi;
  publicId: string;
  onPress: () => void;
};

export function InviteButton({ api, publicId, onPress }: Props) {
  const [open, setOpen] = useState(false);
  // The card's own request: another `api` object is no reason to ask again.
  const first = useRef({ api, publicId });
  useEffect(() => {
    let waiting = true;
    const late = setTimeout(() => {
      waiting = false;
    }, INVITE_WAIT_MS);
    void mayInvite(first.current.api, first.current.publicId).then((may) => {
      if (waiting && may) {
        setOpen(true);
      }
    });
    return () => {
      waiting = false;
      clearTimeout(late);
    };
  }, []);
  if (!open) {
    return null;
  }
  return (
    <Tap
      style={styles.button}
      onPress={onPress}
      accessibilityRole="button"
      testID="live-map-invite"
    >
      <Text style={styles.text}>{t("Invite")}</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: space.sm,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
  },
  text: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
});
