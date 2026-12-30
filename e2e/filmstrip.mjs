// Pictures of a journey, one every so many seconds, without waiting for it: node e2e/filmstrip.mjs <out dir> <WxH> <every s> "home>board" "board>home:quick" ...
// Needs the dev server (WEB, default http://localhost:5173) and Playwright. Opens the landing, so no account is needed.
import { mkdirSync } from 'node:fs';
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)(process.env.NODE_PATH ? `${process.env.NODE_PATH}/playwright` : 'playwright');
const [,, out, size, every, ...films] = process.argv, [width, height] = size.split('x').map(Number);
const START = { landing: ['deck', { at: 0 }], stop: ['stop', { at: 1 }], home: ['home'], trek: ['mountain'], training: ['centre'], board: ['board'], tea: ['tea'], medals: ['medals'], office: ['office'] };
mkdirSync(out, { recursive: true });
const browser = await chromium.launch({ args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist'] });
const page = await (await browser.newContext({ viewport: { width, height }, isMobile: width < 700, hasTouch: width < 700 })).newPage();
page.on('pageerror', (e) => console.log('ERROR', e.stack?.slice(0, 400)));
await page.addInitScript(() => { localStorage.setItem('piverse:world', '3d'); sessionStorage.setItem('piverse:intro-done', '1'); });
await page.goto(process.env.WEB ?? 'http://localhost:5173');
await page.waitForSelector('.world.is-on', { timeout: 60_000 });
await page.addStyleTag({ content: 'devframes-dock-embedded { display: none } #root > :not(.world) { visibility: hidden !important } #root > :not(.world) * { visibility: hidden !important }' });
await page.waitForTimeout(700); // the landing has set its own view by now
for (const film of films) {
  const [route, quick] = film.split(':'), [from, to] = route.split('>'), [shot, more] = START[from];
  const name = `${from}-${to}${quick ? '-quick' : ''}`;
  await page.evaluate(async ([sc, a, b, q]) => { const w = window.__world; const { stage } = await import('/src/world/stage.ts'); w.step(0); stage.set({ scene: { ...sc, guide: 'gurung', subject: 'maths' } }); w.settle(); w.go(a, b, 'ride', q, () => {}); }, [{ shot, ...more }, from, to, Boolean(quick)]);
  let i = 0, t = 0;
  for (; t !== null && i < 40; i++) {
    t = await page.evaluate((s) => window.__world.step(s), i ? Number(every) : 1 / 30);
    await page.screenshot({ path: `${out}/${name}-${String(i).padStart(2, '0')}.jpg`, type: 'jpeg', quality: 80 });
  }
  console.log(name, i, 'pictures');
}
await browser.close();
