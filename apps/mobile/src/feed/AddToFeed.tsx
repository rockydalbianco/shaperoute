import { useState } from "react";
import {
  Image,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  useWindowDimensions,
  View,
} from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";

import type { Activity } from "../api/activities";
import { GymByHand } from "../gym/GymByHand";
import { sleepPostsOn, sleepReader } from "../health/sleepModules";
import { type HealthRoutes, healthRoutes } from "../health/workoutRoutes";
import type { SleepReader } from "../health/sleepSamples";
import { AddPastActivity } from "../imports/AddPastActivity";
import { PhotoPostForm } from "../imports/PhotoPostForm";
import { filePickerAvailable, type PickFile } from "../imports/pickActivityFile";
import type { PickPhoto } from "../social/PublicParts";
import { t } from "../i18n";
import { USER_RECIPES_ON } from "../nutrition/userRecipes/userRecipesOn";
import {
  color,
  fontSize,
  fontWeight,
  MIN_TAP_SIZE,
  radius,
  space,
} from "../theme/tokens";
import { BackButton } from "../ui/BackButton";
import { CloseButton } from "../ui/CloseButton";
import { SheetModal } from "../ui/SheetModal";
import { useGlassSheet } from "../ui/SheetGlass";
import { Tap } from "../ui/Tap";
import {
  ADD_TO_FEED_ICONS,
  type AddToFeedEntryId,
  addToFeedEntries,
} from "./addToFeedEntries";
import { PastActivityPost } from "./PastActivityPost";
import { PlanPostFlow } from "./PlanPostFlow";
import { RecipePostFlow } from "./RecipePostFlow";
import { RoutinePostFlow } from "./RoutinePostFlow";
import { SleepPostPage } from "./SleepPostPage";

type Props = {
  /** «Record now»: the sheet closes and the recording starts (App.tsx);
   * without it the entry is not there. */
  onRecord?: () => void;
  /** A night of sleep went in the Feed, or was taken off it, from «Sleep»:
   * the Feed reads again. */
  onSleepPost?: () => void;
  /** An activity was opened in «Already recorded», and may be a post now:
   * the Feed reads again once the sheet closes. */
  onActivityPosted?: () => void;
  /** The phone's reader of the sleep: none in every build until part C. */
  reader?: SleepReader | null;
  /** The fakes of the tests: whether the app was built with the file
   * picker, the pickers, and the network. */
  available?: boolean;
  pickFile?: PickFile;
  pick?: PickPhoto;
  fetchFn?: typeof fetch;
  /** Apple Health's workouts and routes (TASK-598 part A); null: no «From
   * Apple Health». The tests give a fake. */
  routes?: HealthRoutes | null;
};

/**
 * The «+» at the right of the Feed's bar (TASK-476): a sheet «Add to Feed»
 * that opens on the list of its ready entries (TASK-481, ADR-0390,
 * addToFeedEntries.ts). «Record now» closes it and starts a recording.
 * «Photos only» (TASK-312 part C) is the form of a post of photos without a
 * run. «From a file» is the flow of «Add past activity» of «My activities»
 * (docs/IMPORTAZIONI.md §2): «Files» opens at once for the GPX, TCX or FIT
 * of another app, read on the phone, then the form of the end of a run,
 * marked «Imported». «Gym workout» (TASK-484 part B, ADR-0395) is a
 * workout at the gym written by hand afterwards, kept as a recorded one is
 * and marked «Imported». «Workout plan» (TASK-485 part B, ADR-0394) is
 * «Choose a plan» among one's gym plans, a line and «Post». A chosen entry
 * opens in the same sheet, with «‹» back
 * to the list; the sheet closes once the run or the post is kept, or the
 * form discarded. In an app built without the file picker there is no
 * «From a file». «From Apple Health» (TASK-598 part A, ADR-0464) opens the
 * list of the workouts other apps saved there, and one with a route goes
 * to the same form as a file: there only with a reader of them
 * (`healthRoutes()`). «Sleep» (TASK-467 part E) is last night with «Publish»,
 * a post of its own: there only while the sleep is on (`sleepPostsOn`) and
 * the phone has a reader of it, so in no build until part C. «Already
 * recorded» (TASK-481 part F) lists the activities of «My activities» not
 * in the Feed yet, and opens the form of «Edit post» of the one chosen:
 * «‹» goes back to that list first. «Recipe» (TASK-564 part C2, ADR-0442)
 * is «Choose a recipe» among the ones written on the phone, or the guide
 * to write one, then its publishing: there only while the users' recipes
 * are on (`USER_RECIPES_ON`); once one is on MuW the Feed reads again.
 */
export function AddToFeed({
  onRecord,
  onSleepPost,
  onActivityPosted,
  reader = sleepReader(),
  available = filePickerAvailable(),
  pickFile,
  pick,
  fetchFn,
  routes = healthRoutes(),
}: Props) {
  const [open, setOpen] = useState(false);
  const [chosen, setChosen] = useState<AddToFeedEntryId | null>(null);
  // The activity open in «Already recorded»; and whether one was, since
  // the sheet opened.
  const [past, setPast] = useState<Activity | null>(null);
  const [pastOpened, setPastOpened] = useState(false);
  const insets = useSafeAreaInsets();
  // The sheet in the glass look (TASK-469 A7a).
  const [glassSheet, glassBack] = useGlassSheet();
  const { width } = useWindowDimensions();
  const entries = addToFeedEntries({
    record: onRecord !== undefined,
    filePicker: available,
    health: routes !== null,
    sleep: sleepPostsOn() && reader !== null,
    recipe: USER_RECIPES_ON,
  });
  const entry = entries.find(({ id }) => id === chosen) ?? null;
  const close = () => {
    setOpen(false);
    setChosen(null);
    setPast(null);
    setPastOpened(false);
    if (pastOpened) {
      onActivityPosted?.();
    }
  };
  const back = () => {
    if (chosen === "done" && past !== null) {
      setPast(null);
      return;
    }
    setChosen(null);
  };
  const choose = (id: AddToFeedEntryId) => {
    if (id === "record") {
      close();
      onRecord?.();
      return;
    }
    setChosen(id);
  };
  return (
    <>
      <Pressable
        style={({ pressed }) => [styles.plus, pressed && styles.pressed]}
        onPress={() => setOpen(true)}
        accessibilityRole="button"
        accessibilityLabel={t("Add to Feed")}
        hitSlop={space.xs}
        testID="feed-add"
      >
        <Text style={styles.plusText}>+</Text>
      </Pressable>
      <SheetModal visible={open} onRequestClose={close} dim testID="feed-add-sheet">
        <Pressable
          style={[styles.backdrop, { minHeight: insets.top + space.xl }]}
          onPress={close}
          accessible={false}
          importantForAccessibility="no"
          testID="feed-add-backdrop"
        />
        <View style={[styles.sheet, glassSheet]}>
          {glassBack}
          <View style={[styles.head, entry !== null && styles.headWithBack]}>
            {entry !== null && <BackButton onPress={back} testID="feed-add-back" />}
            <Text style={styles.title} accessibilityRole="header" numberOfLines={1}>
              {entry?.title ?? t("Add to Feed")}
            </Text>
            <CloseButton onPress={close} testID="feed-add-close" />
          </View>
          <ScrollView
            contentContainerStyle={[
              styles.content,
              { paddingBottom: insets.bottom + space.lg },
            ]}
            keyboardShouldPersistTaps="handled"
            automaticallyAdjustKeyboardInsets
          >
            {entry === null && (
              <View style={styles.list}>
                {entries.map(({ id, title, detail }) => (
                  <Tap
                    key={id}
                    style={styles.entry}
                    onPress={() => choose(id)}
                    accessibilityRole="button"
                    testID={`feed-add-${id}`}
                  >
                    {/* Its sign (TASK-509): the words beside it say it. */}
                    <Image
                      source={ADD_TO_FEED_ICONS[id]}
                      style={styles.entryIcon}
                      accessible={false}
                      testID={`feed-add-icon-${id}`}
                    />
                    <View style={styles.entryWords}>
                      <Text style={styles.entryTitle}>{title}</Text>
                      <Text style={styles.entryDetail}>{detail}</Text>
                    </View>
                  </Tap>
                ))}
              </View>
            )}
            {entry?.id === "done" && (
              <PastActivityPost
                chosen={past}
                onChoose={(activity) => {
                  setPast(activity);
                  setPastOpened(true);
                }}
                onDone={close}
                pick={pick}
                fetchFn={fetchFn}
              />
            )}
            {entry?.id === "photos" && (
              <View style={styles.card}>
                <PhotoPostForm
                  onPosted={close}
                  onCancel={back}
                  pick={pick}
                  fetchFn={fetchFn}
                />
              </View>
            )}
            {entry?.id === "gym" && (
              <View style={styles.card}>
                <GymByHand onDone={close} pick={pick} fetchFn={fetchFn} />
              </View>
            )}
            {entry?.id === "plan" && (
              <View style={styles.card}>
                <PlanPostFlow
                  onDone={close}
                  fetchFn={fetchFn}
                  width={width - 2 * (space.lg + space.md)}
                />
              </View>
            )}
            {entry?.id === "routine" && (
              <View style={styles.card}>
                <RoutinePostFlow
                  onDone={close}
                  fetchFn={fetchFn}
                  width={width - 2 * (space.lg + space.md)}
                />
              </View>
            )}
            {USER_RECIPES_ON && entry?.id === "recipe" && (
              <View style={styles.card}>
                <RecipePostFlow
                  onDone={(published) => {
                    close();
                    if (published) {
                      onActivityPosted?.();
                    }
                  }}
                />
              </View>
            )}
            {entry?.id === "health" && (
              <AddPastActivity
                opened
                healthAtOnce
                onDone={close}
                available={available}
                pickFile={pickFile}
                routes={routes}
                pick={pick}
                fetchFn={fetchFn}
              />
            )}
            {entry?.id === "file" && (
              <AddPastActivity
                opened
                fileAtOnce
                onDone={close}
                available={available}
                pickFile={pickFile}
                pick={pick}
                fetchFn={fetchFn}
              />
            )}
            {entry?.id === "sleep" && (
              <View style={styles.card}>
                <SleepPostPage
                  reader={reader}
                  onChanged={onSleepPost}
                  onDone={close}
                  fetchFn={fetchFn}
                />
              </View>
            )}
          </ScrollView>
        </View>
      </SheetModal>
    </>
  );
}

/** The side of an entry's sign, as the icons under a post. */
const ENTRY_ICON_SIZE = 22;

const styles = StyleSheet.create({
  plus: {
    width: MIN_TAP_SIZE,
    height: MIN_TAP_SIZE,
    borderRadius: radius.pill,
    alignItems: "center",
    justifyContent: "center",
    // Filled with the Feed's sand, its sign in the page's colour (TASK-523
    // F2, the user's choice 20): `feed/FeedColours.test.ts` keeps 3:1.
    backgroundColor: color.section.feed,
  },
  pressed: {
    opacity: 0.6,
  },
  plusText: {
    color: color.background,
    fontSize: fontSize.title,
    fontWeight: fontWeight.bold,
  },
  backdrop: {
    flexGrow: 1,
  },
  // Up to the top less the status bar: the form of a run is long. The
  // app's sheet: its radius, one physical pixel at the top (TASK-339 D).
  sheet: {
    flexShrink: 1,
    borderTopLeftRadius: radius.sheet,
    borderTopRightRadius: radius.sheet,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderColor: color.hairline,
    backgroundColor: color.surface,
  },
  head: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingLeft: space.lg,
    paddingRight: space.sm,
    paddingTop: space.sm,
  },
  title: {
    flex: 1,
    color: color.text,
    fontSize: fontSize.title,
    fontWeight: fontWeight.semibold,
  },
  headWithBack: {
    paddingLeft: space.sm,
  },
  content: {
    paddingHorizontal: space.lg,
    paddingTop: space.sm,
  },
  list: {
    gap: space.sm,
  },
  // As the choices of «Add past activity», which the list took over.
  entry: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
  // As the icons under a post (TASK-444): white, coloured by the token.
  entryIcon: {
    width: ENTRY_ICON_SIZE,
    height: ENTRY_ICON_SIZE,
    tintColor: color.text,
  },
  entryWords: {
    flex: 1,
    gap: 2,
  },
  entryTitle: {
    color: color.text,
    fontSize: fontSize.body,
    fontWeight: fontWeight.semibold,
  },
  entryDetail: {
    color: color.textMuted,
    fontSize: fontSize.small,
  },
  card: {
    gap: space.sm,
    padding: space.md,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surface,
  },
});
