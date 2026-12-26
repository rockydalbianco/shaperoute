import type { User } from "@shaperoute/shared-types";
import { type ReactNode, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { AboutRows } from "../about/AboutRows";
import type { AboutId } from "../about/documents";
import type { Account } from "../account/useAccount";
import { apiUrl } from "../api/apiUrl";
import { OfflineMapsSetting } from "../engine/OfflineMapsSetting";
import { GearSetting } from "../gear/GearSetting";
import { t } from "../i18n";
import { AppsDevicesSetting } from "../settings/AppsDevicesSetting";
import { ApproveFollowersSetting } from "../settings/ApproveFollowersSetting";
import { BodySetting } from "../settings/BodySetting";
import { CycleSetting } from "../settings/CycleSetting";
import { DataCopySetting } from "../settings/DataCopySetting";
import { EmailSetting } from "../settings/EmailSetting";
import { FeedbackSetting } from "../settings/FeedbackSetting";
import { GallerySetting } from "../settings/GallerySetting";
import { LiveMapSetting } from "../settings/LiveMapSetting";
import { LanguageSetting } from "../settings/LanguageSetting";
import { NotificationsSetting } from "../settings/NotificationsSetting";
import { PhoneSetting } from "../settings/PhoneSetting";
import { PostLinksSetting } from "../settings/PostLinksSetting";
import { RateMuwRow } from "../settings/RateMuwRow";
import { SafetyContactsSetting } from "../settings/SafetyContactsSetting";
import { ShareMuwRow } from "../settings/ShareMuwRow";
import { SportSetting } from "../settings/SportSetting";
import { StyleSetting } from "../settings/StyleSetting";
import { ToneSetting } from "../settings/ToneSetting";
import { TrackPhotosRow } from "../settings/TrackPhotosRow";
import { UnitsSetting } from "../settings/UnitsSetting";
import { Vo2MaxSetting } from "../settings/Vo2MaxSetting";
import { InSettingsGroup, useSettingsGroup } from "../settings/settingsGroup";
import { useFeedbackService } from "../settings/useFeedbackService";
import { BlockedPeople } from "../social/BlockedPeople";
import { MorningStretchSetting } from "../stretch/MorningStretchSetting";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { Cascade } from "../ui/Cascade";
import { SectionHeader } from "../ui/SectionHeader";
import { Tap } from "../ui/Tap";
import { PhotoRow } from "./PhotoRow";

type Props = {
  user: User;
  account: Account;
  /** Opens «Help», «Terms» or «Privacy» as a page of «Profile» (TASK-184). */
  onAbout: (id: AboutId) => void;
  /** Where «Send feedback» asks (TASK-308), and the fake fetch of the tests. */
  feedbackApi?: { baseUrl: string | null; fetchFn?: typeof fetch; key?: string | null };
};

/**
 * A group of «Settings» under its name; each new setting joins one. The
 * name is the pages' (TASK-523 C1, ADR-0417): a heading, in the colour of
 * the section the group belongs to where it has one (`colour`).
 */
function Section({
  label,
  colour,
  testID,
  children,
}: {
  label: string;
  colour?: string;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View style={styles.section}>
      <SectionHeader title={label} colour={colour} testID={testID} />
      {children}
    </View>
  );
}

/**
 * The rows of a group as one card, as on the iPhone (TASK-523 C1, the
 * user's «Sì, gruppi come iPhone»): the card wears the group's glass of
 * TASK-469, each row inside is flat with a hairline on top
 * (`InSettingsGroup`), and the card's corners hide the first line.
 */
function GroupCard({
  testID,
  endsInNote = false,
  children,
}: {
  testID?: string;
  /** Its last row has a note under it: room below, so the words keep off the edge. */
  endsInNote?: boolean;
  children: ReactNode;
}) {
  const face = useSettingsGroup();
  return (
    <View style={face} testID={testID}>
      <View style={[styles.cardRows, endsInNote && styles.roomBelow]}>
        <View style={styles.firstLineHidden}>
          <InSettingsGroup.Provider value={true}>{children}</InSettingsGroup.Provider>
        </View>
      </View>
    </View>
  );
}

/**
 * «Settings» in «Profile» (TASK-177), in sections: the account with its
 * email and phone number (TASK-183), the people it blocked (TASK-121,
 * here since TASK-457) and the ways out of it, the sport
 * (TASK-189), Strava (TASK-187), the language
 * (TASK-210), the offline maps (TASK-214) and the units (TASK-182) among
 * the preferences with the body under them (TASK-374), the two notification switches (TASK-185), «Send
 * feedback» (TASK-308) and the texts of «ABOUT» (TASK-184). Every row
 * works: none says «Soon» any more.
 * «Delete account» asks first, on the screen (ADR-0120: the API does not).
 * The blocks come one after the other as on the other pages (`Cascade`,
 * TASK-523 C1); the groups keep the glass of TASK-469. Every group is one
 * card, sport, gear and Strava too (TASK-523 C2).
 */
export function SettingsPage({
  user,
  account,
  onAbout,
  feedbackApi = { baseUrl: apiUrl() },
}: Props) {
  const [confirming, setConfirming] = useState(false);
  // The account card wears the glass of the groups (TASK-469 A6b).
  const group = useSettingsGroup();
  const { baseUrl: feedbackUrl, fetchFn, key } = feedbackApi;
  // Only on a server that takes it: an older one answers 404 (TASK-308).
  const takesFeedback = useFeedbackService(feedbackUrl, { fetchFn, key });
  const deleting = account.busy === "delete";
  return (
    <View style={styles.page}>
      {/* The account wears the colour of the account (ADR-0417). */}
      <Cascade index={0}>
        <Section
          label={t("ACCOUNT")}
          colour={color.section.explore}
          testID="settings-group-account"
        >
          <View style={[styles.card, group]}>
            <Text style={styles.username}>{user.username}</Text>
            <Text style={styles.email}>{user.email}</Text>
          </View>
          <GroupCard testID="settings-card-account">
            <PhotoRow name={user.username} />
            <EmailSetting user={user} account={account} />
            <PhoneSetting user={user} account={account} />
            {/* Whom the account blocked, to unblock (TASK-121); here and not on
                the profile since TASK-457. */}
            <BlockedPeople />
            {/* Who MuW warns if one isn't back in time, shown with
                SAFETY_CHECKIN_ON (TASK-597). */}
            <SafetyContactsSetting />
            {/* A copy of everything the account holds, asked here and
                downloaded once ready (TASK-574 part C). */}
            <DataCopySetting account={account} />
          </GroupCard>
        </Section>
      </Cascade>
      {/* One card (TASK-523 C2): Gear and Strava are nothing when off, and
          leave no row. */}
      <Cascade index={1}>
        <Section label={t("SPORT")} testID="settings-group-sport">
          <GroupCard testID="settings-card-sport">
            <SportSetting />
            {/* Shoes, bikes, skis and the rest, with their kilometres (TASK-486). */}
            <GearSetting account={account} />
            {/* Strava's row, or «Apps and devices» with it inside (TASK-607). */}
            <AppsDevicesSetting />
          </GroupCard>
        </Section>
      </Cascade>
      <Cascade index={2}>
        <Section label={t("PREFERENCES")} testID="settings-group-preferences">
          <GroupCard testID="settings-card-preferences" endsInNote>
            <LanguageSetting />
            <OfflineMapsSetting />
            <UnitsSetting />
            <BodySetting />
            {/* «My cycle», kept on this phone only, shown with CYCLE_ON (TASK-673). */}
            {!ROUTES_ONLY && <CycleSetting />}
            {/* The reminder after the alarm, kept on this phone (TASK-466 part D). */}
            {!ROUTES_ONLY && <MorningStretchSetting />}
            {/* The yes of the VO₂ max on the profile, kept by the API (TASK-397). */}
            <Vo2MaxSetting account={account} />
            {/* Whether the links to one's posts work, kept by the API (TASK-455). */}
            <PostLinksSetting account={account} />
            {/* «Public gallery», kept by the API, shown with GALLERY_ON (TASK-596). */}
            <GallerySetting account={account} />
            {/* Who sees one on the Live map, kept by the API, shown with LIVE_MAP_ON (TASK-592). */}
            <LiveMapSetting account={account} />
            {/* Whether others may share a photo with one's track, kept by the API (TASK-525). */}
            <TrackPhotosRow account={account} />
            {/* Whether a follow waits for a yes, kept by the API (TASK-459). */}
            <ApproveFollowersSetting account={account} />
            <ToneSetting />
            {/* MuW Style is advertising: it can be turned off (TASK-384). */}
            <StyleSetting />
          </GroupCard>
        </Section>
      </Cascade>
      {/* Kept in the account; nothing is sent yet (TASK-185). */}
      <Cascade index={3}>
        <Section
          label={t("NOTIFICATIONS")}
          colour={color.section.feed}
          testID="settings-group-notifications"
        >
          <GroupCard testID="settings-card-notifications" endsInNote>
            <NotificationsSetting user={user} account={account} />
          </GroupCard>
        </Section>
      </Cascade>
      {/* A message to whoever runs MuW, kept and emailed (TASK-308). */}
      {takesFeedback && (
        <Cascade index={4}>
          <Section
            label={t("FEEDBACK")}
            colour={color.section.messages}
            testID="settings-group-feedback"
          >
            <FeedbackSetting
              account={account}
              baseUrl={feedbackUrl}
              options={{ fetchFn, key }}
            />
          </Section>
        </Cascade>
      )}
      {/* The guide and the two legal texts, each on its own page (TASK-184). */}
      <Cascade index={5}>
        <Section label={t("ABOUT")} testID="settings-group-about">
          <GroupCard testID="settings-card-about">
            <AboutRows onOpen={onAbout} />
            {/* The phone's sheet with getmuw.app, and the store's page (TASK-608). */}
            <ShareMuwRow />
            <RateMuwRow />
          </GroupCard>
        </Section>
      </Cascade>
      {/* The ways out of the account, last. */}
      <View style={styles.section}>
        <Tap
          style={styles.button}
          onPress={account.signOut}
          disabled={deleting}
          accessibilityRole="button"
        >
          <Text style={styles.buttonText}>{t("Log out")}</Text>
        </Tap>
        {confirming ? (
          <View style={styles.confirm}>
            <Text style={styles.confirmText}>
              {t(
                "Delete your account? Everything that is yours goes with it, at once. It cannot be undone.",
              )}
            </Text>
            <Tap
              style={[styles.button, styles.danger, deleting && styles.busy]}
              onPress={account.deleteAccount}
              disabled={deleting}
              accessibilityRole="button"
              accessibilityState={{ disabled: deleting, busy: deleting }}
            >
              <Text style={[styles.buttonText, styles.dangerText]}>
                {t(deleting ? "Deleting…" : "Delete my account")}
              </Text>
            </Tap>
            <Tap
              style={styles.button}
              onPress={() => {
                setConfirming(false);
                account.clearProblem();
              }}
              disabled={deleting}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>{t("Keep my account")}</Text>
            </Tap>
          </View>
        ) : (
          <Tap
            style={styles.quiet}
            onPress={() => setConfirming(true)}
            accessibilityRole="button"
          >
            <Text style={styles.dangerText}>{t("Delete account")}</Text>
          </Tap>
        )}
        {account.problem && <Text style={styles.problem}>{account.problem}</Text>}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  page: {
    gap: space.xl,
  },
  section: {
    gap: space.lg,
  },
  // The card's own corners clip its rows: the glass stays on the outer view.
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  roomBelow: {
    paddingBottom: space.md,
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  // The account as a quiet card, the name as a heading (TASK-339 D); its
  // edges are those of the groups (TASK-469 A6b, `group`).
  card: {
    gap: space.xs,
    padding: space.md,
    borderRadius: radius.lg,
    backgroundColor: color.surface,
  },
  username: {
    ...font.heading,
    color: color.text,
  },
  email: {
    ...font.small,
    color: color.textMuted,
  },
  // Neutral: the yellow belongs to the route (docs/UI.md, «Il tema»).
  button: {
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: color.surfaceRaised,
    borderWidth: 1,
    borderColor: color.borderStrong,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  quiet: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  // A warning, not glass: the corners of the groups, the edge in red.
  confirm: {
    gap: space.md,
    padding: space.md,
    borderRadius: radius.group,
    borderWidth: 1,
    borderColor: color.error,
    backgroundColor: color.surface,
  },
  confirmText: {
    color: color.text,
    fontSize: fontSize.body,
  },
  danger: {
    borderColor: color.error,
  },
  dangerText: {
    color: color.error,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  busy: {
    opacity: 0.6,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
});
