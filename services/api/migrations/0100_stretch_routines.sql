-- The stretching routines of an account and their posts (TASK-466 part EA,
-- ADR-0378, docs/DATABASE.md). A migration already in main is never
-- edited: write the next one.

-- A routine its owner made: a name and up to 20 exercises in order, each
-- with its seconds (per side, when it has two). The exercises are the
-- phone's keys, checked by stretch_routines.py; the API does not know the
-- list, so a newer app's exercise goes through. At most 20 an account, also
-- checked there. They go with the account.
CREATE TABLE stretch_routines (
    user_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    key text NOT NULL CHECK (key ~ '^[a-z0-9]{8,40}$'),
    name text NOT NULL CHECK (length(name) BETWEEN 1 AND 40),
    -- [{"exercise", "seconds"}], checked by stretch_routines.py.
    items jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(items) = 'array'),
    position smallint NOT NULL DEFAULT 0 CHECK (position BETWEEN 0 AND 100),
    updated_at timestamptz NOT NULL,
    created_at timestamptz NOT NULL,
    PRIMARY KEY (user_id, key)
);

-- A routine as a post: a drawing without a run, as a gym plan posted
-- (0084), that carries a copy of the routine as it was when it was posted:
-- its name and its exercises with their seconds. A copy, not a reference to
-- stretch_routines: changing or deleting the routine leaves the post as it
-- was. Only a drawing without a run, not the post of a night nor a plan,
-- has one; it is published as it is made.
--
-- The column has no default, so adding it does not rewrite the table; and
-- the check is NOT VALID, so it does not read the table either: it holds
-- for every row written from now on, and every row of before has no
-- routine, which it allows. Each migration is one transaction, so a
-- VALIDATE here would read the whole table under the lock of the ALTER.
ALTER TABLE drawings
    ADD COLUMN stretch_routine jsonb,
    ADD CONSTRAINT drawings_stretch_routine_post_check
        CHECK (
            stretch_routine IS NULL
            OR (
                run_id IS NULL
                AND sleep_night_id IS NULL
                AND plan IS NULL
                AND published_at IS NOT NULL
                AND jsonb_typeof(stretch_routine) = 'object'
            )
        ) NOT VALID;
