-- The field sports join the activities recorded without a shape (TASK-552
-- part A, ADR-0436, docs/DATABASE.md): a football, five-a-side, basketball,
-- tennis or padel match and a round of golf are saved as runs of the
-- activities 'football', 'futsal', 'basketball', 'golf', 'tennis' and
-- 'padel', each with its track, as the water sports (0095). They have no
-- route to do again and no personal best: favorites and run_bests keep their
-- checks as they are, and so does runs_track_check, as the track is always
-- there in this part; a match indoors without one, and the match itself,
-- come with a migration of their own (part B).
-- An outing of a group without a route is of any sport recorded outdoors
-- (0090, group_runs.OUTING_SPORTS): group_runs_activity_check takes the six
-- too, as 0090 asks of the next sport's migration.
-- A migration already in main is never edited: write the next one.

-- Each check is read back and widened, not written out again, as 0095 does:
-- the activities before stay, in their order, the new ones after them,
-- whichever migration widened it last.
DO $$
DECLARE
    widened record;
    kept text[];
BEGIN
    FOR widened IN
        SELECT *
          FROM (VALUES ('runs', 'runs_activity_check'),
                       ('group_runs', 'group_runs_activity_check'))
               AS checks(table_name, check_name)
    LOOP
        SELECT array_agg(quoted.value[1])
          INTO kept
          FROM pg_constraint,
               regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
                   AS quoted(value)
         WHERE conname = widened.check_name;
        IF kept IS NULL THEN
            RAISE EXCEPTION '% lists no activity', widened.check_name;
        END IF;
        EXECUTE format(
            'ALTER TABLE %I DROP CONSTRAINT %I',
            widened.table_name, widened.check_name
        );
        EXECUTE format(
            'ALTER TABLE %I ADD CONSTRAINT %I CHECK (activity IN (%s))',
            widened.table_name, widened.check_name,
            (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
               FROM (SELECT name, min(position) AS position
                       FROM unnest(kept || ARRAY[
                                'football', 'futsal', 'basketball', 'golf',
                                'tennis', 'padel'])
                            WITH ORDINALITY AS listed(name, position)
                      GROUP BY name) AS once)
        );
    END LOOP;
END
$$;
