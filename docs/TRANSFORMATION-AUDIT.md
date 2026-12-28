# Audit: splitting learning from testing

Written before the change, from the `main` branch at `09f1f9e` with a clean working tree. It was read from GitHub: a copy with local changes that weren't pushed may differ.

## What was there

- Three apps with their own lockfiles: `server` (Express 5, TypeScript, PostgreSQL), `client` (React 19, Vite, plain CSS) and `admin` (React 19, Vite, plain CSS).
- The server is layered: routes, controllers (Zod), services (rules, transactions, audit), repositories (all SQL).
- Curriculum is one tree in PostgreSQL: grade, subject, unit, chapter, topic. A topic is a level; each chapter has a final level.
- A level was one document (`level_content`) with a draft and a published copy, holding videos, reading and questions together. Students met it as Watch, Read and Quiz tabs.
- The driver handed out subject tickets that led straight to `/piverse/climb/:subject`.

## Reused

Bus scene, camera and driver; ticket fan (now the passes at the gateway); mountain, camps and trail; `QuizRunner` and the server's marking; `LevelContent`, `RichText`, `MathText`; the media library, block editor, converter and preview; accounts, roles and audit log.

## Changed

| Part | Change |
|---|---|
| Level | Questions only, with difficulty, pass mark, XP and order |
| Level page | `LevelPlayer` and `WatchPanel` replaced by `AssessmentPlayer` |
| Driver | Two destinations in place of tickets |
| Admin level editor | Lesson blocks removed; level settings added |

## Added

Training Centre pages and API, mountain gateway, chapter manager in the admin panel, `006_training_centre.sql`.

## Risks, and what was done

| Risk | Answer |
|---|---|
| Losing lessons when levels are split | Every document is archived unchanged first, and each moved block keeps a record of its source |
| Showing drafts to students | Only what was published arrives published |
| Guessing that something is a Technique | Nothing is guessed: examples, tips, warnings and blocks right before a question are flagged for an editor |
| Levels that had no questions | They go back to "coming soon"; their lessons are in the Training Centre |
| Students' progress | `users.xp`, `level_progress` and accounts are untouched; passed levels stay passed |
| XP given twice | One row per student and level in `xp_awards`, written in the same transaction as the score |

Students who passed a level before this change get that level's XP the first time they pass it again, because no XP was ever recorded for it.
