import { useRef, useState } from "react";
import { Image, StyleSheet, Text, View } from "react-native";

import { gymStyles } from "../gym/gymStyles";
import { t } from "../i18n";
import { PublishRecipeFlow } from "../nutrition/userRecipes/MyRecipePublish";
import { isDraft, type MyRecipe } from "../nutrition/userRecipes/myRecipes";
import { recipePhotoUri } from "../nutrition/userRecipes/myRecipesStore";
import {
  isOnMuw,
  type RecipeDoor,
  signedInOwner,
} from "../nutrition/userRecipes/publishRecipe";
import { usePublishedRecipes } from "../nutrition/userRecipes/publishedRecipes";
import { groupName, RecipeWizard } from "../nutrition/userRecipes/RecipeWizard";
import { myRecipe, useMyRecipes } from "../nutrition/userRecipes/useMyRecipes";
import { USER_RECIPES_ON } from "../nutrition/userRecipes/userRecipesOn";
import { color, font, MIN_TAP_SIZE, radius, space } from "../theme/tokens";
import { Tap } from "../ui/Tap";

/** The side of a recipe's cover in its row. */
const COVER = 48;

type Props = {
  /** Nothing more to do here: the «+» closes. `published`: a recipe went
   * on MuW, and the Feed reads again. */
  onDone: (published: boolean) => void;
  /** The tests give their own. */
  door?: RecipeDoor;
};

/**
 * «Recipe» of the Feed's «+» (TASK-564 part C2, ADR-0442, the user's «Sì,
 * approvo» of 2026-12-05): «Choose a recipe» among the ones written on
 * this phone and not on MuW yet, with «Write your recipe» on top. A recipe
 * that is whole goes on to the publishing of part C1 (its rules the first
 * time, its question after); a draft opens the guide again, where it was
 * left. With no recipe to choose from, the guide opens at once; a recipe
 * saved whole from it goes on to the publishing.
 *
 * Off with the rest of the users' recipes (userRecipesOn.ts): it draws
 * nothing, and the «+» has no entry that leads here.
 */
export function RecipePostFlow(props: Props) {
  return USER_RECIPES_ON ? <Flow {...props} /> : null;
}

/** The guide: whether it is open, and on which recipe (null: a new one).
 * `known` are the recipes there were when it opened, to tell the new one. */
type Guide = { open: boolean; id: string | null; known: readonly string[] };

/** What follows the guide once it is gone from the screen. */
type After = { kind: "publish"; id: string } | { kind: "done" };

function Flow({ onDone, door }: Props) {
  const recipes = useMyRecipes();
  const onMuw = usePublishedRecipes();
  const owner = signedInOwner(door);
  // Those not on MuW yet for this account, the last started first.
  const choices = [...recipes]
    .reverse()
    .filter(
      (recipe) =>
        !isOnMuw(
          onMuw.find((one) => one.id === recipe.id && one.owner === owner) ?? null,
        ),
    );
  const ids = recipes.map((recipe) => recipe.id);
  // With nothing to choose from, the guide at once.
  const [guide, setGuide] = useState<Guide>(() => ({
    open: choices.length === 0,
    id: null,
    known: ids,
  }));
  const [publishing, setPublishing] = useState<{ open: boolean; id: string } | null>(
    null,
  );
  // One sheet opens only once the other is gone (iOS): what waits for it.
  const after = useRef<After | null>(null);

  function write(id: string | null) {
    setGuide({ open: true, id, known: ids });
  }

  function onGuideClose() {
    const id =
      guide.id ??
      recipes.find((recipe) => !guide.known.includes(recipe.id))?.id ??
      null;
    const written = id === null ? null : myRecipe(id);
    after.current =
      written !== null && !isDraft(written)
        ? { kind: "publish", id: written.id }
        : // Nothing was kept and there is nothing to choose: the «+» closes.
          choices.length === 0
          ? { kind: "done" }
          : null;
    setGuide({ ...guide, open: false });
  }

  function onGuideGone() {
    const next = after.current;
    after.current = null;
    if (next === null) {
      return;
    }
    if (next.kind === "publish") {
      setPublishing({ open: true, id: next.id });
    } else {
      onDone(false);
    }
  }

  function choose(recipe: MyRecipe) {
    if (isDraft(recipe)) {
      write(recipe.id);
    } else {
      setPublishing({ open: true, id: recipe.id });
    }
  }

  return (
    <View style={styles.flow} testID="recipe-post-choose">
      <Text style={styles.title} accessibilityRole="header">
        {t("Choose a recipe")}
      </Text>
      <Tap
        style={[gymStyles.button, gymStyles.primary, styles.wide]}
        onPress={() => write(null)}
        accessibilityRole="button"
        testID="recipe-post-write"
      >
        <Text style={[gymStyles.buttonText, gymStyles.primaryText]}>
          {t("Write your recipe")}
        </Text>
      </Tap>
      {choices.map((recipe) => (
        <Row key={recipe.id} recipe={recipe} onPress={() => choose(recipe)} />
      ))}
      <RecipeWizard
        visible={guide.open}
        recipeId={guide.id}
        onClose={onGuideClose}
        onGone={onGuideGone}
      />
      {publishing !== null && (
        <PublishRecipeFlow
          visible={publishing.open}
          recipeId={publishing.id}
          door={door}
          onDone={(published) => {
            setPublishing({ ...publishing, open: false });
            if (published) {
              onDone(true);
            }
          }}
        />
      )}
    </View>
  );
}

function Row({ recipe, onPress }: { recipe: MyRecipe; onPress: () => void }) {
  const cover = recipe.photos.length > 0 ? recipePhotoUri(recipe.photos[0]) : null;
  const name = recipe.name.trim() === "" ? t("Untitled recipe") : recipe.name.trim();
  // What stands under the name, each on its own when it is there.
  const under = [
    ...(isDraft(recipe) ? [t("Draft")] : []),
    ...(recipe.group === null ? [] : [groupName(recipe.group)]),
  ];
  return (
    <Tap
      style={styles.row}
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={[name, ...under].join(", ")}
      testID={`recipe-post-${recipe.id}`}
    >
      {cover !== null && (
        <Image
          style={styles.cover}
          source={{ uri: cover }}
          resizeMode="cover"
          accessible={false}
          accessibilityIgnoresInvertColors
        />
      )}
      <View style={styles.texts}>
        <Text style={styles.name} numberOfLines={2}>
          {name}
        </Text>
        {under.length > 0 && <Text style={gymStyles.muted}>{under.join(" · ")}</Text>}
      </View>
      <Text style={styles.chevron}>›</Text>
    </Tap>
  );
}

const styles = StyleSheet.create({
  flow: {
    gap: space.md,
    paddingBottom: space.md,
  },
  title: {
    ...font.heading,
    color: color.text,
  },
  wide: {
    flex: 0,
  },
  row: {
    flexDirection: "row",
    alignItems: "center",
    gap: space.md,
    minHeight: MIN_TAP_SIZE,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderRadius: radius.md,
    backgroundColor: color.surfaceRaised,
  },
  cover: {
    width: COVER,
    height: COVER,
    borderRadius: radius.md,
    backgroundColor: color.surface,
  },
  texts: {
    flex: 1,
    gap: space.xs,
  },
  name: {
    ...font.body,
    color: color.text,
  },
  chevron: {
    ...font.body,
    color: color.textMuted,
  },
});
