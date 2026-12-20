-- The heat map of a match of basketball or tennis (TASK-552 part J1,
-- ADR-0436, docs/DATABASE.md): a few large zones of half the court, three
-- for basketball and six for tennis, where football keeps 96 (0108). The
-- court itself is kept in `pitch`, as a football pitch is.
--
-- Only widening: the check allows the zones of the two courts besides the
-- 96 of football, every row of before stays as it is and stays valid, and
-- no row is written. NOT VALID as 0108: the rows there are not read again.
-- A migration already in main is never edited: write the next one.

ALTER TABLE run_matches
    DROP CONSTRAINT run_matches_heat_check,
    ADD CONSTRAINT run_matches_heat_check
        CHECK (heat IS NULL OR (cardinality(heat) IN (96, 6, 3) AND pitch IS NOT NULL))
        NOT VALID;
