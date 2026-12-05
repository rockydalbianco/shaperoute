import { File, Paths } from "expo-file-system";

import { currentOwner, forgetOwnedFile, ownerFile } from "../../account/currentOwner";
import { COPY_SUFFIX } from "../../storage/keptList";
import { MY_RECIPES_FILE, myRecipesFrom, removeRecipePhoto } from "./myRecipesStore";
import { forgetPublishedOf } from "./publishedRecipes";
import { forgetSavedRecipes, SAVED_FILE } from "./savedRecipes";
import { forgetMyRecipes } from "./useMyRecipes";

/**
 * Lets go of the recipes this phone keeps for the account `owner` (TASK-564
 * part C1c, ADR-0442 with ADR-0406): the recipes it wrote and their photos,
 * the copies of other members' recipes it saved, and which of its recipes
 * the phone knows to be on MuW. For an account deleted, and for a number
 * that now is somebody else's (account/phoneOwners.ts): the next one to
 * sign in under that number must find none of them.
 *
 * It does not ask the switch: what a phone kept while the recipes were on
 * goes all the same. The recipes with nobody's name (written with nobody
 * signed in) are not the account's, and stay.
 */

/** The photos the recipes in the file `name` of `owner` list; none when
 * the file is missing or does not read. */
function photosIn(name: string, owner: number): readonly string[] {
  try {
    const file = new File(Paths.document, ownerFile(name, owner));
    if (!file.exists) {
      return [];
    }
    return myRecipesFrom(JSON.parse(file.textSync()) as unknown).recipes.flatMap(
      (recipe) => recipe.photos,
    );
  } catch {
    return [];
  }
}

export function forgetRecipesOf(owner: number): void {
  // The photos first, while the recipes still say which they are. Both
  // files are asked: after a write cut short only the copy lists them.
  const photos = new Set([
    ...photosIn(MY_RECIPES_FILE, owner),
    ...photosIn(`${MY_RECIPES_FILE}${COPY_SUFFIX}`, owner),
  ]);
  for (const name of photos) {
    removeRecipePhoto(name);
  }
  // Each file with the copy it is written through (TASK-566).
  for (const name of [MY_RECIPES_FILE, SAVED_FILE]) {
    forgetOwnedFile(name, owner);
    forgetOwnedFile(`${name}${COPY_SUFFIX}`, owner);
  }
  forgetPublishedOf(owner);
  if (owner === currentOwner()) {
    // Signed in still: what the pages read before is of the files just
    // deleted, and the next change would write it back.
    forgetMyRecipes();
    forgetSavedRecipes();
  }
}
