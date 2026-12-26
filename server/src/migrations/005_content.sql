-- 005_content.sql: what students learn from. Each topic is a level and each chapter has a final level;
-- both keep their content here as a draft (what editors are working on) and a published copy (what students see).
-- Also: uploaded files (media), each student's progress through levels, and which student-app subject a subject is.
-- Adds one column to subjects and creates new tables. Nothing is dropped or rewritten.

-- The student app names subjects by short ids ('maths', 'science'...), chosen at sign-up and kept in users.subjects.
-- This links a grade's subject to that id, so a student's mountain shows the subject the admin set up.
ALTER TABLE subjects ADD COLUMN app_key text NOT NULL DEFAULT '';
ALTER TABLE subjects ADD CONSTRAINT subjects_app_key_check CHECK (app_key ~ '^[A-Za-z]{0,20}$');
CREATE UNIQUE INDEX subjects_grade_app_key ON subjects (grade_id, app_key) WHERE app_key <> '' AND retired_at IS NULL;

-- Names can repeat within a grade (the admin panel allows it), so only the first subject for each id gets linked;
-- admins can link the others by hand.
WITH guess AS (
  SELECT id, grade_id, position, CASE name
    WHEN 'Nepali' THEN 'nepali'
    WHEN 'English' THEN 'english'
    WHEN 'Mathematics' THEN 'maths'
    WHEN 'Science and Technology' THEN 'science'
    WHEN 'Social Studies' THEN 'social'
    WHEN 'Social Studies and Life Skill' THEN 'social'
    WHEN 'Optional Mathematics' THEN 'optMaths'
    WHEN 'Computer Science' THEN 'computer'
    WHEN 'Economics' THEN 'economics'
    WHEN 'Physics' THEN 'physics'
    WHEN 'Chemistry' THEN 'chemistry'
    WHEN 'Biology' THEN 'biology'
    WHEN 'Business Studies' THEN 'business'
    WHEN 'Accounting' THEN 'accountancy'
    ELSE '' END AS key
  FROM subjects WHERE retired_at IS NULL
), first AS (
  SELECT DISTINCT ON (grade_id, key) id, key FROM guess WHERE key <> '' ORDER BY grade_id, key, position, id
)
UPDATE subjects s SET app_key = first.key FROM first WHERE s.id = first.id;

-- Uploaded images, videos and files. The bytes live in storage (a folder, or SeaweedFS / S3); this is the record.
CREATE TABLE media (
  id          uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  kind        text NOT NULL,
  filename    text NOT NULL,
  mime        text NOT NULL,
  size_bytes  bigint NOT NULL,
  storage_key text NOT NULL,
  uploaded_by uuid REFERENCES staff (id) ON DELETE SET NULL,
  created_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT media_kind_check     CHECK (kind IN ('image', 'video', 'file')),
  CONSTRAINT media_filename_check CHECK (char_length(filename) BETWEEN 1 AND 200),
  CONSTRAINT media_size_check     CHECK (size_bytes > 0),
  CONSTRAINT media_storage_key    UNIQUE (storage_key)
);

-- One row per level: a topic (its level) or a chapter (its final level). The documents are checked by the API.
CREATE TABLE level_content (
  node_id      uuid PRIMARY KEY REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  draft        jsonb NOT NULL,
  draft_by     uuid REFERENCES staff (id) ON DELETE SET NULL,
  draft_at     timestamptz NOT NULL DEFAULT now(),
  published    jsonb,
  published_by uuid REFERENCES staff (id) ON DELETE SET NULL,
  published_at timestamptz
);

-- A student's best result on each level they finished. Final levels count as passed at 70% or more.
CREATE TABLE level_progress (
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  node_id      uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  percent      smallint NOT NULL,
  stars        smallint NOT NULL,
  passed       boolean NOT NULL,
  completed_at timestamptz NOT NULL DEFAULT now(),
  updated_at   timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (user_id, node_id),
  CONSTRAINT level_progress_percent_check CHECK (percent BETWEEN 0 AND 100),
  CONSTRAINT level_progress_stars_check   CHECK (stars BETWEEN 0 AND 3)
);

CREATE TRIGGER level_progress_set_updated_at BEFORE UPDATE ON level_progress
  FOR EACH ROW EXECUTE FUNCTION set_updated_at();
