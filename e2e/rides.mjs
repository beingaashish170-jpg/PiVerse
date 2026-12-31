/**
 * End-to-end check of the one-take bus rides, in a real browser against running apps, in the 3D valley.
 *   E2E_EMAIL=... E2E_PASSWORD=... node e2e/rides.mjs [auth] [near] [far] [history] [school] [still]      (no name: all)
 * The account must be confirmed and have a profile. Drawn by the processor when there is no graphics chip, so it is slow;
 * the parts don't depend on each other and can run side by side. E2E_SHOTS=dir keeps screenshots, E2E_PHONE=1 uses a phone.
 */
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const APP = process.env.E2E_APP ?? 'http://localhost:5173', { E2E_EMAIL: email, E2E_PASSWORD: password, E2E_SHOTS: SHOTS } = process.env;
if (!email || !password) throw new Error('E2E_EMAIL and E2E_PASSWORD must name a test account.');
if (SHOTS) mkdirSync(SHOTS, { recursive: true });
const PARTS = process.argv.slice(2), results = [], errors = [];
const ok = (name, pass, more = '') => { results.push(Boolean(pass)); console.log(`${pass ? 'PASS' : 'FAIL'} ${Math.round(performance.now() / 1000)}s ${name}${pass ? '' : ` ${more}`}`); };
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const open = async (opts = {}) => {
  const ctx = await browser.newContext({ viewport: process.env.E2E_PHONE ? { width: 390, height: 780 } : { width: 800, height: 520 }, ...opts });
  await ctx.addInitScript(() => { localStorage.setItem('piverse:world', '3d'); sessionStorage.setItem('piverse:intro-done', '1'); });
  ctx.setDefaultTimeout(30000);
  const page = await ctx.newPage();
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => { if (m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text())) errors.push(m.text()); });
  return page;
};
const at = (p) => new URL(p.url()).pathname, world = (p) => p.locator('.world.is-on').waitFor(), riding = (p) => p.locator('.route-board').count();
/** Leaves the village the way a student does: a signpost, or the driver and one of his boards. By keyboard, since the bus rocks. */
const press = async (p, sel) => { await p.locator(sel).focus(); await p.keyboard.press('Enter'); };
const leave = async (p, where) => { if (where === 'training' || where === 'trek') { await press(p, '[data-place=tickets]'); await press(p, `.db.is-${where}`); } else await press(p, `[data-place=${where}]`); };
const home = (p) => p.locator('a[href="/piverse"]').or(p.getByRole('button', { name: 'Back to the bus' })).first().click(); // the mountain gate has a button of its own
const go = (p, path) => p.evaluate((to) => { const a = document.querySelector(`a[href="${to}"]`); if (!a) throw new Error(`no link to ${to}`); a.click(); }, path);
const signIn = async (p, pass = password) => { await p.getByLabel('Email').fill(email); await p.getByLabel('Password', { exact: true }).fill(pass); await p.getByRole('button', { name: 'Log in' }).click(); };
const shot = async (p, name) => { if (SHOTS) await p.screenshot({ path: `${SHOTS}/${name}.png` }); };
/** What a ride must do: start with the page hidden and the address already changed, go through every step in order, and give the page back. */
async function ride(p, name, to, start) {
  await p.evaluate(() => { window.seen = []; const f = () => { const b = document.querySelector('.route-board'), s = document.documentElement.classList.contains('is-travelling'); if (b && !window.seen.length) window.seen.push('ride'); if (window.seen.length && !b && !s && window.seen.at(-1) !== 'over') window.seen.push('over'); requestAnimationFrame(f); }; f(); });
  await start();
  await p.locator('.route-board').waitFor();
  const first = at(p), shown = await p.locator('main').first().isVisible().catch(() => false);
  await shot(p, `${name.replace(/\W+/g, '-')}-1`);
  await p.waitForFunction(() => window.seen.at(-1) === 'over', null, { timeout: 60000 });
  await p.locator('main').first().waitFor();
  const seen = await p.evaluate(() => window.seen);
  await p.waitForTimeout(700); await shot(p, `${name.replace(/\W+/g, '-')}-2`);
  ok(`${name}: rides, then the page opens`, first === to && !shown && at(p) === to && seen.join() === 'ride,over' && await riding(p) === 0, JSON.stringify({ first, shown, now: at(p), seen }));
}
const step = async (name, fn) => { if (PARTS.length && !PARTS.includes(name)) return; try { await fn(); } catch (e) { ok(name, false, String(e).split('\n').slice(0, 5).join(' | ')); } };

await Promise.all([
  step('auth', async () => {
    const p = await open(); await p.goto(APP); await world(p);
    await ride(p, 'landing to login', '/login', () => go(p, '/login'));
    await signIn(p, 'wrong-password-1'); await p.locator('[role=alert], .field-error, .err').first().waitFor();
    await p.waitForTimeout(600); ok('a failed login goes nowhere', at(p) === '/login' && await riding(p) === 0);
    await ride(p, 'login to home', '/piverse', () => signIn(p));
    ok('the keyboard goes on from the page', await p.evaluate(() => Boolean(document.activeElement?.closest('main')) || document.activeElement === document.body));
    const q = await open(); await q.goto(APP); await world(q);
    await ride(q, 'landing to signup', '/signup', () => go(q, '/signup'));
    await p.context().close(); await q.context().close();
  }),
  ...[['near', 0, 3], ['far', 3, 6]].map(([part, from, to_]) => step(part, async () => {
    const p = await open(); await p.goto(`${APP}/login`); await world(p); await signIn(p); await p.waitForURL('**/piverse');
    await p.locator('.route-board').waitFor(); await p.keyboard.press('Escape'); await p.locator('.route-board').waitFor({ state: 'detached' });
    ok('Escape ends the ride and opens the page', at(p) === '/piverse' && await p.locator('main').first().isVisible());
    for (const [name, to, where] of [['Leaderboard', '/piverse/leaderboard', 'board'], ['Chiya Pasal', '/piverse/chiya-pasal', 'tea'], ['Medal Shop', '/piverse/medals', 'medals'], ['Office', '/piverse/office', 'office'], ['Training Centre', '/piverse/training', 'training'], ['Mountain', '/piverse/trek', 'trek']].slice(from, to_)) {
      await ride(p, `home to ${name}`, to, () => leave(p, where));
      await ride(p, `${name} to home`, '/piverse', () => home(p));
    }
    await p.context().close();
  })),
  step('history', async () => {
    const p = await open(); await p.goto(`${APP}/login`); await world(p); await signIn(p); await p.locator('.ride-skip').click();
    ok('Skip ends the ride', at(p) === '/piverse' && await riding(p) === 0);
    await leave(p, 'medals'); await p.locator('.ride-skip').click(); await home(p); await p.locator('.ride-skip').click(); await leave(p, 'office'); await p.locator('.ride-skip').click();
    await p.goBack(); await p.waitForTimeout(700); ok('Back is instant', at(p) === '/piverse' && await riding(p) === 0);
    await p.goForward(); await p.waitForTimeout(700); ok('Forward is instant', at(p) === '/piverse/office' && await riding(p) === 0);
    await home(p); await p.locator('.route-board').waitFor();
    await p.goBack(); await p.waitForTimeout(700); ok('Back during a ride ends it', at(p) === '/piverse/office' && await riding(p) === 0 && !(await p.evaluate(() => document.documentElement.classList.contains('is-travelling'))));
    await p.reload(); await world(p); await p.waitForTimeout(500); ok('a refresh stays on the page, without a ride', at(p) === '/piverse/office' && await riding(p) === 0 && await p.locator('main').first().isVisible());
    await p.goto(`${APP}/piverse/leaderboard`); await world(p); await p.waitForTimeout(500); ok('a typed address opens at once', at(p) === '/piverse/leaderboard' && await riding(p) === 0 && await p.locator('main').first().isVisible());
    await p.context().close();
  }),
  step('school', async () => { // in through a classroom door, along to the shelf, and home from in there
    const p = await open(); await p.goto(`${APP}/login`); await world(p); await signIn(p); await p.waitForURL('**/piverse'); await p.goto(`${APP}/piverse/training`); await world(p);
    await p.locator('.dr-sign').first().click(); await p.locator('.sb-shelf').waitFor(); await p.waitForTimeout(6000); await shot(p, 'classroom');
    const clear = () => p.evaluate(() => { const w = document.querySelector('.world'); return !w.classList.contains('is-door') && getComputedStyle(w.querySelector('canvas')).opacity === '1'; });
    ok('a classroom opens without a ride, and its light clears', await riding(p) === 0 && await clear());
    await ride(p, 'classroom to home', '/piverse', () => home(p));
    await p.waitForTimeout(1500); ok('the village is in full view again', await clear());
    await p.context().close();
  }),
  step('still', async () => {
    const p = await open({ reducedMotion: 'reduce' }); await p.goto(`${APP}/login`); await signIn(p); await p.waitForURL('**/piverse'); await p.waitForTimeout(800);
    const a = await riding(p); await p.locator('[data-place=tea], a[href="/piverse/chiya-pasal"]').first().click(); await p.waitForURL('**/chiya-pasal'); await p.waitForTimeout(500);
    ok('reduced motion: pages open without a ride', a === 0 && await riding(p) === 0 && await p.locator('main').first().isVisible());
    await p.context().close();
  }),
]);
ok('no errors in the console', errors.length === 0, [...new Set(errors)].slice(0, 4).join(' | '));
await browser.close();
console.log(`${results.filter(Boolean).length}/${results.length} passed`);
process.exit(results.every(Boolean) ? 0 : 1);
