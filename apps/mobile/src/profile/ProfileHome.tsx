import type { User } from "@shaperoute/shared-types";
import { type ReactNode, useState } from "react";
import { Image, Pressable, StyleSheet, Text, View } from "react-native";

import { t } from "../i18n";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { ROUTES_ONLY } from "../routesOnly/routesOnly";
import { runActivityOf } from "../settings/sport";
import { useSport } from "../settings/useSport";
import { useBlocksVersion } from "../social/blockedNow";
import { FollowLists } from "../social/FollowLists";
import { useFollowsDoor } from "../social/followsDoor";
import { BLACK_YELLOW_ON } from "../theme/blackYellow";
import { LINE_ICONS } from "../sportSigns/lineIcons";
import { SportIcon } from "../sportSigns/SportIcon";
import { TAB_ICON_SIZE } from "../tabs/TabBar";
import { Cascade } from "../ui/Cascade";
import { HERO_HALO_SHARE, HeroCard } from "../ui/HeroCard";
import { ICON_SQUARE } from "../ui/IconSquare";
import { PillButton } from "../ui/PillButton";
import { tintOver } from "../ui/tint";
import { Tap } from "../ui/Tap";
import { settingsRowFace, useSettingsGroup } from "../settings/settingsGroup";
import { BadgesSection } from "./BadgesSection";
import { FirstStep, profileStage } from "./FirstStep";
import { photoBusyText, PhotoChoices } from "./PhotoChoices";
import { ProfileGallery } from "./ProfileGallery";
import { ProfileGroupRuns } from "../groupRuns/ProfileGroupRuns";
import { ProfileGroups } from "../groups/ProfileGroups";
import { ProfileGear } from "../gear/ProfileGear";
import { ProfileHeader } from "./ProfileHeader";
import { OwnSleep } from "./OwnSleep";
import { SharedSleep } from "./SharedSleep";
import { OwnVo2Max } from "./OwnVo2Max";
import { OwnBalance } from "../nutrition/OwnBalance";
import { GymLevels } from "../gym/GymLevels";
import { ActivitiesList } from "../activities/ActivitiesList";
import { WeekStrip } from "../activities/WeekStrip";
import { PersonalBests } from "./PersonalBests";
import { ProfileStats, totalsOf, useOwnProfile } from "./ProfileStats";
import { ProfilePane, ProfileTabsBar, useProfileTab } from "./ProfileTabsLook";
import { bioOf } from "./profileFields";
import { useProfilePhoto } from "./useProfilePhoto";

/** The gear of «Settings», from Lucide as the tab bar's icons (TASK-367). */
const GEAR = require("../../assets/ui/tabs/settings.png");

/** What «Profile» opens from its first page. */
export type ProfileSection = "favorites" | "activities" | "settings";

/** The side of a row's line sign in its square (TASK-510, TASK-523 E). */
const ROW_ICON = 22;

/** «Edit profile» on the violet card: its edge, as a share of the violet. */
const EDIT_EDGE_SHARE = 0.4;

/** «My activities»: the sign of the sport chosen, as the header's button. */
function OwnSportIcon() {
  const sport = useSport();
  return (
    <SportIcon
      activity={runActivityOf(sport)}
      size={ROW_ICON}
      tint={color.background}
    />
  );
}

/**
 * A row's square filled with its colour, the sign over it in the page's
 * colour, as the icons of the iPhone's «Settings» (TASK-523 E, the user's
 * «Sì, la B colorata»): every colour it takes keeps 3:1 on `background`
 * (`theme/sectionContrast.test.ts`, `theme/hueContrast.test.ts`). A picture
 * only: the row says what it is.
 */
function FilledSquare({
  colour,
  testID,
  children,
}: {
  colour: string;
  testID?: string;
  children: ReactNode;
}) {
  return (
    <View
      style={[styles.square, { backgroundColor: colour }]}
      testID={testID}
      importantForAccessibility="no-hide-descendants"
      accessibilityElementsHidden
    >
      {children}
    </View>
  );
}

type Props = {
  user: User;
  /** How many routes the account keeps; null until the list has come. */
  favorites: number | null;
  /** How many runs it recorded; null until the list has come. */
  activities: number | null;
  onOpen: (section: ProfileSection) => void;
  /** «Edit profile»: username and bio (TASK-116). */
  onEdit: () => void;
  /** The first step of a new profile opens «Explore» (TASK-457); left out,
   * its card has no button. */
  onExplore?: () => void;
};

/**
 * The first page of «Profile» with an account (TASK-177): who it is, with
 * the bio and «Edit profile» (TASK-116), who asks to follow it, who does
 * and whom it follows (TASK-211), what it keeps in two tiles with their
 * number, the way to «Settings» (its gear at the top right since
 * TASK-367), and the drawings it made public
 * (TASK-117), as the others see them. A tap on the circle opens the ways
 * to change the picture under it, as the row of «Settings» (TASK-207).
 * After a block the lists of who follows are read again: a block ends
 * every follow. «Messages» is a tab of its own (TASK-367). Its totals under
 * «Edit profile», and its drawings and photos at the bottom, as the others
 * see them (TASK-324).
 *
 * In blocks, top to bottom (TASK-457): who it is; what it did (the totals
 * and the week, or the first step while nothing was done, then bests, VO₂
 * max and gym); who follows; what it keeps; its badges; what it made.
 * «Guide» and «Blocked people» are in «Settings»: this page says only what
 * is of the account.
 *
 * As the other pages since TASK-523 (ADR-0417; part E, the user's «Sì,
 * così», 2026-12-01): the blocks come one after the other (`Cascade`), and
 * what it keeps is one card with a row each, as the iPhone's groups and as
 * «Settings» (part C1): the sign in a square of its colour, the name, the
 * number. Who it is stands on the profile's violet card (`HeroCard`, «Sì,
 * la B colorata»); «Favorites» is red, «My activities» violet, the counts
 * of who follows each of their colour (`social/FollowLists`, «Sì, rosso
 * arancio blu»).
 */
export function ProfileHome({
  user,
  favorites,
  activities,
  onOpen,
  onEdit,
  onExplore,
}: Props) {
  const photo = useProfilePhoto();
  const blocks = useBlocksVersion();
  const { apiUrl, account } = useFollowsDoor();
  const publicId = user.public_id ?? null;
  // Null while it comes; the totals also from an API older than TASK-324.
  const own = useOwnProfile(publicId);
  const totals = own === null ? null : totalsOf(own);
  // Nothing done yet: the first step, not a row of zeros (TASK-457). An API
  // without the totals says nothing of it: the profile as it was.
  const stage =
    own !== null && totals === null ? "active" : profileStage(activities, totals);
  const [photoOpen, setPhotoOpen] = useState(false);
  // The entry of the look's selector on screen (TASK-666 part H).
  const entry = useProfileTab(user.id);
  const busyText = photoBusyText(photo.busy);
  return (
    <View style={styles.home}>
      {/* «Settings» at the top right, as Instagram's (TASK-367, ADR-0311). */}
      <Tap
        style={styles.gear}
        onPress={() => onOpen("settings")}
        accessibilityRole="button"
        accessibilityLabel={t("Settings")}
        hitSlop={space.xs}
      >
        <Image source={GEAR} style={styles.gearIcon} />
      </Tap>
      <Cascade index={0} style={styles.top}>
        <HeroCard colour={color.section.profile} testID="profile-hero">
          <ProfileHeader
            username={user.username}
            bio={bioOf(user)}
            photo={photo.uri}
            detail={user.email}
            // The profile's count has the gym's monthly wins too (TASK-385 F).
            winner={(own?.contest_wins ?? user.contest_wins ?? 0) > 0}
            badges={own?.badges ?? null}
            gamePrizes={own?.game_prizes ?? null}
            photoButton={{
              open: photoOpen,
              busy: photo.busy !== null,
              onPress: () => {
                photo.clearProblem();
                setPhotoOpen(!photoOpen);
              },
            }}
          />
          {photoOpen && (
            // In a box, as under the row of «Settings»: apart from «Edit profile».
            <View style={styles.photoMenu}>
              <PhotoChoices photo={photo} onChosen={() => setPhotoOpen(false)} />
            </View>
          )}
          {busyText !== null && <Text style={styles.photoNote}>{busyText}</Text>}
          {photo.problem !== null && (
            <Text style={styles.problem}>{photo.problem}</Text>
          )}
          {BLACK_YELLOW_ON ? (
            // The look's quiet pill (TASK-666 part E): the yellow one is for
            // the one thing to do on a page, and this is not it.
            <PillButton kind="neutral" label={t("Edit profile")} onPress={onEdit} />
          ) : (
            <Pressable
              style={({ pressed }) => [styles.edit, pressed && styles.pressed]}
              onPress={onEdit}
              accessibilityRole="button"
            >
              <Text style={styles.editText}>{t("Edit profile")}</Text>
            </Pressable>
          )}
        </HeroCard>
        {BLACK_YELLOW_ON && (
          // The look's four entries (TASK-666 part H): who follows goes up
          // with who it is, and under the selector the page shows one entry
          // at a time. `ProfilePane` is not there with the look off.
          <>
            <FollowLists key={blocks} />
            <ProfileTabsBar account={user.id} />
          </>
        )}
        <ProfilePane of="week" shown={entry} style={styles.top}>
          {/* What it did: the totals, then the week and the calendar of every
            sport (TASK-462; nothing from an API without it). */}
          {stage === "active" && totals !== null && <ProfileStats totals={totals} />}
          {stage === "active" && <WeekStrip bests={own?.personal_bests} />}
          {stage === "new" && <FirstStep onExplore={onExplore} />}
          {/* The personal bests (TASK-368): none from an older API. */}
          {own?.personal_bests && <PersonalBests bests={own.personal_bests} />}
          {/* The VO₂ max (TASK-397): none from an API older than it. */}
          {own?.vo2max !== undefined && <OwnVo2Max />}
          {/* Last night's sleep (TASK-467 B3): nothing until part C turns it on. */}
          {ROUTES_ONLY ? <SharedSleep /> : <OwnSleep />}
          {/* The week's calorie balance (TASK-489 D): nothing while «Nutrition»
            is off; kept on the phone, never on another's profile. */}
          {!ROUTES_ONLY && <OwnBalance />}
          {/* The levels at the gym (TASK-385 E): none from an older API. */}
          {!ROUTES_ONLY && own?.gym_levels && <GymLevels levels={own.gym_levels} own />}
        </ProfilePane>
      </Cascade>
      {/* Built again at every block and unblock: it reads its lists anew. */}
      {!BLACK_YELLOW_ON && (
        <Cascade index={1}>
          <FollowLists key={blocks} />
        </Cascade>
      )}
      {/* What it keeps: one card, a row each. */}
      <ProfilePane of="week" shown={entry}>
        <Cascade index={2}>
          <KeptCard>
            <KeptRow
              icon={
                <SportIcon
                  source={LINE_ICONS.heart}
                  size={ROW_ICON}
                  tint={color.background}
                  testID="profile-favorites-icon"
                />
              }
              colour={color.hue.red}
              section="favorites"
              name={t("Favorites")}
              count={favorites}
              onPress={() => onOpen("favorites")}
            />
            {/* In the look the list is an entry of the page, not a row. */}
            {!BLACK_YELLOW_ON && (
              <KeptRow
                icon={<OwnSportIcon />}
                colour={color.section.profile}
                section="activities"
                name={t("My activities")}
                count={activities}
                onPress={() => onOpen("activities")}
              />
            )}
          </KeptCard>
        </Cascade>
      </ProfilePane>
      {/* «My activities» there on the page: built when its entry is first
          opened, and kept, so it asks the API once. */}
      <ProfilePane of="activities" shown={entry} added>
        <ActivitiesList />
      </ProfilePane>
      {/* The rest in one step: a block with nothing to show leaves no gap. */}
      <Cascade index={3} style={styles.rest}>
        {/* The badges of the drawings, with how each is earned (TASK-457). */}
        <ProfilePane of="badges" shown={entry}>
          <BadgesSection
            badges={own?.badges ?? null}
            playsMatches={ROUTES_ONLY ? null : (own?.plays_matches ?? null)}
            matchSports={ROUTES_ONLY ? null : (own?.match_sports ?? null)}
          />
        </ProfilePane>
        <ProfilePane of="week" shown={entry} style={styles.rest}>
          {/* Its group runs, coming and past (TASK-309 part B): none, nothing. */}
          {apiUrl !== null &&
            account.state.status === "signedIn" &&
            publicId !== null && (
              <ProfileGroupRuns
                apiUrl={apiUrl}
                token={account.state.session.token}
                publicId={publicId}
                onSessionEnded={account.sessionEnded}
              />
            )}
          {/* One's groups, invites and «New group» (TASK-495 part B): only here. */}
          {apiUrl !== null && account.state.status === "signedIn" && (
            <ProfileGroups
              apiUrl={apiUrl}
              token={account.state.session.token}
              onSessionEnded={account.sessionEnded}
            />
          )}
          {/* Its gear, in use then retired (TASK-486 part D): none, nothing. */}
          {apiUrl !== null &&
            account.state.status === "signedIn" &&
            publicId !== null && (
              <ProfileGear
                apiUrl={apiUrl}
                token={account.state.session.token}
                publicId={publicId}
                owner={null}
                onSessionEnded={account.sessionEnded}
              />
            )}
        </ProfilePane>
        {/* What it made. */}
        <ProfilePane of="drawings" shown={entry}>
          <ProfileGallery
            publicId={publicId}
            own
            photos={totals !== null}
            apiUrl={apiUrl}
            token={
              account.state.status === "signedIn" ? account.state.session.token : null
            }
            onSessionEnded={account.sessionEnded}
          />
        </ProfilePane>
      </Cascade>
    </View>
  );
}

/**
 * The card of what it keeps (TASK-523 E): the face of a group of
 * «Settings» (`useSettingsGroup`, the glass edges of TASK-469); its corners
 * hide the first row's line.
 */
function KeptCard({ children }: { children: ReactNode }) {
  const face = useSettingsGroup();
  return (
    <View style={face} testID="profile-kept-card">
      <View style={styles.cardRows}>
        <View style={styles.firstLineHidden}>{children}</View>
      </View>
    </View>
  );
}

function KeptRow({
  icon,
  colour,
  section,
  name,
  count,
  onPress,
}: {
  /** Its line sign (TASK-510), in the page's colour over its square. */
  icon: ReactNode;
  /** Its square's colour. */
  colour: string;
  /** The page it opens: its square is found as «profile-square-…». */
  section: ProfileSection;
  name: string;
  count: number | null;
  onPress: () => void;
}) {
  return (
    <Pressable
      style={({ pressed }) => [
        settingsRowFace(),
        styles.row,
        pressed && styles.pressed,
      ]}
      onPress={onPress}
      accessibilityRole="button"
      // One name for the whole row: the sign is not read on its own.
      accessibilityLabel={count !== null && count > 0 ? `${name}, ${count}` : name}
    >
      <FilledSquare colour={colour} testID={`profile-square-${section}`}>
        {icon}
      </FilledSquare>
      <Text style={styles.rowName} numberOfLines={1}>
        {name}
      </Text>
      {/* Nothing kept yet: the name alone, not a zero (TASK-457). */}
      {count !== 0 && (
        <Text style={[styles.count, count === null && styles.countUnknown]}>
          {count !== null ? String(count) : "–"}
        </Text>
      )}
      <Text style={styles.rowArrow}>›</Text>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  gear: {
    position: "absolute",
    top: 0,
    right: 0,
    zIndex: 1,
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    alignItems: "center",
    justifyContent: "center",
  },
  gearIcon: {
    width: TAB_ICON_SIZE,
    height: TAB_ICON_SIZE,
    tintColor: color.text,
  },
  home: {
    gap: space.lg,
  },
  top: {
    gap: space.md,
  },
  photoMenu: {
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  photoNote: {
    color: color.textMuted,
    fontSize: fontSize.small,
    textAlign: "center",
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  // On the violet card, a stronger violet (the hero's halo, where the
  // text keeps 4.5:1); not yellow: the yellow belongs to the route.
  edit: {
    minHeight: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: tintOver(color.section.profile, color.surface, HERO_HALO_SHARE),
    borderWidth: 1,
    borderColor: tintOver(color.section.profile, color.surface, EDIT_EDGE_SHARE),
  },
  square: {
    width: ICON_SQUARE,
    height: ICON_SQUARE,
    alignItems: "center",
    justifyContent: "center",
    borderRadius: radius.md,
  },
  editText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  rest: {
    gap: space.lg,
  },
  cardRows: {
    borderRadius: radius.group,
    overflow: "hidden",
  },
  // The first row's line goes under the card's top edge.
  firstLineHidden: {
    marginTop: -StyleSheet.hairlineWidth,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE + space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
  },
  rowName: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  count: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  countUnknown: {
    color: color.textFaint,
  },
  pressed: {
    opacity: 0.6,
  },
  rowArrow: {
    color: color.textMuted,
    fontSize: fontSize.title,
  },
});
