-- «Not going» of who was invited to an outing (TASK-592 part E4c, ADR-0456,
-- docs/DATABASE.md): when it said no. The outing leaves its Feed; the
-- invitation stays, and with it what seen_sql shows. NULL until then, and
-- again after «I'm going». A migration already in main is never edited:
-- write the next one.

-- A nullable column without a default rewrites nothing: the lock is short,
-- and not waited for behind a long transaction.
SET LOCAL lock_timeout = '5s';

ALTER TABLE group_run_invites ADD COLUMN declined_at timestamptz;
