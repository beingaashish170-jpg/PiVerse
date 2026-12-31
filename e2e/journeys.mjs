/**
 * End-to-end check of both journeys from the bus, in a real browser against running apps (npm run dev, dev mail mode):
 * Direct Trek (bus, driver, gateway, mountain, camp, level, result, next level) and the Training Centre (bus, driver,
 * grade, subject, chapter, videos, concepts, techniques, prepared), with the editors' side that fills them.
 *   npm i --no-save playwright && npx playwright install chromium     (and ffmpeg on the PATH, for a test video)
 *   E2E_DB_URL=postgresql://piverse_app:PASS@localhost:5432/piverse_e2e node e2e/journeys.mjs
 * Use a throwaway database: the test signs people up and publishes made-up lessons. Raise RATE_LIMIT_AUTH and
 * RATE_LIMIT_SENSITIVE on that server. E2E_SHOTS=dir keeps screenshots. E2E_WORLD=3d walks the same journeys through the
 * 3D valley (a browser without a graphics chip gets the light pages otherwise); drawn by the processor, it is slow.
 */
import { execFileSync } from 'node:child_process';
import { mkdirSync, readdirSync, readFileSync, statSync } from 'node:fs';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const { chromium, devices, request } = createRequire(import.meta.url)('playwright');
const APP = process.env.E2E_APP ?? 'http://localhost:5173';
const ADMIN = process.env.E2E_ADMIN ?? 'http://localhost:5174';
const API = process.env.E2E_API ?? 'http://localhost:4000';
const DB = process.env.E2E_DB_URL;
const SERVER = join(import.meta.dirname, '../server');
const SHOTS = process.env.E2E_SHOTS;
const IN3D = process.env.E2E_WORLD === '3d';
const slow = (ms) => (IN3D ? ms * 4 : ms);
if (!DB || !/e2e|test/.test(DB)) throw new Error('E2E_DB_URL must name a throwaway database (its name contains e2e or test).');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });

const results = [];
const ok = (name, pass, more = '') => { results.push(Boolean(pass)); console.log(`${pass ? 'PASS' : 'FAIL'} ${Math.round(performance.now() / 1000)}s ${name}${pass ? '' : ` ${more}`}`); };
const psql = (q) => execFileSync('psql', [DB, '-Atc', q], { encoding: 'utf8' }).trim();
const run = Date.now().toString(36); // every run signs up new people, so it can be repeated on one database
const shot = async (page, name, full = false) => { if (SHOTS) await page.screenshot({ path: join(SHOTS, `${name}.png`), fullPage: full }); };

/** A signed-in API client: keeps its cookies and sends the CSRF header. */
async function client(origin, prefix) {
  const ctx = await request.newContext({ baseURL: API, extraHTTPHeaders: { Origin: origin } });
  const { csrfToken } = await (await ctx.get(`${prefix}/csrf`)).json();
  const call = async (method, url, data) => {
    const r = await ctx.fetch(url, { method, data, headers: { 'X-CSRF-Token': csrfToken } });
    const body = await r.json().catch(() => null);
    return { status: r.status(), body };
  };
  const must = async (...a) => { const r = await call(...a); if (r.status >= 300) throw new Error(`${a[0]} ${a[1]} answered ${r.status}: ${JSON.stringify(r.body)}`); return r.body; };
  return { ctx, call, must, csrfToken };
}
const mailCode = (to) => {
  const dir = join(SERVER, '.dev-mail');
  const file = readdirSync(dir).filter((f) => f.endsWith('.txt') && f.includes(to.replace(/[^\w.@-]/g, '_'))).sort((a, b) => statSync(join(dir, a)).mtimeMs - statSync(join(dir, b)).mtimeMs).at(-1);
  return /\b(\d{6})\b/.exec(readFileSync(join(dir, file), 'utf8').split('\n\n').slice(1).join('\n'))[1];
};
async function student(name, grade, subjects = ['maths', 'science']) {
  const c = await client(APP, '/auth'), email = `${name.split(' ')[0].toLowerCase()}-${run}@example.com`;
  await c.must('POST', '/auth/signup', { name, email, password: 'chiya2083', profile: { guide: 'gurung', grade, ...(grade > 10 && { stream: 'science' }), subjects, examDate: new Date(Date.now() + 90 * 864e5).toISOString().slice(0, 10), examDateExact: false, goal: 'keep-up' } });
  await c.must('POST', '/auth/verify-email', { email, code: mailCode(email) });
  return c;
}
async function staff(role, by) {
  const email = `${role}-${run}@example.com`;
  const link = by ? (await by.must('POST', '/admin/team/invites', { email, role })).link
    : /(http\S+)/.exec(execFileSync('npm', ['run', '-s', 'admin:invite', '--', email], { cwd: SERVER, encoding: 'utf8', env: { ...process.env, DATABASE_URL: DB } }))[1];
  const c = await client(ADMIN, '/admin/auth');
  await c.must('POST', '/admin/auth/invite/accept', { token: new URL(link).hash.replace(/^#(token=)?/, ''), name: `${role} Rai`, password: 'chiya2083' });
  return c;
}

// ---- the editors fill a chapter
const boss = await staff('admin');
const editor = await staff('editor', boss), reviewer = await staff('reviewer', boss);
const id = (title, kind = 'chapter') => psql(`select n.id from curriculum_nodes n join subjects s on s.id = n.subject_id where s.app_key = 'maths' and n.title = '${title}' and n.kind = '${kind}' limit 1`);
const sets = id('Sets'), interest = id('Compound Interest'), growth = id('Growth and Depreciation');
const topics = psql(`select id from curriculum_nodes where parent_id = '${sets}' and kind = 'topic' and retired_at is null order by position`).split('\n');
const q = (qid, question) => ({ id: qid, type: 'question', question: { marks: 1, explanation: '', ...question } });
const publishLevel = async (node, blocks, settings) => {
  await editor.must('PUT', `/admin/content/${node}`, { doc: { blocks, settings: { difficulty: 'medium', passPercent: 0, xp: 20, needsPrevious: true, ...settings } }, draftAt: (await editor.must('GET', `/admin/content/${node}`)).draftAt });
  await reviewer.must('POST', `/admin/content/${node}/publish`, { draftAt: (await reviewer.must('GET', `/admin/content/${node}`)).draftAt });
};
const quiz = [
  q('a', { kind: 'choice', prompt: 'If n(A) = 5, n(B) = 4 and `n(A nn B) = 2`, what is `n(A uu B)`?', options: ['7', '9', '11'], correct: [0], explanation: '5 + 4 − 2 = 7: the two shared members are counted once.' }),
  q('b', { kind: 'multi', prompt: 'Which of these are sets?', options: ['Prime numbers below 10', 'Tall people', 'Months of the year'], correct: [0, 2], explanation: '“Tall” isn’t well defined.' }),
  q('c', { kind: 'truefalse', prompt: 'खाली समूह हरेक समूहको उपसमूह हो।', correct: true }),
  q('d', { kind: 'short', prompt: 'How many subsets does {a, b, c} have?', accepted: ['8', 'eight'] }),
  q('e', { kind: 'written', prompt: 'Explain why we subtract `n(A nn B)`.', model: 'Those members are in both sets, so adding counts them twice.' }),
];
await publishLevel(topics[0], quiz, { difficulty: 'easy', passPercent: 50, xp: 20 });
for (const t of topics.slice(1)) await publishLevel(t, quiz.slice(0, 3), { difficulty: 'hard', passPercent: 50, xp: 30 });
await publishLevel(sets, quiz, { difficulty: 'advanced', passPercent: 70, xp: 60 });

const clip = join(tmpdir(), 'piverse-e2e.webm');
execFileSync('ffmpeg', ['-y', '-loglevel', 'error', '-f', 'lavfi', '-i', 'testsrc=size=640x360:rate=15:duration=12', '-c:v', 'libvpx', '-b:v', '300k', clip]);
const up = await editor.ctx.post(`/admin/media?name=sets.webm`, { data: readFileSync(clip), headers: { 'X-CSRF-Token': editor.csrfToken, 'Content-Type': 'video/webm' } });
const media = (await up.json()).media;
const addVideo = async (chapter, title, src, description = '') => {
  const t = await editor.must('POST', `/admin/training/${chapter}/videos`, { title, description, mediaId: null, url: null, duration: null, ...src });
  const v = t.videos.find((x) => x.title === title);
  await reviewer.must('POST', `/admin/videos/${v.id}/publish`, { published: true, draftAt: v.draftAt });
};
await addVideo(sets, 'What a Venn diagram shows', { mediaId: media.id, duration: 12 }, 'Two overlapping circles, and what each region means.');
await addVideo(sets, 'Cardinality of the union of two sets, worked slowly from the beginning', { url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ', duration: 332 }, 'The formula, and why we take away the overlap.');
const write = async (chapter, session, doc) => {
  await editor.must('PUT', `/admin/training/${chapter}/${session}`, { doc, draftAt: (await editor.must('GET', `/admin/training/${chapter}/${session}`)).draftAt });
  await reviewer.must('POST', `/admin/training/${chapter}/${session}/publish`, { published: true, draftAt: (await reviewer.must('GET', `/admin/training/${chapter}/${session}`)).draftAt });
};
const para = 'A set is a **well-defined** collection of objects. Every object is either in the set or not in it, and we can always tell which.';
await write(sets, 'concepts', { blocks: [
  { id: 'c1', type: 'heading', level: 1, text: 'What a set is' }, { id: 'c2', type: 'text', text: `${para}\n\n${para}` },
  { id: 'c3', type: 'definition', term: 'Union', text: 'Everything in `A` or in `B`, written `A uu B`.' },
  { id: 'c4', type: 'formula', text: 'n(A uu B) = n(A) + n(B) - n(A nn B)', caption: 'Union of two sets' },
  { id: 'c5', type: 'heading', level: 2, text: 'संकेतहरू र तिनको अर्थ' }, { id: 'c6', type: 'text', text: 'समूहका सदस्यहरूलाई मझौला कोष्ठभित्र लेखिन्छ।' },
  { id: 'c7', type: 'table', caption: 'Signs you will meet', rows: [['Sign', 'Meaning', 'Example', 'Read as'], ['`in`', 'belongs to', '`3 in A`', 'three is a member of A'], ['`sub`', 'proper subset', '`B sub A`', 'B is inside A']] },
  { id: 'c8', type: 'note', tone: 'remember', text: 'The empty set is a subset of every set.' }, { id: 'c9', type: 'heading', level: 1, text: 'Counting members' },
  { id: 'c10', type: 'example', title: 'A class of 40', text: '25 like tea and 20 like coffee; 10 like both. `25 + 20 - 10 = 35` like at least one.' }, { id: 'c11', type: 'text', text: para },
] });
await write(sets, 'techniques', { techniques: [
  { id: 't1', title: 'Fill the middle of the Venn diagram first', when: 'the question gives you “both”', blocks: [{ id: 's1', type: 'steps', title: '', steps: ['Write `n(A nn B)` in the overlap.', 'Take it away from each circle’s total.', 'Add the regions and check against the total.'] }, { id: 's2', type: 'note', tone: 'mistake', text: 'Writing the full 25 in the “tea only” region.' }, { id: 's3', type: 'note', tone: 'shortcut', text: 'At least one = total − none.' }] },
  { id: 't2', title: 'Work backwards from “none”', when: 'you know how many are outside both sets', blocks: [{ id: 's4', type: 'text', text: 'Start from the universal set and remove the outsiders.' }, { id: 's5', type: 'note', tone: 'exam', text: 'Write the formula first: it earns a mark on its own.' }] },
] });
await boss.must('PUT', `/admin/training/${sets}/settings`, { description: 'Groups of things, how to picture them, and how to count them without counting anyone twice.', anyOrder: false });
await write(interest, 'concepts', { blocks: [{ id: 'i1', type: 'text', text: 'Interest on interest.' }] }); // one session only
ok('editors can’t publish, reviewers can’t write', (await editor.call('POST', `/admin/training/${sets}/concepts/publish`, { published: true })).status === 403 && (await reviewer.call('POST', `/admin/training/${sets}/videos`, { title: 'x', url: 'https://youtu.be/dQw4w9WgXcQ' })).status === 403);

// ---- students
const browser = await chromium.launch(IN3D ? { args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] } : {});
const errors = [];
const open = async (who, opts = {}) => {
  const ctx = await browser.newContext({ viewport: { width: 1280, height: 800 }, storageState: await who.ctx.storageState(), ...opts });
  await ctx.route(/youtube|ytimg/, (r) => r.abort()); // no network in the test: its player is covered by the button
  if (IN3D) await ctx.addInitScript(() => localStorage.setItem('piverse:world', '3d'));
  ctx.setDefaultTimeout(IN3D ? 25000 : 8000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
  return page;
};
// the bus rocks, so the driver never holds still for a mouse: the keyboard reaches him
const callDriver = async (page) => { const d = page.locator('[data-place=tickets]'); await d.focus(); await page.keyboard.press('Enter'); };
const wide = (page) => page.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
const step = async (name, fn) => { try { await fn(); } catch (e) { ok(name, false, String(e).split('\n').slice(0, 6).join(' | ')); } };
const pema = await student('Pema Sherpa', 10), tashi = await student('Tashi Gurung', 10);

/** Answers the five questions of a topic level, where every answer is marked before the next question. */
async function climb(p, right) {
  const act = p.locator('.qz-card .qz-acts .btn').first();
  const both = async () => { await act.click(); await p.locator('.qz-r').waitFor(); await act.click(); await p.waitForTimeout(350); };
  await p.locator('.qz-opt').nth(right ? 0 : 1).click(); await both();
  if (right) { await p.locator('.qz-opt').nth(0).click(); await p.locator('.qz-opt').nth(2).click(); } else await p.locator('.qz-opt').nth(1).click();
  await both();
  await p.locator('.qz-opt').nth(right ? 0 : 1).click(); await both();
  if (await p.locator('.qz-input').count()) {
    await p.locator('.qz-input').fill(right ? 'Eight' : '6'); await both();
    await p.locator('.qz-input').fill('They are in both.'); await both();
  }
  await p.getByRole('button', { name: 'Finish level' }).click();
}
const trek = step('Direct Trek', async () => {
  const page = await open(tashi);
  await page.goto(`${APP}/piverse`);
  await page.waitForTimeout(600);
  await callDriver(page);
  await page.locator('.db.is-trek').press('Enter');
  await page.locator('.ride-skip').click({ timeout: slow(6000) });
  await page.waitForURL('**/piverse/trek');
  await page.locator('.tk').first().waitFor(); await page.waitForTimeout(1200);
  await shot(page, '20-gateway');
  await page.getByRole('button', { name: /Math/i }).press('Enter');
  await page.waitForURL('**/piverse/climb/maths', { timeout: slow(6000) });
  await page.waitForTimeout(3500); await shot(page, '21-mountain');
  await page.goto(`${APP}/piverse/climb/maths/camp/${sets}`);
  await page.locator('.cp-row').first().waitFor(); await page.waitForTimeout(1200);
  await shot(page, '22-camp', true);
  const row = await page.locator('.cp-row').first().innerText();
  ok('a level shows what it asks', /Easy/.test(row) && /5 questions/.test(row) && /20 XP/.test(row), row);
  ok('later levels are locked', await page.locator('a.cp-row').count() === 1);
  const learn = await page.goto(`${APP}/piverse/climb/maths/level/${topics[1]}`).then(() => page.getByRole('alert').first().waitFor({ timeout: slow(5000) }).then(() => true, () => false));
  ok('a locked level can’t be opened by its address', learn);
  await page.goto(`${APP}/piverse/climb/maths/level/${topics[0]}`);
  await page.locator('.qz-card').waitFor();
  await page.waitForTimeout(3000); await shot(page, '23-level', true);
  ok('nothing to learn from on the mountain', await page.locator('video, iframe, .lx-tab, .lv-body').count() === 0);
  const sent = await tashi.must('GET', `/learn/levels/${topics[0]}`);
  ok('answers aren’t sent before they’re given', !/"(correct|accepted|model|explanation)"/.test(JSON.stringify(sent.doc)));
  await climb(page, false);
  await page.locator('.qz-res').waitFor(); await page.waitForTimeout(1200);
  await shot(page, '24-failed');
  ok('a failed level says so and gives no XP', await page.locator('.qz-res.is-fail').isVisible() && await page.locator('.qz-xp').count() === 0);
  await page.getByRole('button', { name: 'Try again' }).click(); await page.waitForTimeout(400);
  await climb(page, true);
  await page.locator('.cb-card').waitFor(); await page.waitForTimeout(1600);
  await shot(page, '25-passed');
  ok('a passed level gives its XP', /\+20 XP/.test(await page.locator('.cb-card').innerText()), await page.locator('.cb-card').innerText());
  await page.locator('.cb-card').getByRole('button', { name: /^Next:/ }).click();
  await page.waitForURL(`**/level/${topics[1]}`);
  ok('the next level opens', await page.locator('.qz-card').waitFor({ timeout: slow(6000) }).then(() => true, () => false));
  // leave halfway and come back
  await page.waitForTimeout(2500);
  const act = page.locator('.qz-card .qz-acts .btn').first();
  await page.locator('.qz-opt').first().click(); await act.click(); await page.locator('.qz-r').waitFor();
  await page.reload();
  await page.getByText(/Question 2 of 3/).first().waitFor({ timeout: slow(6000) }).then(() => ok('an attempt carries on after leaving', true), () => ok('an attempt carries on after leaving', false));
  // a second pass gives nothing more
  const again = await tashi.must('POST', `/learn/levels/${topics[0]}/complete`, { answers: { a: 0, b: [0, 2], c: true, d: '8' } });
  ok('XP is given once', again.xpAwarded === 0 && again.xp === 20, JSON.stringify(again));
  for (const t of topics.slice(1)) { const r = await tashi.must('POST', `/learn/levels/${t}/complete`, { answers: { a: 0, b: [0, 2], c: true } }); if (!r.passed) ok('topic level passes', false, JSON.stringify(r)); }
  await page.goto(`${APP}/piverse/climb/maths/level/${sets}`);
  await page.getByRole('button', { name: /Start the final quiz/ }).waitFor(); await page.waitForTimeout(2500);
  await shot(page, '26-final', true);
  await page.getByRole('button', { name: /Start the final quiz/ }).click();
  const next = page.locator('.qz-card .qz-acts .btn').first(), opt = (i) => page.locator('.qz-opt').nth(i);
  const on = async (n) => { await next.click(); if (n) await page.getByText(new RegExp(`Question ${n} of`)).first().waitFor(); await page.waitForTimeout(350); };
  await opt(0).click(); await on(2); await opt(0).click(); await opt(2).click(); await on(3); await opt(0).click(); await on(4);
  ok('a final level marks nothing until it is sent', await page.locator('.qz-r').count() === 0);
  await page.locator('.qz-input').fill('8'); await on(5); await page.locator('.qz-input').fill('Counted twice.'); await on();
  await page.getByRole('button', { name: 'Send my answers' }).click();
  await page.getByText('Camp 1 passed!').waitFor(); await page.waitForTimeout(1500);
  await shot(page, '27-camp-passed');
  ok('the chapter’s final challenge gives its XP', /\+60 XP/.test(await page.locator('.cb-card').innerText()) && (await tashi.must('GET', '/learn/xp')).xp === 140);
});


const page = await open(pema);
await step('bus to the Training Centre', async () => {
  await page.goto(`${APP}/piverse`);
  await page.waitForTimeout(1200);
  await shot(page, '01-bus');
  await callDriver(page);
  const boards = page.getByRole('dialog', { name: /where would you like to go/i });
  await boards.waitFor({ timeout: slow(8000) });
  ok('the driver asks where to go', await boards.getByText('Where would you like to go today?').isVisible());
  ok('exactly two destinations', await boards.locator('.db').count() === 2);
  await page.waitForTimeout(1000);
  await shot(page, '02-boards');
  ok('the first board has focus', await page.evaluate(() => document.activeElement?.classList.contains('is-trek')));
  await page.keyboard.press('Escape');
  await boards.waitFor({ state: 'detached', timeout: slow(8000) });
  ok('Escape goes back to the seat', true);
  await page.waitForTimeout(1800); // the walk back down the aisle
  await callDriver(page);
  await boards.locator('.db.is-training').press('Enter');
  await page.waitForTimeout(450); await shot(page, '03-picked');
  await page.locator('.route-board').waitFor({ timeout: slow(6000) });
  await page.waitForTimeout(1800); await shot(page, '04-ride');
  await page.waitForURL('**/piverse/training', { timeout: slow(12000) });
  await page.waitForTimeout(450); await shot(page, '05-doors');
  ok('the bus stops at the Training Centre', true);
});
await step('Training Centre', async () => {
  const door = (n) => page.locator('a.dr', { hasText: `Grade ${n}` }), sign = (n) => page.locator('.dr-sign', { hasText: `Grade ${n}` }); // in 3D the link itself is only a point on the ground
  await sign(10).waitFor({ timeout: slow(20000) });
  ok('own grade is marked', /Your class/.test(await door(10).innerText()));
  ok('three grades', await page.locator('a.dr').count() === 3);
  await page.waitForTimeout(1200); await shot(page, '06-centre', true);
  ok('a grade with nothing ready says so', /Not ready yet/.test(await door(12).innerText()));
  await door(10).focus(); await page.keyboard.press('Enter');
  await page.waitForURL('**/piverse/training?grade=10'); await page.locator('a.sb').waitFor(); await page.waitForTimeout(1500); await shot(page, '06b-classroom', true);
  ok('subjects with nothing ready aren’t links', await page.locator('.sb.is-blank').count() > 0 && await page.locator('a.sb').count() === 1);
  await page.goBack(); await sign(11).waitFor();
  ok('Back walks out of the classroom', !page.url().includes('grade='));
  await page.waitForTimeout(900); await sign(11).click(); await page.getByRole('heading', { name: 'Grade 11 library' }).waitFor(); await page.waitForTimeout(1500); await shot(page, '07-grade11');
  ok('another door opens on that grade’s shelf', page.url().endsWith('grade=11'));
  await page.getByRole('link', { name: 'Other classrooms' }).click(); await sign(10).waitFor(); await page.waitForTimeout(900);
  await sign(10).click(); await page.locator('a.sb').waitFor(); await page.waitForTimeout(1300);
  await page.locator('a.sb').click(); await page.waitForTimeout(250); await shot(page, '07b-book');
  await page.locator('a.ch-row').first().waitFor();
  await shot(page, '08-chapters', true);
  ok('only published chapters open', await page.locator('a.ch-row').count() === 2);
  await page.locator('a.ch-row', { hasText: 'Sets' }).click();
  await page.locator('.rm-row').waitFor();
  await page.waitForTimeout(300); await shot(page, '09-chapter', true);
  ok('three rooms, later ones locked', await page.locator('.rm-row > li').count() === 3 && await page.locator('a.rm').count() === 1);
});
await step('videos', async () => {
  await page.locator('a.rm').click();
  await page.locator('.lx-poster').waitFor();
  await shot(page, '10-videos');
  ok('opening a room finishes nothing', psql(`select count(*) from session_progress p join users u on u.id = p.user_id where u.email like 'pema-${run}%' and p.completed_at is not null`) === '0');
  await page.locator('.lx-poster').click();
  await page.waitForTimeout(4000); await shot(page, '11-playing');
  await page.locator('video').evaluate((v) => v.pause());
  await page.getByText(/\d+% watched/).first().waitFor({ timeout: slow(5000) });
  const part = Number(psql(`select max(position) from video_progress p join users u on u.id = p.user_id where u.email like 'pema-${run}%'`));
  ok('the place is kept on the server', part >= 2, `position ${part}`);
  await page.reload();
  ok('carries on where they left it', await page.getByText(/Carry on from 0:0[2-9]/).isVisible().catch(() => false) || await page.getByText(/Carry on from/).waitFor({ timeout: slow(4000) }).then(() => true, () => false));
  await page.locator('.lx-poster').click();
  await page.waitForFunction(() => document.querySelector('video')?.ended, null, { timeout: slow(20000) });
  await page.locator('.vr-cap .is-done').waitFor({ timeout: slow(5000) });
  ok('watching it through marks it watched', true);
  await page.getByRole('button', { name: 'Next video' }).click();
  ok('a linked video isn’t done just by opening', await page.locator('.vr-cap .is-done').count() === 0);
  await page.getByRole('button', { name: /I’ve watched this video/ }).click();
  await page.getByRole('link', { name: /Next: Concepts/ }).waitFor({ timeout: slow(5000) });
  await shot(page, '12-videos-done');
  ok('all videos watched opens Concepts', true);
  await page.getByRole('link', { name: /Next: Concepts/ }).click();
});
await step('concepts and techniques', async () => {
  await page.locator('.lv-table').waitFor();
  await page.waitForTimeout(500); await shot(page, '13-concepts', true);
  ok('maths is typeset', await page.locator('.lv-body .katex').count() > 3 && await page.locator('.katex-error').count() === 0);
  await page.getByRole('button', { name: /I’ve finished Concepts/ }).click();
  await page.waitForURL('**/techniques');
  await page.locator('.tq-one').first().waitFor();
  ok('starts the next room at the top', await page.evaluate(() => scrollY) < 5);
  ok('one method on the bench at a time', await page.locator('.tq-one').count() === 1 && await page.locator('.tq-tool').count() === 2);
  await page.waitForTimeout(500); await shot(page, '14-techniques', true);
  await page.getByRole('button', { name: /^Got it. Next/ }).click(); await page.locator('.tq-tool.is-tried').waitFor(); await page.waitForTimeout(500); await shot(page, '14b-techniques');
  await page.getByRole('button', { name: /I’ve finished Techniques/ }).click();
  await page.getByText('You’re prepared, Pema!').waitFor();
  await page.waitForTimeout(slow(1000)); await page.locator('.rm').nth(1).hover({ force: true }); await page.waitForTimeout(300); ok('pointing at a door leaves the congratulation up', await page.getByText('You’re prepared, Pema!').isVisible());
  await page.waitForTimeout(1200); await shot(page, '15-prepared', true);
  ok('the chapter is prepared', psql(`select count(*) from chapter_preparation p join users u on u.id = p.user_id where u.email like 'pema-${run}%' and p.prepared_at is not null`) === '1');
  await page.locator('a.rm', { hasText: 'Concepts' }).click();
  ok('finished rooms open again', await page.getByText('Finished', { exact: true }).last().waitFor({ timeout: slow(5000) }).then(() => true, () => false));
  ok('training changes nothing on the mountain', psql(`select count(*) from xp_awards a join users u on u.id = a.user_id where u.email like 'pema-${run}%'`) === '0');
  await page.goto(`${APP}/piverse/training/chapters/${interest}`);
  await page.getByText('Being set up').first().waitFor();
  await shot(page, '16-one-room', true);
  await page.goto(`${APP}/piverse/training/chapters/${growth || interest}`);
  if (growth) ok('an empty chapter says so', await page.getByRole('alert').waitFor({ timeout: slow(5000) }).then(() => true, () => false));
  await shot(page, '17-empty-chapter');
});

// what is left doesn't depend on each other, so it runs at once
await Promise.all([step('small screens', () => Promise.all([['phone', { ...devices['Pixel 5'] }], ['small', { viewport: { width: 320, height: 640 }, hasTouch: true, isMobile: true }], ['sideways', { viewport: { width: 740, height: 360 }, hasTouch: true, isMobile: true }], ['tablet', { viewport: { width: 820, height: 1180 }, hasTouch: true }]].map(async ([name, opts]) => {
    const m = await open(pema, { ...opts, reducedMotion: 'reduce' });
    const over = [];
    await m.goto(`${APP}/piverse`); await m.waitForTimeout(700);
    await callDriver(m);
    await m.locator('.db').first().waitFor(); await m.waitForTimeout(400); await shot(m, `m-${name}-01-boards`);
    const clipped = await m.evaluate(() => { const boxes = [...document.querySelectorAll('.db-plate, .counter-say, .counter-back')].map((e) => e.getBoundingClientRect()); return boxes.some((b) => b.top < 0 || b.bottom > innerHeight + 1 || b.left < 0 || b.right > innerWidth + 1) || boxes.some((a, i) => boxes.some((b, j) => i < j && a.left < b.right - 1 && b.left < a.right - 1 && a.top < b.bottom - 1 && b.top < a.bottom - 1)); });
    if (clipped) over.push('boards clipped or overlapping');
    for (const [k, url] of [['02-gateway', '/piverse/trek'], ['03-centre', '/piverse/training'], ['03b-classroom', '/piverse/training?grade=10'], ['04-chapters', null], ['05-chapter', `/piverse/training/chapters/${sets}`], ['06-videos', `/piverse/training/chapters/${sets}/videos`], ['07-concepts', `/piverse/training/chapters/${sets}/concepts`], ['08-techniques', `/piverse/training/chapters/${sets}/techniques`], ['09-camp', `/piverse/climb/maths/camp/${sets}`], ['10-level', `/piverse/climb/maths/level/${topics[0]}`]]) {
      if (url) await m.goto(APP + url); else await m.locator('a.sb').first().click();
      await m.waitForTimeout(900); await shot(m, `m-${name}-${k}`, !url?.endsWith('trek'));
      const w = await wide(m); if (w > 0) over.push(`${k} is ${w}px too wide`);
    }
    ok(`${name}: nothing clipped, overlapping or too wide`, over.length === 0, over.join('; '));
    await m.context().close();
}))),

step('slow and failing networks', async () => {
  const s = await open(pema);
  await s.route(`${API}/learn/training**`, async (r) => { await new Promise((f) => setTimeout(f, 1500)); await r.continue().catch(() => undefined); });
  await s.goto(`${APP}/piverse/training`);
  ok('says it is loading', await s.getByRole('status').filter({ hasText: 'Opening the Training Centre' }).waitFor({ timeout: slow(3000) }).then(() => true, () => false));
  await s.unrouteAll({ behavior: 'ignoreErrors' });
  await s.route(`${API}/learn/training`, (r) => r.abort());
  await s.goto(`${APP}/piverse/training`);
  await s.getByRole('alert').waitFor(); await shot(s, '30-error');
  await s.unroute(`${API}/learn/training`);
  await s.getByRole('button', { name: 'Try again' }).click();
  ok('an error can be tried again', await s.locator('a.dr').first().waitFor({ state: 'attached', timeout: slow(5000) }).then(() => true, () => false));
  await s.context().close();
}),

step('the admin panel', async () => {
  const a = await open(boss);
  await a.goto(`${ADMIN}/curriculum/chapters/${sets}`);
  await a.getByRole('heading', { name: 'Videos' }).waitFor();
  await shot(a, '40-admin-chapter', true);
  await a.getByRole('button', { name: 'Add a video' }).click();
  await a.getByLabel('Title').fill('A new video'); await a.getByRole('button', { name: 'Add as a draft' }).click();
  await a.getByRole('heading', { name: 'A new video' }).last().waitFor();
  ok('a new video is a draft students can’t see', (await pema.must('GET', `/learn/training/chapters/${sets}/videos`)).videos.length === 2);
  await a.locator('.video-row').first().getByRole('button', { name: 'Preview' }).click();
  ok('a video can be previewed', await a.frameLocator('.video-preview iframe').locator('.vr-h').waitFor({ timeout: slow(15000) }).then(() => true, () => false));
  for (const [k, url, sel] of [['41-admin-concepts', `/curriculum/chapters/${sets}/concepts`, '.lv-def'], ['42-admin-techniques', `/curriculum/chapters/${sets}/techniques`, '.tq-one'], ['43-admin-level', `/curriculum/levels/${topics[0]}`, '.qz-card']]) {
    await a.goto(ADMIN + url); await a.waitForTimeout(1200);
    const frame = a.locator('iframe').first();
    if (!await frame.count()) await a.getByRole('button', { name: /preview/i }).or(a.getByRole('tab', { name: /preview/i })).first().click();
    ok(`${k.slice(3)}: live preview`, await a.frameLocator('iframe').first().locator(sel).first().waitFor({ timeout: slow(15000) }).then(() => true, () => false));
    await a.waitForTimeout(500); await shot(a, k, true);
  }
  ok('no lesson blocks can be added to a level', !/Definition|Worked example|Heading/.test(await a.locator('main').innerText()));
  await a.context().close();
  const e = await open(editor); await e.goto(`${ADMIN}/curriculum/chapters/${sets}`); await e.getByRole('heading', { name: 'Videos' }).waitFor();
  ok('editors see no publish buttons', await e.getByRole('button', { name: /^(Publish|Unpublish)/ }).count() === 0);
  await e.context().close();
})]);

await trek;
await step('leaderboard', async () => {
  const page = await open(tashi, devices['Pixel 7']);
  // the same rule as the server, written out again: the best mark of each level once, averaged, only where something was marked
  const average = Number(psql(`select round(avg(best), 2) from (select max(percent) best from assessment_attempts a join users u on u.id = a.user_id where u.email like 'tashi-${run}%' and submitted_at is not null and possible > 0 group by node_id) x`));
  await page.goto(`${APP}/piverse/leaderboard`);
  await page.getByRole('heading', { name: 'Your trekking permit' }).waitFor();
  const { me, entries } = await tashi.must('GET', '/learn/leaderboard');
  ok('the average is the mean of the best marks', me.average === average, `${me.average} and ${average}`);
  ok('the permit shows it', (await page.locator('.ldr-permit').innerText()).includes(`${average}%`));
  // Tashi has finished four levels here, and a peak takes five
  ok('four levels don’t hold a peak', me.levels === 4 && await page.locator('.ldr-top.is-you').count() === 0 && await page.locator('#ldr-me').count() === 1);
  ok('the permit says what a peak still takes', /1 more level and you can hold a peak/.test(await page.locator('.ldr-permit').innerText()));
  ok('nobody else’s email is sent', !JSON.stringify(entries).includes('@'));
  await page.locator('.tl-subs').getByText('Mathematics').click();
  ok('one subject ranks on its own', await page.getByRole('heading', { name: 'Mathematics' }).waitFor({ timeout: slow(5000) }).then(() => true, () => false));
  ok('nothing runs off a phone', await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
  await shot(page, '50-leaderboard', true);
  await page.context().close();
});
await step('the bus to the leaderboard', async () => {
  const at = (p) => new URL(p.url()).pathname, say = (p) => p.locator('.pv-say');
  const callUncle = async (p) => { await p.locator('[data-place=board]').focus(); await p.keyboard.press('Enter'); };
  const page = await open(tashi);
  await page.goto(`${APP}/piverse`); await page.locator('[data-place=board]').waitFor();
  // every address the page takes, and whether the bus had stopped before it: a second journey or an early arrival shows here
  await page.evaluate(() => { window.went = []; const push = history.pushState; history.pushState = function (...a) { window.went.push([a[2], Boolean(document.querySelector('.pv.is-off'))]); return push.apply(this, a); }; });
  await callUncle(page);
  ok('the uncle answers first', await say(page).getByText(/Yesterday’s news, Tashi/).isVisible() && at(page) === '/piverse');
  await page.keyboard.press('Escape'); await page.waitForTimeout(2600);
  ok('Escape before the bus leaves stays on it', at(page) === '/piverse' && await page.locator('.route-board').count() === 0);
  await callUncle(page); await callUncle(page);
  await page.locator('[data-place=tea]').focus(); await page.keyboard.press('Enter');
  if (!IN3D) await page.locator('.pv.at-town').waitFor(); // the drawn ride names its stretches of road; the 3D one is just the road
  await callUncle(page);
  await callDriver(page);
  if (!IN3D) { await page.locator('.pv.at-view').waitFor(); await say(page).getByText(/right on sunrise/).waitFor(); }
  await page.waitForURL('**/piverse/leaderboard', { timeout: slow(12000) });
  const went = await page.evaluate(() => window.went);
  ok('one journey, and it arrives only once the bus has stopped', went.length === 1 && (IN3D || went[0][1] === true), JSON.stringify(went));
  await page.getByRole('heading', { name: 'Your trekking permit' }).waitFor();
  await page.getByRole('link', { name: 'PiVerse' }).first().click();
  await page.waitForURL('**/piverse'); await page.waitForTimeout(3000);
  await page.locator('.route-board').waitFor({ state: 'detached', timeout: slow(20000) }); // in 3D the bus drives home as well
  ok('back on the bus, and it stays there', at(page) === '/piverse' && await page.locator(IN3D ? '[data-place=board]' : '.pv.at-valley').count() === 1 && await page.locator('.route-board').count() === 0);
  await page.context().close();
  const still = await open(tashi, { reducedMotion: 'reduce' });
  await still.goto(`${APP}/piverse`); await callUncle(still);
  ok('reduced motion: the words, then the page, no ride', await say(still).getByText(/Yesterday’s news/).isVisible()
    && await still.waitForURL('**/piverse/leaderboard', { timeout: slow(3000) }).then(() => true, () => false));
  await still.context().close();
});
await step('unpublishing', async () => {
  await reviewer.must('POST', `/admin/training/${sets}/techniques/publish`, { published: false });
  const c = await pema.must('GET', `/learn/training/chapters/${sets}`);
  ok('an unpublished room closes, and being prepared is kept', !c.sessions[2].ready && Boolean(c.preparedAt));
  await reviewer.must('POST', `/admin/training/${sets}/techniques/publish`, { published: true });
});
ok('no errors in the console', errors.length === 0, [...new Set(errors)].slice(0, 5).join(' | '));
await browser.close();
console.log(`${results.filter(Boolean).length} of ${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
