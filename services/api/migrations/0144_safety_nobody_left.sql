-- The safety check-in: who is out is told, once, when nobody is left to warn
-- (TASK-597 part A6, ADR-0463, docs/DATABASE.md). Only additions.
SET LOCAL lock_timeout = '5s';

-- `alone_told_at`: they were told; empty again as soon as somebody can be
-- warned, so a second time is told too. `alone_tells`: how many times, for
-- the cap: a contact who comes and goes must not ring a phone all day.
ALTER TABLE safety_checkins
    ADD COLUMN alone_told_at timestamptz,
    ADD COLUMN alone_tells smallint NOT NULL DEFAULT 0;
