-- The e-bike joins the activities of the API (TASK-605 part A1, ADR-0471,
-- docs/DATABASE.md): saved as a run, kept as a favorite and proposed as a
-- group run as 'e_biking'. It has personal bests of its own, apart from a
-- ride's (the user's choice 2): run_bests takes it too. Only checks
-- widened: every row of before passes them, and an app that does not say
-- `e_biking` in X-MuW-Reads is never sent one (reads.py). A migration
-- already in main is never edited: write the next one.

-- Each check is read back and widened, not written out again, as 0052 does:
-- the activities before stay, in their order, the new one after them, so a
-- value another migration added is kept whatever order they run in.
DO $$
DECLARE
    tab text;
    con text;
    kept text[];
BEGIN
    FOREACH tab IN ARRAY ARRAY['runs', 'favorites', 'group_runs', 'run_bests'] LOOP
        -- The bests name their sport, the others their activity (0042).
        con := tab || CASE WHEN tab = 'run_bests' THEN '_sport_check'
                           ELSE '_activity_check' END;
        SELECT array_agg(quoted.value[1])
          INTO kept
          FROM pg_constraint,
               regexp_matches(pg_get_constraintdef(oid), '''([a-z_]+)''', 'g')
                   AS quoted(value)
         WHERE conname = con
           AND conrelid = tab::regclass;
        IF kept IS NULL THEN
            RAISE EXCEPTION '% lists no activity', con;
        END IF;
        EXECUTE format('ALTER TABLE %I DROP CONSTRAINT %I', tab, con);
        EXECUTE format(
            'ALTER TABLE %I ADD CONSTRAINT %I CHECK (%I IN (%s))',
            tab,
            con,
            CASE WHEN tab = 'run_bests' THEN 'sport' ELSE 'activity' END,
            (SELECT string_agg(quote_literal(name), ', ' ORDER BY position)
               FROM (SELECT name, min(position) AS position
                       FROM unnest(kept || ARRAY['e_biking'])
                            WITH ORDINALITY AS listed(name, position)
                      GROUP BY name) AS once)
        );
    END LOOP;
END
$$;
