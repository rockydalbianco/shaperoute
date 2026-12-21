import type {
  FeedPost as ApiPost,
  GroupDetail,
  GroupMember,
  GroupOutings as Outings,
  Person,
} from "@shaperoute/shared-types";
import { type ReactNode, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Animated,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import { sessionEnded } from "../account/messages";
import type { AccountOutcome } from "../api/accounts";
import { personPhotoSource } from "../api/people";
import { FeedPost } from "../feed/FeedPost";
import { shownPost } from "../feed/feedPosts";
import { useAttendedCounts } from "../groupRuns/attended/useAttendedCounts";
import { fetchGroupOutings } from "../groupRuns/groupRunsApi";
import { GroupShapePage } from "../groupShapes/GroupShapePage";
import { GroupShapesSection } from "../groupShapes/GroupShapesSection";
import { GROUP_SHAPES_ON } from "../groupShapes/groupShapesOn";
import { t, tPlural } from "../i18n";
import { useDrawingsDoor } from "../social/drawingsDoor";
import { useFollowsDoor } from "../social/followsDoor";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { useBackCloses } from "../ui/backLayers";
import { useEdgeBack } from "../ui/EdgeBack";
import { Tap } from "../ui/Tap";
import { GroupPicture } from "./GroupCard";
import { GroupActivity } from "./GroupActivity";
import { GroupChat } from "./GroupChat";
import {
  closeGroupChat,
  closeGroupForm,
  closeGroupPage,
  openGroupChat,
  openGroupPage,
  useAskedGroup,
  useAskedGroupForm,
} from "./groupDoor";
import { GroupForm } from "./GroupForm";
import { GroupInvite } from "./GroupInvite";
import { GroupMembers } from "./GroupMembers";
import { GroupMenu, type GroupMenuItem } from "./GroupMenu";
import { GroupOutingsGrid, NewOutingButton } from "./GroupOutings";
import { GroupReport } from "./GroupReport";
import { GroupRequests } from "./GroupRequests";
import {
  deleteGroup,
  fetchGroup,
  fetchGroupActivity,
  fetchGroupMembers,
  fetchGroupRequests,
  joinGroup,
  leaveGroup,
  setGroupMuted,
} from "./groupsApi";
import { LineButton, PersonLine } from "./GroupSubPage";
import { GroupSports } from "./GroupSports";
import { ACCESS_TEXTS, groupProblem, roleLabel } from "./groupText";

/** The members the page shows before «All members»: all it asks for. */
export const MEMBERS_SHOWN = 5;
/** The posts of «Recent activity» before «See all activity» (TASK-537). */
export const POSTS_SHOWN = 3;
/** The side of the group's picture at the top of its page. */
const PICTURE = 3 * MIN_TAP_SIZE;

type Loaded =
  | { kind: "loading" }
  | { kind: "failed"; problem: string }
  | { kind: "ready"; group: GroupDetail };

/** What the members see more of: the first members, the activity, the
 * requests waiting. Null while asked, or for who may not see it. */
type Inside = {
  members: GroupMember[] | null;
  total: number;
  posts: ApiPost[] | null;
  /** More posts than shown: «See all activity». */
  morePosts: boolean;
  requests: number | null;
};

type Over = "members" | "requests" | "invite" | "edit" | "activity" | null;

type Props = {
  groupId: string;
  /** A group shape open over the page from the start (TASK-602 part B):
   * back from the map after «Start». */
  shapeId?: string;
  onBack: () => void;
  /** For the tests: the fake fetch. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

function isMember(group: GroupDetail): boolean {
  return group.me === "admin" || group.me === "coadmin" || group.me === "member";
}

/**
 * The page of a group (TASK-495 part B, docs/GRUPPI.md §5), over the app as
 * the page of a group run: its picture, name, sports, city and members, and
 * the button of who looks («Join», «Requested», «Accept invite»; for a
 * member «Chat» (TASK-495 part E), «Mute» and «Leave group»; for the
 * admin «Edit»; for admin and
 * co-admins «Requests» and «Invite»). Then «Next outings», «Members»,
 * «Recent activity» and «Past outings»; the members and the activity only
 * for the members, and of a group one asks to join only the top for the
 * others. Anybody but the admin may report it. The outings are those of
 * part C2: their cards, and «New outing» for the members.
 */
export function GroupPage({ groupId, shapeId, onBack, fetchFn, apiKey }: Props) {
  const insets = useSafeAreaInsets();
  const { width } = useWindowDimensions();
  const { apiUrl, account, openProfile: showProfile } = useFollowsDoor();
  const drawings = useDrawingsDoor();
  const { state } = account;
  const token = state.status === "signedIn" ? state.session.token : null;
  const [loaded, setLoaded] = useState<Loaded>({ kind: "loading" });
  const [inside, setInside] = useState<Inside | null>(null);
  // «Next outings» and «Past outings» (TASK-495 part C2); null while asked.
  const [outingsOf, setOutingsOf] = useState<Outings | null>(null);
  // «5 were there» on «Past outings» (TASK-612 part B): none while off.
  const attendedCounts = useAttendedCounts({
    apiUrl,
    token,
    groupId,
    asked: outingsOf === null ? 0 : 1,
    fetchFn,
    apiKey,
  });
  const [asked, setAsked] = useState(0);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState<string | null>(null);
  const [over, setOver] = useState<Over>(null);
  // The group shape open over the page (TASK-602 part B), and a count that
  // makes «Group shape» read the shapes again when one changed there.
  const [shapeOpen, setShapeOpen] = useState<string | null>(
    GROUP_SHAPES_ON ? (shapeId ?? null) : null,
  );
  const [shapesAsked, setShapesAsked] = useState(0);
  // «Report», chosen in the «⋯».
  const [reporting, setReporting] = useState(false);
  const bare = over === null && shapeOpen === null;
  useBackCloses(bare, onBack);
  const edge = useEdgeBack(onBack, bare);
  const options = { fetchFn, key: apiKey };
  const reload = () => setAsked((n) => n + 1);

  // A name opens the member's profile in place of the page: the page lies
  // over the profiles, so it goes first.
  const openProfile = (person: Person) => {
    onBack();
    showProfile(person);
  };

  useEffect(() => {
    if (apiUrl === null || token === null) {
      return;
    }
    let live = true;
    const options = { fetchFn, key: apiKey };
    void fetchGroup(apiUrl, token, groupId, options).then(async (outcome) => {
      if (!live) {
        return;
      }
      if (outcome.kind !== "ok") {
        if (sessionEnded(outcome)) {
          account.sessionEnded(token);
        }
        setLoaded({
          kind: "failed",
          problem: groupProblem(outcome, true) ?? t("Something went wrong."),
        });
        return;
      }
      const group = outcome.value;
      setLoaded({ kind: "ready", group });
      if (isMember(group) || group.access === "public") {
        void fetchGroupOutings(apiUrl, token, groupId, options).then((outings) => {
          if (live) {
            // An API without the outings yet says 404: none to show.
            setOutingsOf(
              outings.kind === "ok" ? outings.value : { upcoming: [], past: [] },
            );
          }
        });
      }
      if (!isMember(group)) {
        setInside(null);
        return;
      }
      const leads = group.me === "admin" || group.me === "coadmin";
      // Only what the page shows (TASK-537, O13): the first members, the
      // first posts, how many requests.
      const [members, posts, requests] = await Promise.all([
        fetchGroupMembers(apiUrl, token, groupId, null, options, MEMBERS_SHOWN),
        fetchGroupActivity(apiUrl, token, groupId, options, { limit: POSTS_SHOWN }),
        leads && group.access === "request"
          ? fetchGroupRequests(apiUrl, token, groupId, null, options, 1)
          : Promise.resolve(null),
      ]);
      if (!live) {
        return;
      }
      setInside({
        members: members.kind === "ok" ? members.value.members : null,
        total: members.kind === "ok" ? members.value.total : group.members,
        // An API without the activity yet says 404: none to show.
        posts: posts.kind === "ok" ? posts.value.posts.slice(0, POSTS_SHOWN) : [],
        morePosts:
          posts.kind === "ok" &&
          (posts.value.next !== null || posts.value.posts.length > POSTS_SHOWN),
        requests:
          requests !== null && requests.kind === "ok" ? requests.value.total : null,
      });
    });
    return () => {
      live = false;
    };
  }, [account, apiKey, apiUrl, asked, fetchFn, groupId, token]);

  /** One of the buttons of who looks: the page reads the group again. */
  async function act(
    run: () => Promise<AccountOutcome<unknown>>,
    then: () => void = reload,
  ) {
    if (token === null) {
      return;
    }
    setBusy(true);
    setProblem(null);
    const outcome = await run();
    setBusy(false);
    if (outcome.kind === "ok") {
      then();
      return;
    }
    if (sessionEnded(outcome)) {
      account.sessionEnded(token);
    }
    setProblem(groupProblem(outcome));
  }

  function join() {
    if (apiUrl !== null && token !== null) {
      void act(() => joinGroup(apiUrl, token, groupId, options));
    }
  }

  /** Leaves, withdraws the request or declines the invite. A group by
   * invite only is not to be seen after: the page goes. */
  function out(group: GroupDetail) {
    if (apiUrl !== null && token !== null) {
      void act(
        () => leaveGroup(apiUrl, token, groupId, options),
        group.access === "invite" ? onBack : reload,
      );
    }
  }

  /** «Leave group» (the user's choice U6): the admin of others names a new
   * admin first, as the API wants; the admin alone is told the group goes. */
  function leave(group: GroupDetail) {
    if (group.me === "admin" && group.members > 1) {
      Alert.alert(
        t("Leave group"),
        t("Before you leave, make another member the admin."),
        [
          { text: t("Not now"), style: "cancel" },
          { text: t("Choose admin"), onPress: () => setOver("members") },
        ],
      );
      return;
    }
    if (group.me === "admin") {
      Alert.alert(
        t("Leave group"),
        t("You're the only member: leaving deletes {name}. This can't be undone.", {
          name: group.name,
        }),
        [
          { text: t("Not now"), style: "cancel" },
          {
            text: t("Leave and delete"),
            style: "destructive",
            onPress: () => {
              if (apiUrl !== null && token !== null) {
                void act(() => leaveGroup(apiUrl, token, groupId, options), onBack);
              }
            },
          },
        ],
      );
      return;
    }
    Alert.alert(t("Leave group"), t("Leave {name}?", { name: group.name }), [
      { text: t("Not now"), style: "cancel" },
      { text: t("Leave group"), style: "destructive", onPress: () => out(group) },
    ]);
  }

  /** «Delete group», the admin only, with whoever is in it (part A3). */
  function remove(group: GroupDetail) {
    Alert.alert(
      t("Delete group"),
      t(
        "Delete {name}? Its members, requests and invites go with it. This can't be undone.",
        {
          name: group.name,
        },
      ),
      [
        { text: t("Not now"), style: "cancel" },
        {
          text: t("Delete group"),
          style: "destructive",
          onPress: () => {
            if (apiUrl !== null && token !== null) {
              void act(() => deleteGroup(apiUrl, token, groupId, options), onBack);
            }
          },
        },
      ],
    );
  }

  /** «Mute» changes only that: the page keeps what it read (O13). */
  function mute(next: boolean) {
    if (apiUrl !== null && token !== null) {
      void act(
        () => setGroupMuted(apiUrl, token, groupId, next, options),
        () =>
          setLoaded((was) =>
            was.kind === "ready"
              ? { ...was, group: { ...was.group, muted: next } }
              : was,
          ),
      );
    }
  }

  /** A new outing published: only the outings are read again (O13). */
  function outingsChanged() {
    if (apiUrl === null || token === null) {
      return;
    }
    void fetchGroupOutings(apiUrl, token, groupId, options).then((outings) => {
      if (outings.kind === "ok") {
        setOutingsOf(outings.value);
      }
    });
  }

  function openPost(post: ApiPost) {
    onBack();
    drawings.open({ id: post.id });
  }

  const paddingTop = insets.top + space.lg;
  const paddingBottom = insets.bottom + space.xl;
  const group = loaded.kind === "ready" ? loaded.group : null;
  const member = group !== null && isMember(group);
  const leads = group !== null && (group.me === "admin" || group.me === "coadmin");
  // Of a group one asks to join, who is not in sees only the top.
  const outings = group !== null && (member || group.access === "public");
  const cardWidth = width - 2 * space.lg;
  // The «⋯» (U6): all but «Chat» and «Invite».
  const menu: GroupMenuItem[] = [];
  if (group !== null && member) {
    menu.push({
      label: group.muted ? t("Unmute") : t("Mute"),
      hint: t("Mute stops the news of new outings and of the chat."),
      onPress: () => mute(!group.muted),
      disabled: busy,
      testID: "group-mute",
    });
  }
  if (group !== null && group.me === "admin") {
    menu.push({
      label: t("Edit"),
      onPress: () => setOver("edit"),
      testID: "group-edit",
    });
  }
  if (group !== null && leads && group.access === "request") {
    menu.push({
      label:
        inside?.requests != null && inside.requests > 0
          ? t("Requests ({count})", { count: inside.requests })
          : t("Requests"),
      count: inside?.requests ?? null,
      onPress: () => setOver("requests"),
      testID: "group-open-requests",
    });
  }
  if (group !== null && group.me !== "admin" && apiUrl !== null && token !== null) {
    menu.push({
      label: t("Report"),
      onPress: () => setReporting(true),
      afterClose: true,
      testID: "group-report",
    });
  }

  return (
    <Animated.View
      style={[StyleSheet.absoluteFill, styles.screen, edge.style]}
      {...edge.handlers}
      testID="group-page"
    >
      {edge.shade}
      <ScrollView
        contentContainerStyle={[styles.content, { paddingTop, paddingBottom }]}
      >
        <View style={styles.titleRow}>
          <BackButton onPress={onBack} />
          <Text style={styles.eyebrow} accessibilityRole="header">
            {t("Groups")}
          </Text>
          <View style={styles.fill} />
          <GroupMenu items={menu} />
          {group !== null &&
            group.me !== "admin" &&
            apiUrl !== null &&
            token !== null && (
              <GroupReport
                apiUrl={apiUrl}
                token={token}
                groupId={group.id}
                onSessionEnded={account.sessionEnded}
                fetchFn={fetchFn}
                apiKey={apiKey}
                opened={reporting}
                onClosed={() => setReporting(false)}
              />
            )}
        </View>
        {loaded.kind === "loading" && (
          <ActivityIndicator color={color.textMuted} testID="group-loading" />
        )}
        {loaded.kind === "failed" && (
          <View style={styles.block}>
            <Text style={styles.problem} accessibilityRole="alert">
              {loaded.problem}
            </Text>
            <Tap
              style={styles.button}
              onPress={() => {
                setLoaded({ kind: "loading" });
                reload();
              }}
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>{t("Try again")}</Text>
            </Tap>
          </View>
        )}
        {group !== null && (
          <>
            <View style={styles.top}>
              <GroupPicture group={group} size={PICTURE} big />
              <Text style={styles.title}>{group.name}</Text>
              <GroupSports
                sports={group.sports}
                textStyle={styles.facts}
                tint={color.textMuted}
                size={fontSize.body}
                centred
              />
              <Text style={styles.facts}>
                {group.city} ·{" "}
                {tPlural(group.members, "{count} member", "{count} members")} ·{" "}
                {t(ACCESS_TEXTS[group.access])}
              </Text>
            </View>
            {group.description !== null && (
              <Text style={styles.notes}>{group.description}</Text>
            )}
            {problem !== null && (
              <Text style={styles.problem} accessibilityRole="alert">
                {problem}
              </Text>
            )}
            <View style={styles.buttons}>
              {group.me === "none" && (
                <Button
                  label={t("Join")}
                  onPress={join}
                  disabled={busy}
                  primary
                  testID="group-join"
                />
              )}
              {group.me === "requested" && (
                <Button
                  label={t("Requested")}
                  hint={t("Withdraw the request")}
                  onPress={() => out(group)}
                  disabled={busy}
                  testID="group-requested"
                />
              )}
              {group.me === "invited" && (
                <>
                  <Button
                    label={t("Accept invite")}
                    onPress={join}
                    disabled={busy}
                    primary
                    testID="group-accept"
                  />
                  <Button
                    label={t("Decline")}
                    onPress={() => out(group)}
                    disabled={busy}
                    testID="group-decline"
                  />
                </>
              )}
              {member && (
                <Button
                  label={t("Chat")}
                  onPress={() => openGroupChat(group.id)}
                  primary
                  testID="group-open-chat"
                />
              )}
              {leads && (
                <Button
                  label={t("Invite")}
                  onPress={() => setOver("invite")}
                  testID="group-open-invite"
                />
              )}
            </View>
            {outings && (
              <Section title={t("Next outings")}>
                {member && (
                  <NewOutingButton
                    group={group}
                    onPublished={outingsChanged}
                    fetchFn={fetchFn}
                    apiKey={apiKey}
                  />
                )}
                {outingsOf === null ? (
                  <ActivityIndicator color={color.textMuted} />
                ) : (
                  <GroupOutingsGrid runs={outingsOf.upcoming} width={cardWidth} />
                )}
              </Section>
            )}
            {member && GROUP_SHAPES_ON && (
              <Section title={t("Group shape")}>
                <GroupShapesSection
                  groupId={groupId}
                  members={group.members}
                  onOpen={setShapeOpen}
                  asked={shapesAsked}
                  fetchFn={fetchFn}
                  apiKey={apiKey}
                />
              </Section>
            )}
            {member && (
              <Section title={t("Members")}>
                {inside === null && <ActivityIndicator color={color.textMuted} />}
                {inside?.members?.slice(0, MEMBERS_SHOWN).map((one) => (
                  <PersonLine
                    key={one.public_id}
                    person={one}
                    note={roleLabel(one.role)}
                    source={personPhotoSource(apiUrl, token, one, apiKey)}
                    onOpen={openProfile}
                  />
                ))}
                {inside !== null && (
                  <LineButton
                    label={t("All members ({count})", { count: inside.total })}
                    onPress={() => setOver("members")}
                    testID="group-all-members"
                  />
                )}
              </Section>
            )}
            {member && (
              <Section title={t("Recent activity")}>
                {inside === null && <ActivityIndicator color={color.textMuted} />}
                {inside?.posts?.length === 0 && (
                  <Text style={styles.empty}>
                    {t("No activity in the last 14 days.")}
                  </Text>
                )}
                {inside?.posts?.map((post) => (
                  <FeedPost
                    key={post.id}
                    post={shownPost(post)}
                    width={cardWidth}
                    onOpen={() => openPost(post)}
                  />
                ))}
                {inside?.morePosts === true && (
                  <LineButton
                    label={t("See all activity")}
                    onPress={() => setOver("activity")}
                    testID="group-all-activity"
                  />
                )}
              </Section>
            )}
            {outings && outingsOf !== null && (
              <Section title={t("Past outings")}>
                <GroupOutingsGrid
                  runs={outingsOf.past}
                  width={cardWidth}
                  attended={attendedCounts}
                />
              </Section>
            )}
            {member && (
              // At the bottom, away from «Chat» (U6).
              <View style={[styles.buttons, styles.end]}>
                <Button
                  label={t("Leave group")}
                  onPress={() => leave(group)}
                  disabled={busy}
                  danger
                  testID="group-leave"
                />
                {group.me === "admin" && (
                  <Button
                    label={t("Delete group")}
                    onPress={() => remove(group)}
                    disabled={busy}
                    danger
                    testID="group-delete"
                  />
                )}
              </View>
            )}
          </>
        )}
      </ScrollView>
      {group !== null && over === "members" && (
        <GroupMembers
          group={group}
          onBack={() => setOver(null)}
          onChanged={reload}
          onOpenProfile={openProfile}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {group !== null && over === "activity" && (
        <GroupActivity
          group={group}
          onBack={() => setOver(null)}
          onOpenPost={openPost}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {group !== null && over === "requests" && (
        <GroupRequests
          group={group}
          onBack={() => setOver(null)}
          onChanged={reload}
          onOpenProfile={openProfile}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {group !== null && over === "invite" && (
        <GroupInvite
          group={group}
          onBack={() => setOver(null)}
          onOpenProfile={openProfile}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {group !== null && shapeOpen !== null && (
        <GroupShapePage
          groupId={groupId}
          shapeId={shapeOpen}
          onBack={() => setShapeOpen(null)}
          onChanged={() => setShapesAsked((n) => n + 1)}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
      {group !== null && over === "edit" && (
        <GroupForm
          mode={{ kind: "change", group }}
          onClose={() => setOver(null)}
          onDone={(changed) => {
            setOver(null);
            setLoaded({ kind: "ready", group: changed });
          }}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </Animated.View>
  );
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.label} accessibilityRole="header">
        {title}
      </Text>
      {children}
    </View>
  );
}

function Button({
  label,
  hint,
  onPress,
  disabled = false,
  primary = false,
  danger = false,
  testID,
}: {
  label: string;
  hint?: string;
  onPress: () => void;
  disabled?: boolean;
  primary?: boolean;
  danger?: boolean;
  testID: string;
}) {
  return (
    <Tap
      style={[styles.button, primary && styles.primary, disabled && styles.off]}
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityHint={hint}
      accessibilityState={{ disabled }}
      testID={testID}
    >
      <Text
        style={[
          styles.buttonText,
          primary && styles.primaryText,
          danger && styles.danger,
          disabled && styles.off,
        ]}
        numberOfLines={1}
      >
        {label}
      </Text>
    </Tap>
  );
}

/**
 * The page where the app asks for it (`groupDoor`): `ProfileLayer` puts
 * this over the app. The group's chat over it, or alone (TASK-495 part E).
 */
export function GroupPageHost() {
  const asked = useAskedGroup();
  if (asked === null) {
    return null;
  }
  const { id, chat, shape } = asked;
  return (
    <>
      {chat !== "alone" && (
        <GroupPage
          key={`${id} ${shape ?? ""}`}
          groupId={id}
          shapeId={shape}
          onBack={closeGroupPage}
        />
      )}
      {chat !== undefined && (
        <GroupChat
          key={`chat ${id}`}
          groupId={id}
          onBack={closeGroupChat}
          onOpenGroup={() => openGroupPage(id)}
        />
      )}
    </>
  );
}

/**
 * «New group» where the app asks for it (`groupDoor`): the group created,
 * its page opens.
 */
export function GroupFormHost() {
  const asked = useAskedGroupForm();
  if (asked === null) {
    return null;
  }
  return (
    <GroupForm
      mode={asked}
      onClose={closeGroupForm}
      onDone={(group) => {
        closeGroupForm();
        openGroupPage(group.id);
      }}
    />
  );
}

const styles = StyleSheet.create({
  screen: {
    backgroundColor: color.background,
  },
  content: {
    gap: space.md,
    paddingHorizontal: space.lg,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.sm,
  },
  eyebrow: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  fill: {
    flex: 1,
  },
  block: {
    gap: space.md,
  },
  top: {
    alignItems: "center",
    gap: space.xs,
  },
  title: {
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
    textAlign: "center",
  },
  facts: {
    color: color.textMuted,
    fontSize: fontSize.body,
    textAlign: "center",
  },
  notes: {
    color: color.text,
    fontSize: fontSize.body,
  },
  section: {
    gap: space.sm,
    marginTop: space.sm,
  },
  label: {
    color: color.textMuted,
    fontSize: fontSize.small,
    fontWeight: fontWeight.semibold,
  },
  empty: {
    color: color.textMuted,
    fontSize: fontSize.body,
  },
  problem: {
    color: color.error,
    fontSize: fontSize.body,
  },
  buttons: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  end: {
    marginTop: space.xl,
  },
  button: {
    flexGrow: 1,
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
    borderColor: color.accent,
    backgroundColor: color.accent,
  },
  off: {
    opacity: 0.5,
  },
  buttonText: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  primaryText: {
    color: color.onAccent,
  },
  danger: {
    color: color.error,
  },
});
