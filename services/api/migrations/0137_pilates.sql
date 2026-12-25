-- A pilates session (TASK-676 part A, ADR-0492, docs/DATABASE.md): a run of
-- the activity 'pilates', with no track, as a yoga session (0096), what it
-- followed in the same table, stretch_sessions. No route to do again, no
-- personal best and no outing of a group: favorites, run_bests and
-- group_runs keep their checks.
-- A migration already in main is never edited: write the next one.

-- runs is the busiest table: its lock is not waited for behind a long
-- transaction.
SET LOCAL lock_timeout = '5s';

-- Both checks are read back and widened, not written out again, as 0096 and
-- 0110 do: the activities before stay, in their order, the new one after
-- them, whichever migration widened them last. One ALTER TABLE for the two,
-- so the rows are read once. NOT VALID and then VALIDATE would hold the lock
-- no less: a migration is one transaction, and its lock lasts to the end.
DO $$
DECLARE
    con text;
    names text;
    widened text[] := '{}';
BEGIN
    FOREACH con IN ARRAY ARRAY['runs_activity_check', 'runs_track_check'] LOOP
        SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
          INTO names
          FROM (SELECT quoted.value[1] AS name, min(quoted.position) AS position
                  FROM pg_constraint,
                       regexp_matches(
                           pg_get_constraintdef(oid), '''([a-z_]+)''', 'g'
                       ) WITH ORDINALITY AS quoted(value, position)
                 WHERE conrelid = 'runs'::regclass
                   AND conname = con
                   AND quoted.value[1] <> 'pilates'
                 GROUP BY quoted.value[1]) AS kept;
        IF names IS NULL THEN
            RAISE EXCEPTION '% lists no activity', con;
        END IF;
        widened := widened || (names || ', ''pilates''');
    END LOOP;
    EXECUTE format(
        'ALTER TABLE runs'
        ' DROP CONSTRAINT runs_activity_check,'
        ' DROP CONSTRAINT runs_track_check,'
        ' ADD CONSTRAINT runs_activity_check CHECK (activity IN (%s)),'
        ' ADD CONSTRAINT runs_track_check'
        ' CHECK (track IS NOT NULL OR activity IN (%s))',
        widened[1], widened[2]
    );
END
$$;
