-- «Prevention»: a routine done as a post (TASK-634 part C, ADR-0481,
-- docs/DATABASE.md). A migration already in main is never edited: write the
-- next one.

-- A «Prevention» routine a member finished and left «Post to Feed» on: a
-- drawing without a run, as a gym plan posted (0084), a stretching routine
-- posted (0100) and a recipe posted (0106), that carries what was done: the
-- zone of the body, the minutes and the keys of the exercises, checked by
-- prevention_posts.py. Nothing about pain or health is in it, and nothing
-- is drawn from the zones: they are read only to show the post to whoever
-- may see it. With the switch off the phone sends nothing, so there is no
-- row at all. It is published as it is made.
--
-- The column has no default, so adding it does not rewrite the table; and
-- the check is NOT VALID, so it does not read the table either: it holds
-- for every row written from now on, and every row of before has no
-- routine done, which it allows. It names only columns of 0106 and before,
-- so it applies the same before or after any later migration.
--
-- ALTER TABLE takes the strongest lock on drawings, which every page of
-- the Feed reads: behind a long query it would wait, and every reader
-- behind it. So it waits five seconds at most and then fails clean, the
-- whole migration undone, to be run again (each migration is one
-- transaction, where SET LOCAL holds to its end).
SET LOCAL lock_timeout = '5s';

ALTER TABLE drawings
    ADD COLUMN prevention jsonb,
    ADD CONSTRAINT drawings_prevention_post_check
        CHECK (
            prevention IS NULL
            OR (
                run_id IS NULL
                AND sleep_night_id IS NULL
                AND plan IS NULL
                AND stretch_routine IS NULL
                AND recipe IS NULL
                AND published_at IS NOT NULL
                AND visibility IN ('everyone', 'followers')
                AND jsonb_typeof(prevention) = 'object'
            )
        ) NOT VALID;
