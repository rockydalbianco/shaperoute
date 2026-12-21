-- The safety check-in: a contact accepts once (TASK-597 part A4, ADR-0463,
-- the user's choice of 2026-12-12; docs/DATABASE.md). Only additions.

-- `accepted_at`: the contact said yes, in the app (a person on MuW) or from
-- the link of the «… added you» email (an address). Until then it is
-- pending: it cannot be chosen and is never warned. `declined_at`: a person
-- said no; the row stays so the owner cannot ask again, and the owner no
-- longer sees it.
ALTER TABLE safety_contacts
    ADD COLUMN accepted_at timestamptz,
    ADD COLUMN declined_at timestamptz;

-- The requests a person on MuW has to answer.
CREATE INDEX safety_contacts_pending ON safety_contacts (contact_user_id)
    WHERE contact_user_id IS NOT NULL AND accepted_at IS NULL
    AND declined_at IS NULL;

-- `ok_by`: what ended a warning, «I'm OK» or «I've arrived» (the contacts
-- read a text of its own). `ok_tried_at`: the last try of «… is OK» by
-- email, so the tries are spread over an hour.
ALTER TABLE safety_checkins
    ADD COLUMN ok_by text CHECK (ok_by IN ('ok', 'arrived')),
    ADD COLUMN ok_tried_at timestamptz;
