-- An index on every foreign key column that had none (TASK-573 part A,
-- ADR-0450). A migration already in main is never edited: write the next one.

-- Deleting a row makes PostgreSQL find the rows that point at it, to
-- delete or empty them: without an index on the pointing column that is a
-- read of the whole table, once per deleted row. The two that mattered:
-- game_unlocks.run_id and game_personal.run_id, read in full for every run
-- deleted, so DELETE /me paid two full reads per run of the account. The
-- others are read once per post, comment or account deleted.
-- tests/test_schema_keys.py now fails on any foreign key left without one.
--
-- Plain CREATE INDEX, not CONCURRENTLY: a migration is one transaction. It
-- holds back writes to each table while its index is built, a few
-- milliseconds at these sizes, at the API's start after the deploy.
-- The nullable columns get partial indexes: a row with no parent is never
-- looked for. Back: DROP INDEX of each, in a next migration.

-- Read for each run deleted.
CREATE INDEX game_unlocks_run_id_idx ON game_unlocks (run_id)
    WHERE run_id IS NOT NULL;
CREATE INDEX game_personal_run_id_idx ON game_personal (run_id)
    WHERE run_id IS NOT NULL;

-- Read for each post or comment deleted.
CREATE INDEX planned_lives_post_id_idx ON planned_lives (post_id)
    WHERE post_id IS NOT NULL;
CREATE INDEX email_notices_drawing_id_idx ON email_notices (drawing_id)
    WHERE drawing_id IS NOT NULL;
CREATE INDEX email_notices_comment_id_idx ON email_notices (comment_id)
    WHERE comment_id IS NOT NULL;

-- Read for each team challenge or ski resort deleted.
CREATE INDEX game_unlocks_challenge_id_idx ON game_unlocks (challenge_id)
    WHERE challenge_id IS NOT NULL;
CREATE INDEX resort_follows_resort_id_idx ON resort_follows (resort_id);

-- Read for each account deleted.
CREATE INDEX conversation_members_other_id_idx ON conversation_members (other_id);
CREATE INDEX group_invites_invited_by_idx ON group_invites (invited_by);
CREATE INDEX game_teams_owner_id_idx ON game_teams (owner_id)
    WHERE owner_id IS NOT NULL;
CREATE INDEX game_challenges_created_by_idx ON game_challenges (created_by)
    WHERE created_by IS NOT NULL;
CREATE INDEX game_contributions_user_id_idx ON game_contributions (user_id);
-- contest_entries_user_idx is (contest_id, user_id): no use without the contest.
CREATE INDEX contest_entries_user_id_idx ON contest_entries (user_id);
