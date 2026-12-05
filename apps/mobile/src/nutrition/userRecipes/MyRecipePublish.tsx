import type { MyRecipePost } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { useMessagesDoor } from "../../messages/messagesDoor";
import { SendToFriend } from "../../messages/SendToFriend";
import { color, font, MIN_TAP_SIZE, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import { NutritionSheet } from "../AddFoodSheet";
import { isDraft, type MyRecipe } from "./myRecipes";
import {
  agreeToRecipeRules,
  changedSince,
  hasOwnFoods,
  isOnMuw,
  publishRecipe,
  type RecipeDoor,
  recipeRules,
  signedInOwner,
  unpublishRecipe,
} from "./publishRecipe";
import { usePublishedRecipes } from "./publishedRecipes";
import { RecipeRulesSheet } from "./RecipeRulesSheet";
import { myRecipe } from "./useMyRecipes";
import { USER_RECIPES_ON } from "./userRecipesOn";

type FlowProps = {
  visible: boolean;
  /** The recipe of the phone to publish, «mine-3». */
  recipeId: string;
  /** The sheet closed: whether the recipe is on MuW now. */
  onDone: (published: boolean) => void;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * Publishing a recipe of the phone, as a sheet (TASK-564 part C1,
 * ADR-0442, the user's choices 1 and 5): the first time an account
 * publishes it shows the rules, once, and «I agree» publishes at once;
 * after that a question says who will see the recipe. Then «Publishing…»,
 * and «Your recipe is on MuW.» or why not. A recipe already on MuW is sent
 * again with no question: it is «Update on MuW». Once it is on MuW, «Send
 * it to a friend» (part D) sends its post in a message, as a post of the
 * Feed is sent.
 *
 * Usable from any page that has the id of a recipe of the phone (the row
 * of «My recipes» here, the «+» of the Feed in part C2). Off with the rest
 * of the users' recipes (userRecipesOn.ts).
 */
export function PublishRecipeFlow({ visible, recipeId, onDone, door }: FlowProps) {
  // Whether the recipe went, for the sheet closed from behind it.
  const went = useRef(false);
  if (!USER_RECIPES_ON) {
    return null;
  }
  const close = () => {
    const published = went.current;
    went.current = false;
    onDone(published);
  };
  return (
    <NutritionSheet visible={visible} onClose={close} testID="publish-recipe">
      {/* Mounted with the sheet: each opening asks again. */}
      {visible && (
        <Flow
          key={recipeId}
          recipeId={recipeId}
          door={door ?? NO_DOOR}
          onWent={() => {
            went.current = true;
          }}
          onClose={close}
        />
      )}
    </NutritionSheet>
  );
}

const NO_DOOR: RecipeDoor = {};

type Stage =
  | { at: "checking" }
  | { at: "log_in" }
  | { at: "rules"; busy: boolean; problem: string | null }
  | { at: "ask" }
  | { at: "busy" }
  /** On MuW: `left`, a photo after the cover did not go. */
  | { at: "done"; post: MyRecipePost; left: boolean }
  | { at: "problem"; words: string };

/** Sends the recipe and says where the sheet goes; null: the recipe is no
 * longer on the phone. */
async function sent(recipeId: string, door: RecipeDoor): Promise<Stage | null> {
  const now = myRecipe(recipeId);
  if (now === null) {
    return null;
  }
  const outcome = await publishRecipe(now, door);
  if (outcome.kind === "published" || outcome.kind === "photo_left") {
    return { at: "done", post: outcome.post, left: outcome.kind === "photo_left" };
  }
  if (outcome.kind === "not_signed_in") {
    return { at: "log_in" };
  }
  if (outcome.kind === "incomplete") {
    return {
      at: "problem",
      words: t("You need at least one photo to publish the recipe."),
    };
  }
  return { at: "problem", words: outcome.problem };
}

/** What the sheet opens on: a recipe already on MuW (`update`) is sent
 * again with no question; another asks the account's rules first. */
async function firstStage(
  recipeId: string,
  update: boolean,
  door: RecipeDoor,
): Promise<Stage | null> {
  if (update) {
    return sent(recipeId, door);
  }
  const rules = await recipeRules(door);
  if (rules.kind === "accepted") {
    return { at: "ask" };
  }
  if (rules.kind === "not_yet") {
    return { at: "rules", busy: false, problem: null };
  }
  if (rules.kind === "not_signed_in") {
    return { at: "log_in" };
  }
  return { at: "problem", words: rules.problem };
}

function Flow({
  recipeId,
  door,
  onWent,
  onClose,
}: {
  recipeId: string;
  door: RecipeDoor;
  onWent: () => void;
  onClose: () => void;
}) {
  const live = useRef(true);
  const recipe = myRecipe(recipeId);
  const published = usePublishedRecipes().find(
    (one) => one.id === recipeId && one.owner === signedInOwner(door),
  );
  // Read once: the recipe goes on MuW while the sheet is open.
  const [update] = useState(() => isOnMuw(published ?? null));
  const [stage, setStage] = useState<Stage>(
    update ? { at: "busy" } : { at: "checking" },
  );
  // «Send it to a friend» (part D): with an account and an API that has
  // the messages, as «Send to a friend» everywhere (usePostSendable).
  const messages = useMessagesDoor();
  const me =
    messages.account.state.status === "signedIn" && messages.unread !== null
      ? messages.account.state.session.user
      : null;
  const [sending, setSending] = useState(false);

  /** Shows where the sheet got to; null: the recipe is gone, it closes. */
  function show(next: Stage | null) {
    if (!live.current) {
      return;
    }
    if (next === null) {
      onClose();
      return;
    }
    if (next.at === "done") {
      onWent();
    }
    setStage(next);
  }

  async function send() {
    setStage({ at: "busy" });
    show(await sent(recipeId, door));
  }

  async function check() {
    setStage(update ? { at: "busy" } : { at: "checking" });
    show(await firstStage(recipeId, update, door));
  }

  async function agree() {
    setStage({ at: "rules", busy: true, problem: null });
    const rules = await agreeToRecipeRules(door);
    if (!live.current) {
      return;
    }
    if (rules.kind === "accepted") {
      await send();
    } else if (rules.kind === "not_signed_in") {
      setStage({ at: "log_in" });
    } else {
      setStage({
        at: "rules",
        busy: false,
        problem:
          rules.kind === "failed"
            ? rules.problem
            : t("The recipe could not be published. Try again."),
      });
    }
  }

  useEffect(() => {
    live.current = true;
    void firstStage(recipeId, update, door).then((next) => show(next));
    return () => {
      live.current = false;
    };
    // Once, when the sheet opens on this recipe.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const ownFoods = recipe !== null && hasOwnFoods(recipe) && (
    <Text style={styles.small} testID="publish-own-foods">
      {t(
        "Foods you added yourself are published as written lines: for others they are not counted in the calories.",
      )}
    </Text>
  );

  if (stage.at === "rules") {
    return (
      <View style={styles.flow}>
        <RecipeRulesSheet
          busy={stage.busy}
          problem={stage.problem}
          onAgree={() => void agree()}
          onCancel={onClose}
        />
        {ownFoods}
      </View>
    );
  }
  if (stage.at === "ask") {
    return (
      <View style={styles.flow} testID="publish-ask">
        <Text style={styles.text}>
          {t("Publish this recipe? Everyone who uses MuW will see it, with your name.")}
        </Text>
        {ownFoods}
        <View style={gymStyles.row}>
          <Tap
            style={gymStyles.button}
            onPress={onClose}
            accessibilityRole="button"
            testID="publish-cancel"
          >
            <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
          </Tap>
          <Tap
            style={[gymStyles.button, gymStyles.primary]}
            onPress={() => void send()}
            accessibilityRole="button"
            testID="publish-yes"
          >
            <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
              {t("Publish")}
            </Text>
          </Tap>
        </View>
      </View>
    );
  }
  if (stage.at === "checking" || stage.at === "busy") {
    return (
      <View style={[styles.flow, styles.centre]} testID="publish-busy">
        <ActivityIndicator color={color.text} />
        <Text style={styles.text} accessibilityLiveRegion="polite">
          {stage.at === "busy" ? t("Publishing…") : t("Loading…")}
        </Text>
      </View>
    );
  }
  if (stage.at === "done") {
    // The view of a recipe that went: its line, «Send it to a friend»
    // (part D: its post goes as a pointer, MessagePostRequest) and the
    // button that closes.
    return (
      <View style={styles.flow} testID="publish-done">
        <Text style={styles.title} accessibilityRole="header">
          {t("Your recipe is on MuW.")}
        </Text>
        {stage.left && (
          <Text style={styles.problem} accessibilityRole="alert" testID="publish-left">
            {t("The recipe is on MuW, but a photo could not be sent. Try again.")}
          </Text>
        )}
        {me !== null && (
          <Tap
            style={[gymStyles.button, styles.wide]}
            onPress={() => setSending(true)}
            accessibilityRole="button"
            testID="publish-send"
          >
            <Text style={gymStyles.buttonText}>{t("Send it to a friend")}</Text>
          </Tap>
        )}
        {sending && me !== null && (
          <SendToFriend
            post={{
              id: stage.post.id,
              author: { public_id: me.public_id ?? "", username: me.username },
              // A recipe is always for everyone (the user's choice 1).
              everyone: true,
            }}
            onClose={() => setSending(false)}
            fetchFn={door.fetchFn}
            apiKey={door.key}
          />
        )}
        <View style={gymStyles.row}>
          {stage.left && (
            <Tap
              style={gymStyles.button}
              onPress={() => void send()}
              accessibilityRole="button"
              testID="publish-again"
            >
              <Text style={gymStyles.buttonText}>{t("Try again")}</Text>
            </Tap>
          )}
          <Tap
            style={[gymStyles.button, gymStyles.primary]}
            onPress={onClose}
            accessibilityRole="button"
            testID="publish-close"
          >
            <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
              {t("Close")}
            </Text>
          </Tap>
        </View>
      </View>
    );
  }
  return (
    <View style={styles.flow} testID="publish-problem">
      <Text style={styles.text} accessibilityRole="alert" testID="publish-words">
        {stage.at === "log_in" ? t("Log in to publish your recipe.") : stage.words}
      </Text>
      <View style={gymStyles.row}>
        <Tap
          style={gymStyles.button}
          onPress={onClose}
          accessibilityRole="button"
          testID="publish-close"
        >
          <Text style={gymStyles.buttonText}>{t("Close")}</Text>
        </Tap>
        {stage.at === "problem" && (
          <Tap
            style={[gymStyles.button, gymStyles.primary]}
            onPress={() => void check()}
            accessibilityRole="button"
            testID="publish-again"
          >
            <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
              {t("Try again")}
            </Text>
          </Tap>
        )}
      </View>
    </View>
  );
}

type RowProps = {
  recipe: MyRecipe;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * What the row of a recipe in «My recipes» says of MuW (TASK-564 part C1):
 * «Publish» for a whole recipe that is not there; for one that is, «On
 * MuW», «Update on MuW» when it was changed on the phone afterwards (it
 * never updates by itself: the user's choice of 2026-12-05), and «Remove
 * from MuW», which asks first and leaves the recipe on the phone. A draft
 * has nothing here: it is finished first.
 */
export function MyRecipePublish({ recipe, door = NO_DOOR }: RowProps) {
  const all = usePublishedRecipes();
  const [sending, setSending] = useState(false);
  const [asking, setAsking] = useState(false);
  const [removing, setRemoving] = useState(false);
  /** What the last touch came to, in words; null: nothing to say. */
  const [said, setSaid] = useState<{ words: string; alert: boolean } | null>(null);
  if (!USER_RECIPES_ON || isDraft(recipe)) {
    return null;
  }
  const owner = signedInOwner(door);
  const published = all.find((one) => one.id === recipe.id && one.owner === owner);
  const there = isOnMuw(published ?? null);
  const changed = published !== undefined && there && changedSince(recipe, published);

  function publish() {
    setSaid(null);
    if (recipe.photos.length === 0) {
      setSaid({
        words: t("You need at least one photo to publish the recipe."),
        alert: true,
      });
      return;
    }
    setSending(true);
  }

  async function remove() {
    setRemoving(true);
    const problem = await unpublishRecipe(recipe.id, door);
    setRemoving(false);
    setAsking(false);
    setSaid(
      problem === null
        ? { words: t("Removed from MuW."), alert: false }
        : { words: problem, alert: true },
    );
  }

  return (
    <View style={styles.row} testID={`my-recipe-${recipe.id}-muw`}>
      {there ? (
        <>
          <Text style={styles.small} testID={`my-recipe-${recipe.id}-on-muw`}>
            {changed
              ? `${t("On MuW")} · ${t("Changed after publishing.")}`
              : t("On MuW")}
          </Text>
          {changed && (
            <Tap
              style={[gymStyles.button, styles.wide]}
              onPress={publish}
              accessibilityRole="button"
              testID={`my-recipe-${recipe.id}-update`}
            >
              <Text style={gymStyles.buttonText}>{t("Update on MuW")}</Text>
            </Tap>
          )}
          {asking ? (
            <View style={styles.ask} testID={`my-recipe-${recipe.id}-remove-ask`}>
              <Text style={styles.text}>
                {t(
                  "Remove this recipe from MuW? It stays on your phone. Copies that others saved stay on their phones.",
                )}
              </Text>
              <View style={gymStyles.row}>
                <Tap
                  style={gymStyles.button}
                  onPress={() => setAsking(false)}
                  disabled={removing}
                  accessibilityRole="button"
                  testID={`my-recipe-${recipe.id}-remove-no`}
                >
                  <Text style={gymStyles.buttonText}>{t("Cancel")}</Text>
                </Tap>
                <Tap
                  style={gymStyles.button}
                  onPress={() => void remove()}
                  disabled={removing}
                  accessibilityRole="button"
                  accessibilityState={{ disabled: removing, busy: removing }}
                  testID={`my-recipe-${recipe.id}-remove-yes`}
                >
                  <Text style={[gymStyles.buttonText, gymStyles.danger]}>
                    {t("Remove from MuW")}
                  </Text>
                </Tap>
              </View>
            </View>
          ) : (
            <Tap
              style={styles.link}
              onPress={() => {
                setSaid(null);
                setAsking(true);
              }}
              accessibilityRole="button"
              testID={`my-recipe-${recipe.id}-remove`}
            >
              <Text style={styles.linkText}>{t("Remove from MuW")}</Text>
            </Tap>
          )}
        </>
      ) : (
        <Tap
          style={[gymStyles.button, gymStyles.primary, styles.wide]}
          onPress={publish}
          accessibilityRole="button"
          testID={`my-recipe-${recipe.id}-publish`}
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("Publish")}
          </Text>
        </Tap>
      )}
      {said !== null && (
        <Text
          style={said.alert ? styles.problem : styles.small}
          accessibilityRole={said.alert ? "alert" : undefined}
          accessibilityLiveRegion="polite"
          testID={`my-recipe-${recipe.id}-said`}
        >
          {said.words}
        </Text>
      )}
      <PublishRecipeFlow
        visible={sending}
        recipeId={recipe.id}
        door={door}
        onDone={() => setSending(false)}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  flow: {
    gap: space.md,
  },
  centre: {
    alignItems: "center",
    paddingVertical: space.lg,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  text: {
    ...font.body,
    color: color.text,
  },
  small: {
    ...font.small,
    color: color.textMuted,
  },
  problem: {
    ...font.small,
    color: color.error,
  },
  // Room above too: the recipe's photo ends where this begins.
  row: {
    gap: space.sm,
    paddingVertical: space.sm,
  },
  ask: {
    gap: space.sm,
  },
  // One button as wide as the row, no taller than a button.
  wide: {
    flex: 0,
  },
  link: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    alignSelf: "flex-start",
  },
  linkText: {
    ...font.small,
    color: color.textMuted,
    textDecorationLine: "underline",
  },
});
