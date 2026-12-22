import type {
  GroupOutingDetail,
  GroupRunRide,
  GroupRunRideRequest,
  GroupRunRides,
  Person,
} from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { sessionEnded } from "../../account/messages";
import type { AccountOutcome } from "../../api/accounts";
import { personPhotoSource } from "../../api/people";
import { t } from "../../i18n";
import { PersonPhoto } from "../../profile/PersonPhoto";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { fetchRides, putRide, removeRide } from "./ridesApi";
import { GROUP_RIDES_ON } from "./ridesOn";
import { ridesProblem, ridesSummary, seatsLabel } from "./ridesText";
import { SeatsStepper } from "./SeatsStepper";

/** The free seats «I can drive» starts from (the user's choice D2). */
export const FIRST_SEATS = 3;
const FACE = 36;

type Props = {
  /** Null while the page reads the outing. */
  run: GroupOutingDetail | null;
  /** Who looks goes: said «I'm going», or organised it. */
  goes: boolean;
  apiUrl: string | null;
  token: string | null;
  onSessionEnded: () => void;
  onOpenProfile: (person: Person) => void;
  /** The group's chat, where the members agree on times and where to meet. */
  onOpenChat: (groupId: string) => void;
  /** For the tests: the switch, the fake fetch. */
  on?: boolean;
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

type Loaded = { kind: "none" } | { kind: "ready"; rides: GroupRunRides };

/** «I can drive» being chosen: the seats of a first offer, or of one
 * changed («Change seats», where 0 is «Full»). */
type Offering = { first: boolean; seats: number };

/**
 * «Rides» on the page of an outing of a group (TASK-626 part B, ADR-0478),
 * under «I'm going»: who drives with the free seats, who needs a ride, one's
 * own with «Change seats» and «Remove», «I can drive» and «I need a ride»,
 * and the group's chat to agree on the rest. Only for who goes, before the
 * start, as the API answers it: nothing when off, for an outing not of a
 * group, cancelled, started or over, for who does not go, and when the API
 * says 403 or 404 (not a member, an API of before). Never a place, an
 * address or a phone number: only who, which of the two and the seats.
 */
export function RidesSection({
  run,
  goes,
  apiUrl,
  token,
  onSessionEnded,
  onOpenProfile,
  onOpenChat,
  on = GROUP_RIDES_ON,
  fetchFn,
  apiKey,
}: Props) {
  const [loaded, setLoaded] = useState<Loaded>({ kind: "none" });
  const [problem, setProblem] = useState<string | null>(null);
  const [offering, setOffering] = useState<Offering | null>(null);
  const [busy, setBusy] = useState(false);
  // A second tap before the first answer sends nothing: the state is read
  // a render late, the ref at once.
  const sending = useRef(false);
  // The page gives a new function at each render: it is not read again.
  const ended = useRef(onSessionEnded);
  useEffect(() => {
    ended.current = onSessionEnded;
  });
  const groupId = typeof run?.group_id === "string" ? run.group_id : null;
  const shown =
    on &&
    run !== null &&
    groupId !== null &&
    run.status === "upcoming" &&
    goes &&
    apiUrl !== null &&
    token !== null;
  const runId = run?.id ?? null;
  // Hidden («Not going», started) or another outing: nothing of before
  // shows when it comes back, set while rendering as React advises.
  const showing = shown ? runId : null;
  const [before, setBefore] = useState(showing);
  if (showing !== before) {
    setBefore(showing);
    setLoaded({ kind: "none" });
    setProblem(null);
    setOffering(null);
  }

  useEffect(() => {
    if (!shown || runId === null) {
      return;
    }
    let live = true;
    void fetchRides(apiUrl as string, token as string, runId, {
      fetchFn,
      key: apiKey,
    }).then((outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind === "ok") {
        setLoaded({ kind: "ready", rides: outcome.value });
      } else if (sessionEnded(outcome)) {
        ended.current();
      }
      // Not a member, an API of before, no network: nothing shows.
    });
    return () => {
      live = false;
    };
  }, [apiKey, apiUrl, fetchFn, runId, shown, token]);

  if (!shown || runId === null || groupId === null || loaded.kind !== "ready") {
    return null;
  }
  const { rides } = loaded;
  if (!rides.may_ride && problem === null) {
    return null;
  }
  const outingId: string = runId;
  const options = { fetchFn, key: apiKey };

  async function change(
    work: () => Promise<AccountOutcome<GroupRunRides | null>>,
  ): Promise<void> {
    if (sending.current) {
      return;
    }
    sending.current = true;
    setBusy(true);
    setProblem(null);
    const outcome = await work();
    let after: AccountOutcome<GroupRunRides | null> = outcome;
    if (outcome.kind === "ok" && outcome.value === null) {
      // Removed: the rides are read again.
      after = await fetchRides(apiUrl as string, token as string, outingId, options);
    }
    sending.current = false;
    setBusy(false);
    if (sessionEnded(outcome)) {
      ended.current();
      return;
    }
    if (outcome.kind === "ok") {
      setOffering(null);
      if (after.kind === "ok" && after.value !== null) {
        setLoaded({ kind: "ready", rides: after.value });
      }
      return;
    }
    // Refused or lost: what was there stays, and the reason shows. Out of
    // the group, blocked or the outing gone meanwhile: the rides are read
    // again, and a 403 or 404 takes them off the screen.
    setProblem(ridesProblem(outcome));
    if (outcome.kind === "api_error") {
      const again = await fetchRides(
        apiUrl as string,
        token as string,
        outingId,
        options,
      );
      if (again.kind === "ok") {
        setLoaded({ kind: "ready", rides: again.value });
      } else if (again.kind === "api_error") {
        setLoaded({ kind: "none" });
      }
    }
  }

  function ride(body: GroupRunRideRequest) {
    void change(() =>
      putRide(apiUrl as string, token as string, outingId, body, options),
    );
  }

  function remove() {
    void change(() => removeRide(apiUrl as string, token as string, outingId, options));
  }

  // One's own ride shows in its list also past the lists' cap.
  const mine = rides.mine;
  const listed = (list: GroupRunRide[], kind: GroupRunRide["kind"]) =>
    mine !== null &&
    mine.kind === kind &&
    !list.some((one) => one.person.public_id === mine.person.public_id)
      ? [...list, mine]
      : list;
  const drivers = listed(rides.drivers, "drive");
  const looking = listed(rides.looking, "need");
  const summary = ridesSummary({ ...rides, drivers, looking });

  function row(one: GroupRunRide) {
    return (
      <View
        key={one.person.public_id}
        style={styles.row}
        testID={`ride-${one.person.public_id}`}
      >
        <Tap
          style={styles.person}
          onPress={() => onOpenProfile(one.person)}
          accessibilityRole="button"
          accessibilityLabel={t("{name}'s profile", { name: one.person.username })}
        >
          <PersonPhoto
            person={one.person}
            size={FACE}
            source={personPhotoSource(apiUrl, token, one.person)}
          />
          <Text style={styles.name}>{one.person.username}</Text>
        </Tap>
        {one.kind === "drive" && one.seats !== null && (
          <Text style={styles.seats}>{seatsLabel(one.seats)}</Text>
        )}
        {one.mine && offering === null && (
          <View style={styles.own}>
            {one.kind === "drive" && (
              <Tap
                style={styles.small}
                onPress={() => setOffering({ first: false, seats: one.seats ?? 0 })}
                disabled={busy}
                accessibilityRole="button"
                testID="ride-change-seats"
              >
                <Text style={styles.smallText}>{t("Change seats")}</Text>
              </Tap>
            )}
            <Tap
              style={styles.small}
              onPress={remove}
              disabled={busy}
              accessibilityRole="button"
              testID="ride-remove"
            >
              <Text style={[styles.smallText, styles.removeText]}>{t("Remove")}</Text>
            </Tap>
          </View>
        )}
      </View>
    );
  }

  return (
    <View style={styles.block} testID="group-run-rides">
      <Text style={styles.label} accessibilityRole="header">
        {t("Rides")}
      </Text>
      {rides.may_ride && (
        <>
          <Text style={styles.facts} testID="rides-summary">
            {summary ?? t("No rides yet.")}
          </Text>
          {drivers.length > 0 && (
            <>
              <Text style={styles.label}>{t("Drivers")}</Text>
              {drivers.map(row)}
            </>
          )}
          {looking.length > 0 && (
            <>
              <Text style={styles.label}>{t("Looking for a ride")}</Text>
              {looking.map(row)}
            </>
          )}
          {offering !== null && (
            <View style={styles.offer} testID="ride-offer">
              <SeatsStepper
                value={offering.seats}
                least={offering.first ? 1 : 0}
                onChange={(seats) => setOffering({ ...offering, seats })}
                testID="ride-seats"
              />
              <View style={styles.buttons}>
                <Tap
                  style={[styles.button, styles.primary]}
                  onPress={() => ride({ kind: "drive", seats: offering.seats })}
                  disabled={busy}
                  accessibilityRole="button"
                  testID="ride-offer-send"
                >
                  <Text style={[styles.buttonText, styles.primaryText]}>
                    {offering.first ? t("I can drive") : t("Save")}
                  </Text>
                </Tap>
                <Tap
                  style={styles.button}
                  onPress={() => setOffering(null)}
                  disabled={busy}
                  accessibilityRole="button"
                  testID="ride-offer-cancel"
                >
                  <Text style={styles.buttonText}>{t("Cancel")}</Text>
                </Tap>
              </View>
            </View>
          )}
          {mine === null && offering === null && (
            <View style={styles.buttons}>
              <Tap
                style={styles.button}
                onPress={() => setOffering({ first: true, seats: FIRST_SEATS })}
                disabled={busy}
                accessibilityRole="button"
                testID="ride-drive"
              >
                <Text style={styles.buttonText}>{t("I can drive")}</Text>
              </Tap>
              <Tap
                style={styles.button}
                onPress={() => ride({ kind: "need" })}
                disabled={busy}
                accessibilityRole="button"
                testID="ride-need"
              >
                <Text style={styles.buttonText}>{t("I need a ride")}</Text>
              </Tap>
            </View>
          )}
        </>
      )}
      {problem !== null && (
        <Text style={styles.problem} accessibilityRole="alert" testID="rides-problem">
          {problem}
        </Text>
      )}
      {rides.may_ride && (
        <>
          <Text style={styles.muted}>
            {t("Agree on times and where to meet in the group chat.")}
          </Text>
          <Tap
            style={styles.button}
            onPress={() => onOpenChat(groupId)}
            accessibilityRole="button"
            testID="rides-open-chat"
          >
            <Text style={styles.buttonText}>{t("Open group chat")}</Text>
          </Tap>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  block: {
    gap: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
    marginTop: space.sm,
  },
  facts: {
    color: color.text,
    fontSize: fontSize.body,
  },
  muted: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  row: {
    flexDirection: "row",
    flexWrap: "wrap",
    alignItems: "center",
    gap: space.sm,
    minHeight: MIN_TAP_SIZE,
  },
  person: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
    flexShrink: 1,
    minHeight: MIN_TAP_SIZE,
  },
  name: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
    flexShrink: 1,
  },
  seats: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  own: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.xs,
    marginLeft: "auto",
  },
  small: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    paddingHorizontal: space.sm,
  },
  smallText: {
    color: color.text,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  removeText: {
    color: color.error,
  },
  offer: {
    gap: space.sm,
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  button: {
    minHeight: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: color.borderStrong,
    backgroundColor: color.surfaceRaised,
    paddingHorizontal: space.md,
  },
  primary: {
    backgroundColor: color.accent,
    borderColor: color.accent,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.onAccent,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
});
