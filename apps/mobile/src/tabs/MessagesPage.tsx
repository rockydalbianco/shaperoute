import { useCallback, useEffect, useState } from "react";
import {
  AppState,
  Image,
  Pressable,
  RefreshControl,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { t } from "../i18n";
import { ConversationList } from "../messages/ConversationList";
import { useMessagesDoor } from "../messages/messagesDoor";
import { NewMessage } from "../messages/NewMessage";
import {
  color,
  font,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { useHeaderScroll, useUnderHeader } from "./headerScroll";
import { useTabBarRoom } from "./tabBarRoom";
import { useScrollToTopOnReselect } from "./tabReselect";

/** The pencil of «New message» (Lucide, as the other line signs). */
const PENCIL = require("../../assets/ui/icons/pencil.png");
const PENCIL_SIZE = 18;

type Props = {
  /** The tab on screen. */
  active: boolean;
  /** The fake fetch of the tests. */
  fetchFn?: typeof fetch;
  apiKey?: string | null;
};

/**
 * «Messages» as a tab (TASK-367, ADR-0311): the conversations and, at the
 * top, the message requests (TASK-319). A conversation, or the requests,
 * open over the app as before, and «←» comes back here. Read again each
 * time it comes on screen, as «Messages» was each time it opened: in place,
 * the list on screen stays until the new one comes, so a swipe that lands
 * here never shows «Loading…» over what it slid in. The same when the app
 * comes back from behind another with the list on screen, and when the page
 * is pulled down, as «Feed» (TASK-680).
 *
 * Beside the title, «New message» (TASK-458): whom to write to, chosen from a
 * page of its own. It is filled with the green of «Messages» and has a pencil
 * (TASK-523 F3a, the user's choice 21).
 */
export function MessagesPage({ active, fetchFn, apiKey }: Props) {
  const { apiUrl, account, screen, openConversation, recount } = useMessagesDoor();
  const scroll = useScrollToTopOnReselect<ScrollView>();
  // The header turns to glass once the page scrolls (TASK-469 A5b).
  const headerScroll = useHeaderScroll();
  // Under a floating header the page goes on showing behind it (TASK-469 B3).
  const underHeader = useUnderHeader();
  // The page goes on under the tab bar: its room at the end (TASK-469 B2a).
  const barRoom = useTabBarRoom();
  const shown = active && screen === null;
  const [visit, setVisit] = useState(0);
  const [wasShown, setWasShown] = useState(shown);
  const [writing, setWriting] = useState(false);
  if (shown !== wasShown) {
    setWasShown(shown);
    if (shown) {
      setVisit(visit + 1);
    }
  }
  // The red numbers too: what was read is no news any more.
  useEffect(() => {
    if (shown) {
      recount();
    }
  }, [recount, shown]);
  // Back from behind another app («background»), not from Control Center or a
  // call that rang («inactive» only): the list is read again, in silence. The
  // red number asks by itself on the way back (messagesDoor.ts).
  useEffect(() => {
    if (!shown) {
      return;
    }
    let behind = false;
    const listener = AppState.addEventListener("change", (state) => {
      if (state === "background") {
        behind = true;
      } else if (state === "active" && behind) {
        behind = false;
        setVisit((n) => n + 1);
      }
    });
    return () => listener.remove();
  }, [shown]);
  // Pulled down: the spinner stays until the list and the group chats have
  // answered, or failed.
  const [pulled, setPulled] = useState(false);
  const onRead = useCallback(() => setPulled(false), []);
  function onPull() {
    setPulled(true);
    setVisit((n) => n + 1);
    recount();
  }
  const signedIn = account.state.status === "signedIn" && apiUrl !== null;
  return (
    <ScrollView
      ref={scroll}
      {...headerScroll}
      style={underHeader}
      contentContainerStyle={[styles.content, { paddingBottom: space.xxl + barRoom }]}
      refreshControl={
        signedIn ? (
          <RefreshControl
            refreshing={pulled}
            onRefresh={onPull}
            tintColor={color.textMuted}
          />
        ) : undefined
      }
      testID="messages-page"
    >
      <View style={styles.titleRow}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Messages")}
        </Text>
        <Pressable
          style={({ pressed }) => [styles.write, pressed && styles.pressed]}
          onPress={() => setWriting(true)}
          accessibilityRole="button"
          testID="messages-new"
        >
          <Image
            source={PENCIL}
            style={styles.pencil}
            accessibilityElementsHidden
            importantForAccessibility="no"
            testID="messages-new-pencil"
          />
          <Text style={styles.writeText}>{t("New message")}</Text>
        </Pressable>
      </View>
      <ConversationList
        visit={visit}
        box="inbox"
        onOpen={openConversation}
        onRead={onRead}
        fetchFn={fetchFn}
        apiKey={apiKey}
      />
      {writing && (
        <NewMessage
          onClose={() => setWriting(false)}
          fetchFn={fetchFn}
          apiKey={apiKey}
        />
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  content: {
    padding: space.lg,
    paddingBottom: space.xxl,
    gap: space.xl,
  },
  titleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
  },
  title: {
    ...font.title,
    flex: 1,
    color: color.text,
  },
  // Full green, the colour of «Messages» (one's own bubbles and «Send» have
  // it too); the pencil and the words in the page's colour.
  write: {
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.lg,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: space.sm,
    borderRadius: radius.pill,
    backgroundColor: color.section.messages,
  },
  pencil: {
    width: PENCIL_SIZE,
    height: PENCIL_SIZE,
    tintColor: color.background,
  },
  writeText: {
    color: color.background,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  pressed: {
    opacity: 0.6,
  },
});
