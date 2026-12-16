-- The safety check-in before it is switched on (TASK-597 part A3, ADR-0463,
-- docs/DATABASE.md). Only additions: nothing existing is rewritten.

-- `ask_tries`: how many times «Are you OK?» was tried without leaving (a
-- phone with no push, Expo not answering); the round tries again, then asks
-- all the same. `alert_last_at`: the time of the last point at the warning,
-- kept from the first try so the letter is the same on every one.
-- `ok_mailed_at`: «… is OK» by email left (sent by the round, not kept in
-- memory, so a restart does not lose it), and `ok_tries` how many times it
-- was tried. The addresses the warning was written to have their
-- safety_checkin_contacts.told_at, as the people do (part A1b).
ALTER TABLE safety_checkins
    ADD COLUMN ask_tries smallint NOT NULL DEFAULT 0,
    ADD COLUMN alert_last_at timestamptz,
    ADD COLUMN ok_mailed_at timestamptz,
    ADD COLUMN ok_tries smallint NOT NULL DEFAULT 0;

-- What the round reads for «… is OK» by email still to send.
CREATE INDEX safety_checkins_ok_to_mail ON safety_checkins (ok_at)
    WHERE ok_at IS NOT NULL AND ok_mailed_at IS NULL;
