-- PostgreSQL's JIT off for the whole database (TASK-555 part A). A
-- migration already in main is never edited: write the next one.

-- The JIT compiles a query to machine code when its estimated cost passes
-- jit_above_cost (100 000 by default). TASK-344 measured the compiling
-- dearer than the query itself, and drawing_search.py turns it off with SET
-- LOCAL; the queries that cross the threshold as the tables grow (the
-- profile, the gym's leaderboards, the calendar) still paid it. Off for the
-- database, every query plans as before without it; drawing_search's SET
-- LOCAL stays, now the same as the default.
--
-- ALTER DATABASE ... SET is allowed in a transaction and needs the
-- database's owner (the API's user, on the server and in the tests). It
-- holds for the connections opened after it: on the server, those of the
-- API restarted by the deploy. Back: a next migration with
-- ALTER DATABASE ... RESET jit.
DO $$
BEGIN
    EXECUTE format('ALTER DATABASE %I SET jit = off', current_database());
END
$$;
