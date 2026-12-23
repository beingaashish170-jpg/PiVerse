-- Guides replace avatars, an exam date replaces the daily-minutes question, and students may add a photo.

-- the four guides (PI Daju / PI Didi); existing avatars map to the closest one
ALTER TABLE users ADD COLUMN guide text;
UPDATE users SET guide = CASE avatar WHEN 'pangden' THEN 'gurung' WHEN 'dhaka' THEN 'bahun' WHEN 'uniform' THEN 'newar' ELSE 'madhesi' END;
ALTER TABLE users ALTER COLUMN guide SET NOT NULL;
ALTER TABLE users ADD CONSTRAINT users_guide_check CHECK (guide IN ('gurung', 'bahun', 'newar', 'madhesi'));
ALTER TABLE users DROP COLUMN avatar;

-- when the student's board or final exam is; exact = they entered the date, not "about N months"
ALTER TABLE users ADD COLUMN exam_date date;
ALTER TABLE users ADD COLUMN exam_date_exact boolean NOT NULL DEFAULT false;

-- no longer asked at sign-up; kept for the daily goal on Home
ALTER TABLE users ALTER COLUMN daily_minutes SET DEFAULT 30;

-- a small square JPEG, resized in the browser before upload
ALTER TABLE users ADD COLUMN photo bytea;
ALTER TABLE users ADD CONSTRAINT users_photo_check CHECK (photo IS NULL OR octet_length(photo) <= 65536);
