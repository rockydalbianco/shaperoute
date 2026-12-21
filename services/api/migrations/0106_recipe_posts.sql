-- The recipes of the members as posts (TASK-564 part A, ADR-0442,
-- docs/DATABASE.md). A migration already in main is never edited: write the
-- next one.

-- A recipe a member wrote and published: a drawing without a run, as a gym
-- plan posted (0084) and a stretching routine posted (0100), that carries
-- the recipe: its name, group, servings, times, language, ingredients and
-- steps, checked by recipe_posts.py. No number of calories is in it: every
-- phone counts them from its own table of foods. Its photos are the
-- drawing's (drawing_photos), and as a post of photos only (0080) it is
-- published with its first photo, so `published_at` may be empty. It is
-- always for everyone: the user's choice of 2026-12-05.
--
-- The column has no default, so adding it does not rewrite the table; and
-- the check is NOT VALID, so it does not read the table either: it holds
-- for every row written from now on, and every row of before has no
-- recipe, which it allows. Each migration is one transaction, so a
-- VALIDATE here would read the whole table under the lock of the ALTER.
ALTER TABLE drawings
    ADD COLUMN recipe jsonb,
    ADD CONSTRAINT drawings_recipe_post_check
        CHECK (
            recipe IS NULL
            OR (
                run_id IS NULL
                AND sleep_night_id IS NULL
                AND plan IS NULL
                AND stretch_routine IS NULL
                AND visibility = 'everyone'
                AND jsonb_typeof(recipe) = 'object'
            )
        ) NOT VALID;

-- «Community recipes» (GET /recipes) reads the recipes published, the
-- latest first: only the rows with a recipe, a few among the drawings.
CREATE INDEX drawings_recipes_idx ON drawings (published_at DESC, id DESC)
    WHERE recipe IS NOT NULL;

-- When the account accepted the rules of the recipes («only your own
-- recipes and photos», 2026-12-05); empty: never. Kept here, not on the
-- phone, so it holds after the app is installed again, and the API refuses
-- a recipe without it. No default: the table is not rewritten.
ALTER TABLE users ADD COLUMN recipe_rules_at timestamptz;
