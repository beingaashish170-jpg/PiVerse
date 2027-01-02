-- What a student chose in the office: how they are dressed, sound, motion, reading and who may see them on the board.
-- Only what differs from the usual is kept; validators/authSchemas.ts says what may be in it.
ALTER TABLE users ADD COLUMN settings jsonb NOT NULL DEFAULT '{}';
ALTER TABLE users ADD CONSTRAINT users_settings_check CHECK (jsonb_typeof(settings) = 'object' AND octet_length(settings::text) <= 2000);
