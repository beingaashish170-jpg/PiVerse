-- 006_training_centre.sql: splits learning from testing. The mountain (level_content) keeps questions only; each chapter
-- gets a Training Centre with three sessions: videos, concepts and techniques. Also: attempts and answers on the
-- mountain, and a ledger that awards XP for a level once.
--
-- Content already written is copied, never thrown away:
--   * every level's documents are kept as they were in level_content_archive;
--   * video blocks become video lessons; other reading blocks go to the chapter's Concepts, in the same order;
--   * drafts stay drafts, and only what students could already see arrives published;
--   * nothing is guessed to be a Technique. Blocks that might belong elsewhere are flagged in training_imports;
--   * student accounts, XP and level_progress are not touched.
-- Needs PostgreSQL 14 or newer (int4multirange).

-- ---- new tables

-- Each level's documents exactly as they were before this migration.
CREATE TABLE level_content_archive (
  node_id      uuid PRIMARY KEY REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  draft        jsonb NOT NULL,
  draft_by     uuid REFERENCES staff (id) ON DELETE SET NULL,
  draft_at     timestamptz NOT NULL,
  published    jsonb,
  published_by uuid REFERENCES staff (id) ON DELETE SET NULL,
  published_at timestamptz,
  archived_at  timestamptz NOT NULL DEFAULT now()
);

-- How a chapter's Training Centre works. No row: the defaults.
CREATE TABLE training_settings (
  chapter_id  uuid PRIMARY KEY REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  description text NOT NULL DEFAULT '',
  any_order   boolean NOT NULL DEFAULT true,  -- false: Videos, then Concepts, then Techniques
  updated_by  uuid REFERENCES staff (id) ON DELETE SET NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT training_settings_description_check CHECK (char_length(description) <= 600)
);

-- A chapter's Concepts and Techniques, each with a draft and a published copy like level_content. Checked by the API.
CREATE TABLE training_content (
  chapter_id   uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  session      text NOT NULL,
  draft        jsonb NOT NULL,
  draft_by     uuid REFERENCES staff (id) ON DELETE SET NULL,
  draft_at     timestamptz NOT NULL DEFAULT now(),
  published    jsonb,
  published_by uuid REFERENCES staff (id) ON DELETE SET NULL,
  published_at timestamptz,

  PRIMARY KEY (chapter_id, session),
  CONSTRAINT training_content_session_check CHECK (session IN ('concepts', 'techniques'))
);

-- A chapter's videos. The columns are the draft; `published` is the copy students see, with its place in the playlist.
CREATE TABLE video_lessons (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  chapter_id   uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  position     integer NOT NULL,
  title        text NOT NULL,
  description  text NOT NULL DEFAULT '',
  media_id     uuid REFERENCES media (id) ON DELETE RESTRICT,
  url          text,
  duration     integer,                    -- seconds, when known
  draft_by     uuid REFERENCES staff (id) ON DELETE SET NULL,
  draft_at     timestamptz NOT NULL DEFAULT now(),
  published    jsonb,
  published_by uuid REFERENCES staff (id) ON DELETE SET NULL,
  published_at timestamptz,
  archived_at  timestamptz,                -- archived, never deleted, so students' progress keeps its meaning
  created_at   timestamptz NOT NULL DEFAULT now(),

  CONSTRAINT video_lessons_title_check       CHECK (char_length(btrim(title)) BETWEEN 1 AND 160),
  CONSTRAINT video_lessons_description_check CHECK (char_length(description) <= 2000),
  CONSTRAINT video_lessons_source_check      CHECK (media_id IS NULL OR url IS NULL),
  CONSTRAINT video_lessons_duration_check    CHECK (duration BETWEEN 1 AND 86400),
  CONSTRAINT video_lessons_archived_check    CHECK (archived_at IS NULL OR published IS NULL)
);
CREATE INDEX video_lessons_chapter_idx ON video_lessons (chapter_id, position);

-- Where migrated content came from, and what an editor should look at. target_id: a video lesson's or a block's id.
CREATE TABLE training_imports (
  id           bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  chapter_id   uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  source_node  uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  source_block text NOT NULL,
  version      text NOT NULL,
  target       text NOT NULL,
  target_id    text NOT NULL,
  review_note  text,                       -- why a person should check where this belongs; NULL: it was clear
  reviewed_by  uuid REFERENCES staff (id) ON DELETE SET NULL,
  reviewed_at  timestamptz,

  CONSTRAINT training_imports_source_key    UNIQUE (source_node, source_block, version),
  CONSTRAINT training_imports_version_check CHECK (version IN ('draft', 'published')),
  CONSTRAINT training_imports_target_check  CHECK (target IN ('videos', 'concepts'))
);
CREATE INDEX training_imports_review_idx ON training_imports (chapter_id) WHERE review_note IS NOT NULL AND reviewed_at IS NULL;

-- How much of each video a student has really watched. `watched` holds the seconds seen, so skipping ahead doesn't count.
CREATE TABLE video_progress (
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  video_id     uuid NOT NULL REFERENCES video_lessons (id) ON DELETE RESTRICT,
  position     integer NOT NULL DEFAULT 0, -- where to resume, in seconds
  watched      int4multirange NOT NULL DEFAULT '{}',
  duration     integer,                    -- as the player reported it
  completed_at timestamptz,
  completed_by text,                       -- 'watched', or 'marked' by the student (links the player can't follow)
  updated_at   timestamptz NOT NULL DEFAULT now(),

  PRIMARY KEY (user_id, video_id),
  CONSTRAINT video_progress_position_check CHECK (position BETWEEN 0 AND 86400),
  CONSTRAINT video_progress_done_check     CHECK ((completed_at IS NULL) = (completed_by IS NULL)),
  CONSTRAINT video_progress_by_check       CHECK (completed_by IN ('watched', 'marked'))
);

-- A student's visits to a chapter's sessions, and when each was finished.
CREATE TABLE session_progress (
  user_id         uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  chapter_id      uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  session         text NOT NULL,
  first_opened_at timestamptz NOT NULL DEFAULT now(),
  last_opened_at  timestamptz NOT NULL DEFAULT now(),
  completed_at    timestamptz,

  PRIMARY KEY (user_id, chapter_id, session),
  CONSTRAINT session_progress_session_check CHECK (session IN ('videos', 'concepts', 'techniques'))
);

-- When a student finished every session a chapter had. It stays when more is added later.
CREATE TABLE chapter_preparation (
  user_id     uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  chapter_id  uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  prepared_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, chapter_id)
);

-- Every go at a mountain level. submitted_at NULL: still under way, at most one per student and level.
CREATE TABLE assessment_attempts (
  id           uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id      uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  node_id      uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  started_at   timestamptz NOT NULL DEFAULT now(),
  submitted_at timestamptz,
  earned       integer,
  possible     integer,
  percent      smallint,
  stars        smallint,
  passed       boolean,
  xp_awarded   integer NOT NULL DEFAULT 0,

  CONSTRAINT assessment_attempts_done_check CHECK ((submitted_at IS NULL) = (percent IS NULL) AND (submitted_at IS NULL) = (passed IS NULL))
);
CREATE UNIQUE INDEX assessment_attempts_open_key ON assessment_attempts (user_id, node_id) WHERE submitted_at IS NULL;
CREATE INDEX assessment_attempts_history_idx ON assessment_attempts (user_id, node_id, submitted_at DESC);

CREATE TABLE assessment_answers (
  attempt_id  uuid NOT NULL REFERENCES assessment_attempts (id) ON DELETE CASCADE,
  question_id text NOT NULL,
  answer      jsonb NOT NULL,
  correct     boolean,                     -- NULL until marked, and for written answers
  earned      integer,
  answered_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (attempt_id, question_id)
);

-- XP a student was given. One row per student and level, so a retake or a double click can never award it twice.
CREATE TABLE xp_awards (
  user_id    uuid NOT NULL REFERENCES users (id) ON DELETE CASCADE,
  node_id    uuid NOT NULL REFERENCES curriculum_nodes (id) ON DELETE RESTRICT,
  attempt_id uuid REFERENCES assessment_attempts (id) ON DELETE SET NULL,
  xp         integer NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (user_id, node_id),
  CONSTRAINT xp_awards_xp_check CHECK (xp > 0)
);

-- ---- moving what is already written

INSERT INTO level_content_archive (node_id, draft, draft_by, draft_at, published, published_by, published_at)
SELECT node_id, draft, draft_by, draft_at, published, published_by, published_at FROM level_content;

-- Every teaching block of every level, both versions, in reading order: topics in curriculum order, then the final level.
-- new_id is the same in both versions, so a published block and its draft stay the same block.
CREATE TEMP TABLE moved ON COMMIT DROP AS
SELECT n.id AS node_id, CASE n.kind WHEN 'chapter' THEN n.id ELSE n.parent_id END AS chapter_id,
  CASE n.kind WHEN 'chapter' THEN 'Final level' ELSE n.title END AS level_title,
  (n.kind = 'chapter') AS final, n.position AS level_position, n.created_at AS level_created, v.version, b.ord, b.block,
  b.block ->> 'type' AS type, 'm' || md5(n.id::text || ':' || (b.block ->> 'id')) AS new_id,
  lead(b.block ->> 'type') OVER (PARTITION BY n.id, v.version ORDER BY b.ord) AS next_type,
  v.staff, v.at
FROM level_content c
JOIN curriculum_nodes n ON n.id = c.node_id
CROSS JOIN LATERAL (VALUES ('draft', c.draft, c.draft_by, c.draft_at), ('published', c.published, c.published_by, c.published_at)) v (version, doc, staff, at)
CROSS JOIN LATERAL jsonb_array_elements(v.doc -> 'blocks') WITH ORDINALITY b (block, ord)
WHERE v.doc IS NOT NULL
  AND (v.version = 'draft' OR n.retired_at IS NULL); -- students never saw a retired topic, so it must not arrive published

-- Videos: one lesson per video block. The draft gives the working copy; a block only students still see keeps its published copy.
CREATE TEMP TABLE lessons ON COMMIT DROP AS
SELECT gen_random_uuid() AS id, x.*, row_number() OVER (PARTITION BY chapter_id ORDER BY final, level_position, level_created, node_id, ord) AS place
FROM (SELECT DISTINCT ON (node_id, new_id) * FROM moved WHERE type = 'video' ORDER BY node_id, new_id, version) x; -- 'draft' sorts first

INSERT INTO video_lessons (id, chapter_id, position, title, media_id, url, draft_by, draft_at, published, published_by, published_at)
SELECT l.id, l.chapter_id, l.place,
  left(COALESCE(NULLIF(btrim(l.block ->> 'caption'), ''), l.level_title), 160),
  m.id, CASE WHEN m.id IS NULL THEN l.block ->> 'url' END, l.staff, l.at,
  -- published only when it has something to play
  CASE WHEN pm.id IS NOT NULL OR p.block ->> 'url' IS NOT NULL THEN jsonb_build_object(
    'title', left(COALESCE(NULLIF(btrim(p.block ->> 'caption'), ''), p.level_title), 160), 'description', '',
    'mediaId', pm.id, 'url', CASE WHEN pm.id IS NULL THEN p.block ->> 'url' END, 'duration', NULL, 'position', l.place) END,
  CASE WHEN pm.id IS NOT NULL OR p.block ->> 'url' IS NOT NULL THEN p.staff END,
  CASE WHEN pm.id IS NOT NULL OR p.block ->> 'url' IS NOT NULL THEN p.at END
FROM lessons l
LEFT JOIN media m ON m.id::text = l.block ->> 'mediaId'
LEFT JOIN moved p ON p.node_id = l.node_id AND p.new_id = l.new_id AND p.version = 'published' AND p.type = 'video'
LEFT JOIN media pm ON pm.id::text = p.block ->> 'mediaId';

-- Concepts: each level's reading under a heading with the level's title, every block unchanged but for its id.
INSERT INTO training_content (chapter_id, session, draft, draft_by, draft_at, published, published_by, published_at)
SELECT chapter_id, 'concepts',
  jsonb_build_object('blocks', COALESCE(jsonb_agg(block ORDER BY final, level_position, level_created, node_id, ord) FILTER (WHERE version = 'draft'), '[]')),
  (array_agg(staff ORDER BY at DESC NULLS LAST) FILTER (WHERE version = 'draft'))[1], COALESCE(max(at) FILTER (WHERE version = 'draft'), now()),
  CASE WHEN bool_or(version = 'published')
    THEN jsonb_build_object('blocks', jsonb_agg(block ORDER BY final, level_position, level_created, node_id, ord) FILTER (WHERE version = 'published')) END,
  (array_agg(staff ORDER BY at DESC NULLS LAST) FILTER (WHERE version = 'published'))[1], max(at) FILTER (WHERE version = 'published')
FROM (
  SELECT chapter_id, node_id, final, level_position, level_created, version, ord, staff, at, block || jsonb_build_object('id', new_id) AS block
  FROM moved WHERE type NOT IN ('video', 'question')
  UNION ALL
  SELECT DISTINCT ON (node_id, version) chapter_id, node_id, final, level_position, level_created, version, 0, staff, at,
    jsonb_build_object('id', 'h' || md5(node_id::text), 'type', 'heading', 'level', 1, 'text', level_title)
  FROM moved WHERE type NOT IN ('video', 'question')
) reading
GROUP BY chapter_id;

INSERT INTO training_imports (chapter_id, source_node, source_block, version, target, target_id, review_note)
SELECT m.chapter_id, m.node_id, m.block ->> 'id', m.version,
  CASE m.type WHEN 'video' THEN 'videos' ELSE 'concepts' END, COALESCE(l.id::text, m.new_id),
  CASE
    WHEN m.type = 'video' THEN NULL
    WHEN m.next_type = 'question' AND m.type <> 'heading' THEN 'This came right before a question. If the question needs it, add it to the question’s text on the mountain.'
    WHEN m.type = 'example' THEN 'A worked example. If it teaches how to solve a kind of problem, move it to Techniques.'
    WHEN m.type = 'note' AND m.block ->> 'tone' IN ('tip', 'warning') THEN 'A tip or a warning. If it is about solving problems or exams, move it to Techniques.'
  END
FROM moved m LEFT JOIN lessons l ON l.node_id = m.node_id AND l.new_id = m.new_id
WHERE m.type <> 'question';

-- The mountain keeps its questions, in order. A level with no published question has nothing to assess, so it goes back
-- to "coming soon"; its old documents stay in the archive.
UPDATE level_content c SET
  draft = jsonb_build_object('blocks', COALESCE((SELECT jsonb_agg(b.block ORDER BY b.ord) FROM jsonb_array_elements(c.draft -> 'blocks') WITH ORDINALITY b (block, ord)
    WHERE b.block ->> 'type' = 'question'), '[]')),
  published = (SELECT jsonb_build_object('blocks', jsonb_agg(b.block ORDER BY b.ord)) FROM jsonb_array_elements(c.published -> 'blocks') WITH ORDINALITY b (block, ord)
    WHERE b.block ->> 'type' = 'question' HAVING count(*) > 0);
UPDATE level_content SET published_by = NULL, published_at = NULL WHERE published IS NULL;
