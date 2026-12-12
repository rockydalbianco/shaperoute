-- A match of basketball, tennis or padel (TASK-552 parts D1 and H1,
-- ADR-0436, docs/DATABASE.md): kept in run_matches as a match of football,
-- one row a run, with what these sports have besides. A migration already
-- in main is never edited: write the next one.
--
-- Only widening: every row of before stays as it is and stays valid, and
-- an API of before, which writes football and five-a-side alone, keeps
-- writing what it wrote.

-- The format also «singles» or «doubles» (tennis), the position also the
-- five of basketball and the two sides of padel. Each list is read from
-- the check that is there, so a value added by another migration is kept.
DO $$
DECLARE
    widened record;
    kept text[];
BEGIN
    FOR widened IN
        SELECT *
          FROM (VALUES
                   ('format', 'run_matches_format_check',
                    ARRAY['singles', 'doubles']),
                   ('position', 'run_matches_position_check',
                    ARRAY['point_guard', 'shooting_guard', 'small_forward',
                          'power_forward', 'center', 'left_side',
                          'right_side']))
               AS checks(column_name, check_name, added)
    LOOP
        SELECT array_agg(quoted.value[1])
          INTO kept
          FROM pg_constraint,
               regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
                   AS quoted(value)
         WHERE conname = widened.check_name
           AND conrelid = 'run_matches'::regclass;
        IF kept IS NULL THEN
            RAISE EXCEPTION '% lists no value', widened.check_name;
        END IF;
        EXECUTE format(
            'ALTER TABLE run_matches DROP CONSTRAINT %I', widened.check_name
        );
        EXECUTE format(
            'ALTER TABLE run_matches ADD CONSTRAINT %I CHECK (%I IN (%s))',
            widened.check_name, widened.column_name,
            (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
               FROM (SELECT name, min(position) AS position
                       FROM unnest(kept || widened.added)
                            WITH ORDINALITY AS listed(name, position)
                      GROUP BY name) AS once)
        );
    END LOOP;
END
$$;

-- A team of basketball scores more than 99: up to 250, for every sport
-- (the API keeps football at 99, matches.py). For tennis and padel the
-- score is the sets won.
ALTER TABLE run_matches
    DROP CONSTRAINT run_matches_score_us_check,
    DROP CONSTRAINT run_matches_score_them_check,
    ADD CONSTRAINT run_matches_score_us_check
        CHECK (score_us BETWEEN 0 AND 250),
    ADD CONSTRAINT run_matches_score_them_check
        CHECK (score_them BETWEEN 0 AND 250);

-- The sets of tennis and padel, the games of each: [{"us": 6, "them": 4}].
-- None for every other sport and for the matches of before.
ALTER TABLE run_matches
    ADD COLUMN sets jsonb,
    ADD CONSTRAINT run_matches_sets_check
        CHECK (sets IS NULL OR jsonb_typeof(sets) = 'array');
