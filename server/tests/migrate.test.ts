import { readFile } from 'node:fs/promises';
import { afterAll, describe, expect, it } from 'vitest';
import { createPool } from '../src/database/pool.js';
import { migrate } from '../src/database/migrate.js';
import { TEST_DATABASE_URL, resetSchema } from './helpers.js';

const pool = createPool(TEST_DATABASE_URL);
afterAll(() => pool.end());

describe('migrations', () => {
  it('applies every migration once, then nothing', async () => {
    await resetSchema(pool);
    expect(await migrate(pool)).toEqual(['001_auth.sql', '002_guide_exam_photo.sql', '003_staff.sql', '004_curriculum.sql', '005_content.sql', '006_training_centre.sql', '007_settings.sql']);
    expect(await migrate(pool)).toEqual([]);
  });

  it('rejects a phone that is not +9779XXXXXXXX', async () => {
    await expect(
      pool.query(
        `INSERT INTO users (email, phone, password_hash, name, guide, grade, goal)
         VALUES ('a@b.co', '98123', 'x', 'Pema', 'gurung', 11, 'keep-up')`,
      ),
    ).rejects.toThrow(/users_phone_check/);
  });

  it('rejects a guide outside the four', async () => {
    await expect(
      pool.query(`INSERT INTO users (email, password_hash, name, guide, grade, goal) VALUES ('c@b.co', 'x', 'Pema', 'dhaka', 11, 'keep-up')`),
    ).rejects.toThrow(/users_guide_check/);
  });

  it('maps old avatars to guides and keeps their rows', async () => {
    await resetSchema(pool);
    await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    await pool.query(await readFile(new URL('../src/migrations/001_auth.sql', import.meta.url), 'utf8'));
    await pool.query("INSERT INTO schema_migrations (name) VALUES ('001_auth.sql')");
    await pool.query(`INSERT INTO users (email, password_hash, name, avatar, grade, daily_minutes, goal)
      VALUES ('old@b.co', 'x', 'Old', 'pangden', 9, 45, 'keep-up'), ('old2@b.co', 'x', 'Old', 'dhaka', 9, 15, 'keep-up')`);
    expect(await migrate(pool)).toEqual(['002_guide_exam_photo.sql', '003_staff.sql', '004_curriculum.sql', '005_content.sql', '006_training_centre.sql', '007_settings.sql']);
    const { rows } = await pool.query("SELECT email, guide, exam_date, exam_date_exact, photo FROM users ORDER BY email");
    expect(rows).toEqual([
      { email: 'old2@b.co', guide: 'bahun', exam_date: null, exam_date_exact: false, photo: null },
      { email: 'old@b.co', guide: 'gurung', exam_date: null, exam_date_exact: false, photo: null },
    ]);
  });

  it('links only one subject per grade to a student-app subject, even when names repeat', async () => {
    await resetSchema(pool);
    await pool.query('CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())');
    for (const f of ['001_auth.sql', '002_guide_exam_photo.sql', '003_staff.sql', '004_curriculum.sql']) {
      await pool.query(await readFile(new URL(`../src/migrations/${f}`, import.meta.url), 'utf8'));
      await pool.query('INSERT INTO schema_migrations (name) VALUES ($1)', [f]);
    }
    // an admin added a second Mathematics, and both social studies names, to Grade 10
    await pool.query(`INSERT INTO subjects (grade_id, name, name_ne, kind, position)
      SELECT grade_id, name, name_ne, kind, position + 100 FROM subjects WHERE name IN ('Mathematics', 'Social Studies')
        AND grade_id = (SELECT id FROM grades WHERE level = 10)`);
    await pool.query(`UPDATE subjects SET name = 'Social Studies and Life Skill' WHERE name = 'Social Studies' AND position > 100`);
    expect(await migrate(pool)).toEqual(['005_content.sql', '006_training_centre.sql', '007_settings.sql']);
    const { rows } = await pool.query(`SELECT s.name, s.app_key FROM subjects s JOIN grades g ON g.id = s.grade_id
      WHERE g.level = 10 AND s.name IN ('Mathematics', 'Social Studies', 'Social Studies and Life Skill') ORDER BY s.position`);
    expect(rows.map((r) => r.app_key)).toEqual(['maths', 'social', '', '']);
  });
});
