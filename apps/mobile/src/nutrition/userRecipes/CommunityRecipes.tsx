import {
  type CommunityRecipe,
  RECIPE_POST_GROUPS,
  type RecipePostGroup,
} from "@shaperoute/shared-types";
import { useCallback, useEffect, useState } from "react";
import { Image, Modal, ScrollView, StyleSheet, Text, View } from "react-native";
import {
  initialWindowMetrics,
  SafeAreaProvider,
  SafeAreaView,
} from "react-native-safe-area-context";

import { drawingThumbSource } from "../../api/drawings";
import { fetchCommunityRecipes, networkOrSession } from "../../api/recipePosts";
import { gymStyles } from "../../gym/gymStyles";
import { t } from "../../i18n";
import { useLanguage } from "../../i18n/useLanguage";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { CloseButton } from "../../ui/CloseButton";
import { Tap } from "../../ui/Tap";
import { useReduceMotion } from "../../ui/useReduceMotion";
import { postedNumbers } from "./postedRecipe";
import { type OpenDoor, opened, type RecipeDoor } from "./publishRecipe";
import { groupName } from "./RecipeWizard";
import { UserRecipeSheet } from "./UserRecipeSheet";
import { USER_RECIPES_ON } from "./userRecipesOn";

/** The recipes a page of the whole list asks for. */
export const COMMUNITY_PAGE = 20;

/** What a page shows of «Community recipes». */
export type CommunityList = {
  /** `signed_out`: nobody is in, and the list is read with an account. */
  status: "signed_out" | "loading" | "ready" | "failed";
  recipes: readonly CommunityRecipe[];
  /** Whether MuW has more after these. */
  more: boolean;
  /** The next page is on its way. */
  loadingMore: boolean;
  /** Why the list did not come, in words; null when it did. */
  problem: string | null;
  /** Asks again from the first page. */
  reload: () => void;
  /** Asks the next page. */
  loadMore: () => void;
};

type Loaded = {
  status: CommunityList["status"];
  recipes: readonly CommunityRecipe[];
  next: string | null;
  problem: string | null;
};

const LOADING: Loaded = { status: "loading", recipes: [], next: null, problem: null };
const SIGNED_OUT: Loaded = { ...LOADING, status: "signed_out" };

/** An answer, with the question it answers: one to another question (the
 * group changed, another account came in) is not shown. */
type Answer = Loaded & { asking: string };

/**
 * «Community recipes» as the reader sees them (GET /recipes): those written
 * in the app's language first, then the others, the last published first;
 * of `group` only, when one is asked. `limit` recipes a page.
 */
export function useCommunityRecipes(
  group: RecipePostGroup | null,
  limit: number,
  door: RecipeDoor = NO_DOOR,
): CommunityList {
  const language = useLanguage();
  const open = opened(door);
  const baseUrl = open?.baseUrl ?? null;
  const token = open?.session.token ?? null;
  const { fetchFn, key } = door;
  const [turn, setTurn] = useState(0);
  // What is asked now, in one line: an answer says which it is of.
  const asking = [baseUrl, token, language, group, limit, turn].join("\n");
  const [answer, setAnswer] = useState<Answer | null>(null);
  /** The question whose next page is on its way. */
  const [moreOf, setMoreOf] = useState<string | null>(null);

  useEffect(() => {
    if (baseUrl === null || token === null) {
      return;
    }
    let live = true;
    void fetchCommunityRecipes(
      baseUrl,
      token,
      { language, group, limit, cursor: null },
      { fetchFn, key },
    ).then((outcome) => {
      if (!live) {
        return;
      }
      setAnswer(
        outcome.kind === "ok"
          ? {
              asking,
              status: "ready",
              recipes: outcome.value.recipes,
              next: outcome.value.next,
              problem: null,
            }
          : {
              ...LOADING,
              asking,
              status: "failed",
              problem: networkOrSession(outcome),
            },
      );
    });
    return () => {
      live = false;
    };
  }, [asking, baseUrl, fetchFn, group, key, language, limit, token]);

  const loaded: Loaded =
    baseUrl === null || token === null
      ? SIGNED_OUT
      : answer !== null && answer.asking === asking
        ? answer
        : LOADING;
  const loadingMore = moreOf === asking;
  const next = loaded.next;

  const reload = useCallback(() => setTurn((now) => now + 1), []);

  const loadMore = useCallback(() => {
    if (baseUrl === null || token === null || next === null || loadingMore) {
      return;
    }
    setMoreOf(asking);
    void fetchCommunityRecipes(
      baseUrl,
      token,
      { language, group, limit, cursor: next },
      { fetchFn, key },
    ).then((outcome) => {
      setMoreOf((now) => (now === asking ? null : now));
      setAnswer((now) => {
        // The list was asked again meanwhile: this page is not its own.
        if (now === null || now.asking !== asking) {
          return now;
        }
        if (outcome.kind !== "ok") {
          return {
            ...now,
            problem: networkOrSession(outcome) ?? t("The recipes could not be loaded."),
          };
        }
        return {
          asking,
          status: "ready",
          // A recipe published meanwhile moves the pages by one: never twice.
          recipes: [
            ...now.recipes,
            ...outcome.value.recipes.filter(
              (recipe) => !now.recipes.some((other) => other.id === recipe.id),
            ),
          ],
          next: outcome.value.next,
          problem: null,
        };
      });
    });
  }, [asking, baseUrl, fetchFn, group, key, language, limit, loadingMore, next, token]);

  return {
    status: loaded.status,
    recipes: loaded.recipes,
    more: loaded.next !== null,
    loadingMore,
    problem: loaded.problem,
    reload,
    loadMore,
  };
}

const NO_DOOR: RecipeDoor = {};

type CardProps = {
  recipe: CommunityRecipe;
  onOpen: () => void;
  /** The account that is in, read once by the page that lists the cards:
   * the cover is a picture of the API, read with its token. */
  account: OpenDoor | null;
};

/**
 * A member's recipe as a card (the user's choice 6): its cover, its name,
 * who wrote it and the calories of a serving, estimated by this phone from
 * the list's ingredients («—» when none is of the list).
 */
export function CommunityRecipeCard({ recipe: posted, onOpen, account }: CardProps) {
  const numbers = postedNumbers(posted.recipe);
  const by = t("Recipe by {name}", { name: posted.author.username });
  const kcal =
    numbers === null
      ? "—"
      : t("{kcal} kcal per serving (est.)", { kcal: String(numbers.kcal) });
  const cover = posted.photos[0];
  return (
    <Tap
      style={styles.card}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${posted.recipe.name}, ${by}, ${kcal}`}
      testID={`community-recipe-${posted.id}`}
    >
      {cover !== undefined && account !== null ? (
        <Image
          style={styles.cover}
          source={drawingThumbSource(
            account.baseUrl,
            account.session.token,
            cover,
            account.options.key,
          )}
          resizeMode="cover"
          accessibilityIgnoresInvertColors
          testID={`community-cover-${posted.id}`}
        />
      ) : (
        <View style={styles.cover} />
      )}
      <View style={styles.words}>
        <Text style={styles.name} numberOfLines={2}>
          {posted.recipe.name}
        </Text>
        <Text style={styles.small} numberOfLines={1}>
          {by}
        </Text>
        <Text style={styles.small}>{kcal}</Text>
      </View>
    </Tap>
  );
}

type Props = {
  visible: boolean;
  onClose: () => void;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * «See all» (TASK-564 part C1, ADR-0442, the user's choice 6): the whole
 * list of the members' recipes on a page of its own, with the five groups
 * to choose from («All» first). The recipes in the app's language come
 * first, then the others, the last published first; «Show more» asks the
 * next page. A card opens the recipe (UserRecipeSheet.tsx).
 *
 * Off with the rest of the users' recipes (userRecipesOn.ts).
 */
export function CommunityRecipes({ visible, onClose, door }: Props) {
  const still = useReduceMotion();
  if (!USER_RECIPES_ON) {
    return null;
  }
  return (
    <Modal
      visible={visible}
      animationType={still ? "none" : "slide"}
      statusBarTranslucent
      onRequestClose={onClose}
    >
      {/* Mounted with the page: each opening starts from «All». */}
      {visible && (
        <SafeAreaProvider initialMetrics={initialWindowMetrics}>
          <SafeAreaView style={styles.page} testID="community-recipes">
            <Page door={door ?? NO_DOOR} onClose={onClose} />
          </SafeAreaView>
        </SafeAreaProvider>
      )}
    </Modal>
  );
}

function Page({ door, onClose }: { door: RecipeDoor; onClose: () => void }) {
  const [group, setGroup] = useState<RecipePostGroup | null>(null);
  const list = useCommunityRecipes(group, COMMUNITY_PAGE, door);
  const [open, setOpen] = useState<CommunityRecipe | null>(null);
  // The sheet keeps the recipe it was opened on while it goes down.
  const [shown, setShown] = useState<CommunityRecipe | null>(null);
  const account = opened(door);

  return (
    <>
      <View style={styles.bar}>
        <Text style={styles.title} accessibilityRole="header">
          {t("Community recipes")}
        </Text>
        <CloseButton onPress={onClose} testID="community-close" />
      </View>
      <View style={styles.chips} accessibilityRole="radiogroup">
        {[null, ...RECIPE_POST_GROUPS].map((one) => {
          const on = one === group;
          return (
            <Tap
              key={one ?? "all"}
              style={[gymStyles.chip, on && styles.chipOn]}
              onPress={() => setGroup(one)}
              accessibilityRole="radio"
              accessibilityState={{ selected: on }}
              testID={`community-group-${one ?? "all"}`}
            >
              <Text style={gymStyles.chipText}>
                {one === null ? t("All@@recipes") : groupName(one)}
              </Text>
            </Tap>
          );
        })}
      </View>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {list.status === "signed_out" && (
          <Text style={styles.text} testID="community-log-in">
            {t("Log in to see the community's recipes.")}
          </Text>
        )}
        {list.status === "loading" && (
          <Text style={styles.small} testID="community-loading">
            {t("Loading…")}
          </Text>
        )}
        {list.status === "failed" && (
          <Failed problem={list.problem} onAgain={list.reload} />
        )}
        {list.status === "ready" && list.recipes.length === 0 && (
          <Text style={styles.text} testID="community-none">
            {group === null
              ? t("No recipes yet. Be the first to publish one.")
              : t("No recipes in this category yet.")}
          </Text>
        )}
        {list.recipes.map((recipe) => (
          <CommunityRecipeCard
            key={recipe.id}
            recipe={recipe}
            account={account}
            onOpen={() => {
              setShown(recipe);
              setOpen(recipe);
            }}
          />
        ))}
        {list.status === "ready" && list.problem !== null && (
          <Text style={styles.problem} accessibilityRole="alert">
            {list.problem}
          </Text>
        )}
        {list.status === "ready" && list.more && (
          <Tap
            style={[gymStyles.button, styles.wide]}
            onPress={list.loadMore}
            disabled={list.loadingMore}
            accessibilityRole="button"
            accessibilityState={{ disabled: list.loadingMore, busy: list.loadingMore }}
            testID="community-more"
          >
            <Text style={gymStyles.buttonText}>
              {list.loadingMore ? t("Loading…") : t("Show more")}
            </Text>
          </Tap>
        )}
      </ScrollView>
      <UserRecipeSheet
        visible={open !== null}
        recipe={open ?? shown}
        door={door}
        onClose={() => setOpen(null)}
        onBlocked={list.reload}
      />
    </>
  );
}

/** The list did not come: why, and «Try again». */
export function Failed({
  problem,
  onAgain,
}: {
  problem: string | null;
  onAgain: () => void;
}) {
  return (
    <View style={styles.failed} testID="community-failed">
      <Text style={styles.text} accessibilityRole="alert">
        {t("The recipes could not be loaded.")}
      </Text>
      {problem !== null && <Text style={styles.small}>{problem}</Text>}
      <Tap
        style={[gymStyles.button, styles.wide]}
        onPress={onAgain}
        accessibilityRole="button"
        testID="community-again"
      >
        <Text style={gymStyles.buttonText}>{t("Try again")}</Text>
      </Tap>
    </View>
  );
}

/** The side of a recipe's cover on its card, in points. */
const COVER = 72;

const styles = StyleSheet.create({
  page: {
    flex: 1,
    paddingHorizontal: space.lg,
    gap: space.md,
    backgroundColor: color.background,
  },
  bar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: space.sm,
  },
  title: {
    ...font.heading,
    flex: 1,
    color: color.text,
  },
  chips: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: space.sm,
  },
  // The group chosen: a stronger edge, never yellow (that is the route's).
  chipOn: {
    borderWidth: 2,
    borderColor: color.text,
  },
  scroll: {
    flex: 1,
  },
  content: {
    gap: space.md,
    paddingBottom: space.xl,
  },
  card: {
    minHeight: MIN_TAP_SIZE,
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    padding: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  cover: {
    width: COVER,
    height: COVER,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  words: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.cardTitle,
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
  failed: {
    gap: space.sm,
  },
  // One button as wide as the list, no taller than a button.
  wide: {
    flex: 0,
  },
});
