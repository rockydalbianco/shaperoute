-- The chat of a group (TASK-495 part E, ADR-0402 precisazione E,
-- docs/GRUPPI.md §15, docs/DATABASE.md).
-- A migration already in main is never edited: write the next one.
--
-- Tables of its own next to the private messages (0033), which are made
-- for two people: the chat of a group follows the rules of the group
-- (group_chat.py). Nothing is rewritten: new tables, and new columns
-- without a default.

-- One message of a group's chat. Deleting the group, or the account of who
-- wrote it, deletes it. `hidden_at`: hidden from a report's email
-- (TASK-291), seen only by who wrote it.
CREATE TABLE group_messages (
    id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
    group_id uuid NOT NULL REFERENCES groups (id) ON DELETE CASCADE,
    sender_id bigint NOT NULL REFERENCES users (id) ON DELETE CASCADE,
    -- Empty only with a photo; the API keeps it within 1000 characters.
    text text NOT NULL DEFAULT '' CHECK (length(text) <= 1000),
    attachment text CHECK (attachment IN ('photo')),
    created_at timestamptz NOT NULL,
    hidden_at timestamptz,
    CHECK (text <> '' OR attachment IS NOT NULL)
);
-- A page of a chat, the latest first; and what is new after a place.
CREATE INDEX group_messages_of_group
    ON group_messages (group_id, created_at, id);
-- An account's messages, for its account deleted.
CREATE INDEX group_messages_of_sender ON group_messages (sender_id);

-- Up to when a member read its group's chat: what is new is after it.
ALTER TABLE group_members ADD COLUMN chat_read_at timestamptz;
-- When the member was last told of the chat by push: at most one every
-- 5 minutes while it has not read since (the user's choice E3).
ALTER TABLE group_members ADD COLUMN chat_pushed_at timestamptz;

-- A photo of the chat of a group: the same uploads as the private messages
-- (POST /me/message-media), kept by a message of one or the other.
ALTER TABLE message_media ADD COLUMN group_message_id uuid
    UNIQUE REFERENCES group_messages (id) ON DELETE CASCADE;
ALTER TABLE message_media ADD CONSTRAINT message_media_one_message
    CHECK (message_id IS NULL OR group_message_id IS NULL);

-- A message of a group's chat is reported as `group_message`.
ALTER TABLE reports DROP CONSTRAINT reports_kind_check;
ALTER TABLE reports ADD CONSTRAINT reports_kind_check
    CHECK (kind IN ('drawing', 'comment', 'user', 'group_run', 'message',
        'outfit_tag', 'gear', 'group', 'group_message'));
