import type { CommunityRecipe } from "@shaperoute/shared-types";
import { useEffect, useRef, useState } from "react";
import { StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../../gym/gymStyles";
import { t, tLater } from "../../i18n";
import { color, font, MIN_TAP_SIZE, radius, space } from "../../theme/tokens";
import { Tap } from "../../ui/Tap";
import {
  CommunityRecipeCard,
  CommunityRecipes,
  Failed,
  useCommunityRecipes,
} from "./CommunityRecipes";
import { MyRecipePublish } from "./MyRecipePublish";
import type { MyRecipe } from "./myRecipes";
import { MyRecipesList } from "./MyRecipesList";
import {
  isOnMuw,
  opened,
  type RecipeDoor,
  signedInOwner,
  unpublishRecipe,
} from "./publishRecipe";
import { publishedOf, usePublishedRecipes } from "./publishedRecipes";
import { RecipeWizard } from "./RecipeWizard";
import { postedOfCopy, type SavedRecipe, useSavedRecipes } from "./savedRecipes";
import { useMyRecipes } from "./useMyRecipes";
import { UserRecipeSheet } from "./UserRecipeSheet";
import { USER_RECIPES_ON } from "./userRecipesOn";

/** The cards the section shows before «See all». */
export const SECTION_CARDS = 4;

/** The three lines of the guide, in English: shown with t(). */
const GUIDE: readonly string[] = [
  tLater("1 · Take a photo of the dish"),
  tLater("2 · Choose the ingredients"),
  tLater("3 · Write how to make it"),
];

type Props = {
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * «Community recipes» (TASK-564 part C1, ADR-0442, the user's choices 6
 * and 7): the section under MuW's own recipes. On top the invitation, in
 * the words the user approved, «Write your recipe» and the three lines of
 * the guide; then the user's own recipes, each with what it says of MuW
 * («Publish», «On MuW»); then the last recipes the members published, as
 * cards, and «See all», which opens the whole list with the five groups;
 * and the copies saved on this phone.
 *
 * The list is read with an account; writing a recipe needs none. Off with
 * the rest of the users' recipes (userRecipesOn.ts): it draws nothing and
 * asks nothing.
 */
export function UserRecipesSection({ door }: Props) {
  if (!USER_RECIPES_ON) {
    return null;
  }
  return <Section door={door ?? NO_DOOR} />;
}

const NO_DOOR: RecipeDoor = {};

/** What the sheet of a recipe is open on: one of the list, or a copy. */
type Shown = { recipe: CommunityRecipe; copy: boolean };

function Section({ door }: { door: RecipeDoor }) {
  const mine = useMyRecipes();
  const saved = useSavedRecipes();
  // Read so that a recipe that goes on MuW, or leaves it, is drawn again.
  const onMuw = usePublishedRecipes();
  const list = useCommunityRecipes(null, SECTION_CARDS, door);
  // The cards below are asked again then: they show it now, or no longer.
  const { reload } = list;
  const asked = useRef(onMuw);
  useEffect(() => {
    if (asked.current !== onMuw) {
      asked.current = onMuw;
      reload();
    }
  }, [onMuw, reload]);
  const [writing, setWriting] = useState(false);
  const [all, setAll] = useState(false);
  const [open, setOpen] = useState<Shown | null>(null);
  // The sheet keeps the recipe it was opened on while it goes down.
  const [shown, setShown] = useState<Shown | null>(null);
  const account = opened(door);

  function show(next: Shown) {
    setShown(next);
    setOpen(next);
  }

  function published(recipe: MyRecipe) {
    return publishedOf(recipe.id, signedInOwner(door));
  }

  return (
    <View style={styles.section} testID="user-recipes-section">
      <Text style={styles.heading} accessibilityRole="header">
        {t("Community recipes")}
      </Text>

      <View style={styles.invite} testID="user-recipes-invite">
        <Text style={styles.title}>{t("There's room for your recipe here.")}</Text>
        <Text style={styles.text}>
          {t(
            "Share the dish you make best: a photo, the ingredients and the steps. We guide you one step at a time.",
          )}
        </Text>
        <Tap
          style={[gymStyles.button, gymStyles.primary, styles.wide]}
          onPress={() => setWriting(true)}
          accessibilityRole="button"
          testID="user-recipes-write"
        >
          <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
            {t("Write your recipe")}
          </Text>
        </Tap>
        <View>
          {GUIDE.map((line) => (
            <Text key={line} style={styles.small}>
              {t(line)}
            </Text>
          ))}
        </View>
      </View>

      {mine.length > 0 && (
        <MyRecipesList
          writeButton={false}
          under={(recipe) => <MyRecipePublish recipe={recipe} door={door} />}
          deleteQuestion={(recipe) =>
            isOnMuw(published(recipe))
              ? t(
                  "Delete this recipe? It is removed from this phone, with its photos, and from MuW.",
                )
              : null
          }
          beforeDelete={async (recipe) =>
            published(recipe) === null ? null : unpublishRecipe(recipe.id, door)
          }
        />
      )}

      <View style={styles.cards} testID="user-recipes-cards">
        {list.status === "signed_out" && (
          <Text style={styles.text} testID="user-recipes-log-in">
            {t("Log in to see the community's recipes.")}
          </Text>
        )}
        {list.status === "loading" && (
          <Text style={styles.small} testID="user-recipes-loading">
            {t("Loading…")}
          </Text>
        )}
        {list.status === "failed" && (
          <Failed problem={list.problem} onAgain={list.reload} />
        )}
        {list.status === "ready" && list.recipes.length === 0 && (
          <Text style={styles.text} testID="user-recipes-none">
            {t("No recipes yet. Be the first to publish one.")}
          </Text>
        )}
        {list.recipes.slice(0, SECTION_CARDS).map((recipe) => (
          <CommunityRecipeCard
            key={recipe.id}
            recipe={recipe}
            account={account}
            onOpen={() => show({ recipe, copy: false })}
          />
        ))}
        {list.status === "ready" && list.recipes.length > 0 && (
          <Tap
            style={[gymStyles.button, styles.wide]}
            onPress={() => setAll(true)}
            accessibilityRole="button"
            testID="user-recipes-all"
          >
            <Text style={gymStyles.buttonText}>{t("See all")}</Text>
          </Tap>
        )}
      </View>

      {saved.length > 0 && (
        <View style={styles.cards} testID="user-recipes-saved">
          <Text style={styles.title} accessibilityRole="header">
            {t("Saved recipes")}
          </Text>
          {/* The last saved first. */}
          {[...saved].reverse().map((copy) => (
            <SavedRow
              key={copy.id}
              copy={copy}
              onOpen={() => show({ recipe: postedOfCopy(copy), copy: true })}
            />
          ))}
        </View>
      )}

      <RecipeWizard
        visible={writing}
        recipeId={null}
        onClose={() => setWriting(false)}
      />
      <CommunityRecipes visible={all} door={door} onClose={() => setAll(false)} />
      <UserRecipeSheet
        visible={open !== null}
        recipe={(open ?? shown)?.recipe ?? null}
        copy={(open ?? shown)?.copy ?? false}
        door={door}
        onClose={() => setOpen(null)}
        onBlocked={list.reload}
      />
    </View>
  );
}

/** A copy saved on this phone: its name and who wrote it. */
function SavedRow({ copy, onOpen }: { copy: SavedRecipe; onOpen: () => void }) {
  const by = t("Recipe by {name}", { name: copy.author.username });
  return (
    <Tap
      style={styles.saved}
      onPress={onOpen}
      accessibilityRole="button"
      accessibilityLabel={`${copy.recipe.name}, ${by}`}
      testID={`saved-recipe-${copy.id}`}
    >
      <Text style={styles.name} numberOfLines={2}>
        {copy.recipe.name}
      </Text>
      <Text style={styles.small} numberOfLines={1}>
        {by}
      </Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  section: {
    gap: space.lg,
  },
  heading: {
    ...font.heading,
    color: color.text,
  },
  invite: {
    gap: space.sm,
    padding: space.lg,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  title: {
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
  // One button as wide as the section, no taller than a button.
  wide: {
    flex: 0,
  },
  cards: {
    gap: space.md,
  },
  saved: {
    minHeight: MIN_TAP_SIZE,
    justifyContent: "center",
    gap: space.xs,
    paddingHorizontal: space.lg,
    paddingVertical: space.sm,
    borderRadius: radius.lg,
    borderWidth: 1,
    borderColor: color.border,
    backgroundColor: color.surfaceRaised,
  },
  name: {
    ...font.cardTitle,
    color: color.text,
  },
});
