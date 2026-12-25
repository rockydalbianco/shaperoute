-- A match of ice hockey (TASK-692 part A, ADR-0505, docs/DATABASE.md): a run
-- of the activity 'ice_hockey' with no track and no metres, and what the
-- match has besides in a table of its own, one row a run, as a round of golf
-- (0125). run_matches is not touched. No route to do again, no personal best
-- and no outing of a group: favorites, run_bests and group_runs keep their
-- checks.
-- A migration already in main is never edited: write the next one.

-- runs is the busiest table: its lock is not waited for behind a long
-- transaction.
SET LOCAL lock_timeout = '5s';

-- Both checks are read back and widened, not written out again, as 0137
-- does: the activities before stay, in their order, the new one after
-- them, whichever migration widened them last.
--
-- One ALTER TABLE for the two, added NOT VALID, so the table is not read
-- under its lock and the time does not grow with the runs kept: they all pass
-- the checks, which only let more in, and every new row is checked as with a
-- valid one. Not validated here: a migration is one transaction (db.py), and
-- VALIDATE in the same one would hold the lock through the scan it is meant
-- to spare, as 0106 says of its own.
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
                   AND quoted.value[1] <> 'ice_hockey'
                 GROUP BY quoted.value[1]) AS kept;
        IF names IS NULL THEN
            RAISE EXCEPTION '% lists no activity', con;
        END IF;
        widened := widened || (names || ', ''ice_hockey''');
    END LOOP;
    EXECUTE format(
        'ALTER TABLE runs'
        ' DROP CONSTRAINT runs_activity_check,'
        ' DROP CONSTRAINT runs_track_check,'
        ' ADD CONSTRAINT runs_activity_check CHECK (activity IN (%s)) NOT VALID,'
        ' ADD CONSTRAINT runs_track_check'
        ' CHECK (track IS NOT NULL OR activity IN (%s)) NOT VALID',
        widened[1], widened[2]
    );
END
$$;

-- The position, the final score, the periods with their goals and their
-- times, the penalty shots, the player's own numbers (a skater's or a
-- goalie's), the penalties and the shifts of the lines. Shirt numbers only,
-- never a name. The API checks what a check here cannot: goals that add up,
-- penalties inside their period (ice_hockey_matches.py).
CREATE TABLE run_ice_hockey_matches (
    run_id bigint PRIMARY KEY REFERENCES runs (id) ON DELETE CASCADE,
    team text CHECK (char_length(team) BETWEEN 1 AND 60),
    opponent text CHECK (char_length(opponent) BETWEEN 1 AND 60),
    position text CHECK (
        position IN ('goalie', 'defender', 'center', 'winger')
    ),
    score_us smallint NOT NULL CHECK (score_us BETWEEN 0 AND 99),
    score_them smallint NOT NULL CHECK (score_them BETWEEN 0 AND 99),
    periods jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(periods) = 'array'),
    shootout jsonb CHECK (jsonb_typeof(shootout) = 'object'),
    skater jsonb CHECK (jsonb_typeof(skater) = 'object'),
    goalie jsonb CHECK (jsonb_typeof(goalie) = 'object'),
    penalties jsonb NOT NULL DEFAULT '[]' CHECK (
        jsonb_typeof(penalties) = 'array'
    ),
    lines jsonb NOT NULL DEFAULT '[]' CHECK (jsonb_typeof(lines) = 'array'),
    updated_at timestamptz NOT NULL,
    CHECK (skater IS NULL OR goalie IS NULL)
);
