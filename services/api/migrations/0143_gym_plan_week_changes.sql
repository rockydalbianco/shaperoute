-- The changes of single weeks of a plan of the gym (TASK-690 part C2,
-- docs/DATABASE.md): a workout moved to another day, two that change places,
-- or one skipped, only for the week of its Monday; the plan stays the same.
--
-- A list of {"week": "2026-12-21", "day": 3, "to": 5}: the Monday as a
-- date, the day the plan has the workout on and the day it moves to, null
-- for a workout skipped. Checked by gym_plans.py, which keeps the latest
-- 200; only its owner reads it, and it goes with the plan and the account.
--
-- Only adding: every plan of before has none. No row is rewritten.
-- A migration already in main is never edited: write the next one.

ALTER TABLE gym_plans
    ADD COLUMN week_changes jsonb
    CHECK (week_changes IS NULL OR jsonb_typeof(week_changes) = 'array');
