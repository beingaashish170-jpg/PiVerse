import asyncio
from playwright.async_api import async_playwright
"""
Behaviour checks for the landing deck in a real browser (Chrome via Playwright).
  cd client && npm run dev        (Vite on port 5175: npx vite --port 5175)
  pip install playwright && playwright install chromium
  E2E_APP=http://localhost:5175 python e2e/landing-deck.py
"""
import os
APP = os.environ.get('E2E_APP', 'http://localhost:5175')
CHROME = os.environ.get('E2E_CHROME')
R = []
def ok(n, c, extra=''): R.append((n, bool(c))); print(('PASS ' if c else 'FAIL ') + n + (f'  [{extra}]' if extra else ''))
ACTIVE = "() => [...document.querySelectorAll('.dk-track > .dk-slide')].findIndex(s => s.classList.contains('is-active'))"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(args=['--autoplay-policy=no-user-gesture-required'], **({'executable_path': CHROME} if CHROME else {}))
        # 1 intro plays, deck waits
        ctx = await b.new_context(viewport={'width': 1440, 'height': 900}); pg = await ctx.new_page()
        errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(APP + '/')
        await pg.wait_for_selector('.intro video')
        await pg.wait_for_timeout(2500)
        t = await pg.evaluate("document.querySelector('.intro video')?.currentTime ?? -1")
        ok('intro video is playing', t > 1, f'currentTime {t:.1f}s')
        ok('deck is inert during the intro', await pg.evaluate("document.querySelector('main').inert"))
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
        ok('arrow keys do not move the deck during the intro', await pg.evaluate(ACTIVE) == 0)
        await pg.get_by_role('button', name='Skip intro').click(); await pg.wait_for_timeout(1200)
        ok('skip intro reveals the deck', await pg.locator('.intro').count() == 0 and not await pg.evaluate("document.querySelector('main').inert"))

        # 2 autoplay advances after the stop's time (dawn = 9 s)
        await pg.mouse.move(5, 5)
        await pg.wait_for_timeout(9800)
        ok('auto-advances to stop 2 after ~9 s', await pg.evaluate(ACTIVE) == 1, f'active {await pg.evaluate(ACTIVE)}')

        # 3 pause holds
        await pg.get_by_role('button', name='Pause the slides').click()
        await pg.wait_for_timeout(13000)
        ok('pause button stops auto-advance', await pg.evaluate(ACTIVE) == 1)

        # 4 keyboard
        await pg.locator('body').click(position={'x': 700, 'y': 300}); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1400)  # each move turns a sheetves the flag first
        a = await pg.evaluate(ACTIVE)
        await pg.keyboard.press('End'); await pg.wait_for_timeout(1400); e = await pg.evaluate(ACTIVE)
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(1400); h = await pg.evaluate(ACTIVE)
        ok('keyboard: → / End / Home', (a, e, h) == (2, 5, 0), f'{a},{e},{h}')

        # 5 wheel: one burst = one slide
        await pg.mouse.move(700, 300)
        for _ in range(12):
            await pg.mouse.wheel(0, 60); await pg.wait_for_timeout(16)
        await pg.wait_for_timeout(1500)
        ok('a trackpad/wheel burst moves exactly one stop', await pg.evaluate(ACTIVE) == 1, f'active {await pg.evaluate(ACTIVE)}')
        await pg.wait_for_timeout(400)
        await pg.mouse.wheel(0, -120); await pg.wait_for_timeout(1500)
        ok('wheel back goes to the previous stop', await pg.evaluate(ACTIVE) == 0)

        # 6 mouse drag
        await pg.mouse.move(900, 350); await pg.mouse.down()
        for x in range(900, 380, -40): await pg.mouse.move(x, 352); await pg.wait_for_timeout(12)
        await pg.mouse.up(); await pg.wait_for_timeout(900)
        ok('mouse drag left goes forward', await pg.evaluate(ACTIVE) == 1)
        await pg.mouse.move(700, 350); await pg.mouse.down()
        for x in range(700, 640, -6): await pg.mouse.move(x, 352); await pg.wait_for_timeout(20)
        await pg.mouse.up(); await pg.wait_for_timeout(900)
        ok('a short drag snaps back', await pg.evaluate(ACTIVE) == 1)

        # 7 controls inside a slide do not move the deck
        await pg.get_by_role('radio', name="Grade 6").click(); await pg.wait_for_timeout(150)
        turning = await pg.locator('.bk-leaf.is-back').count() == 1
        await pg.wait_for_timeout(950)
        ok('a lower grade turns the book\'s page back, then the turn clears', turning and await pg.locator('.bk-leaf').count() == 0)
        ok('choosing a grade stays on the stop', await pg.evaluate(ACTIVE) == 1 and 'Coming soon' in await pg.locator('.bk-static.bk-left').inner_text())
        g = pg.get_by_role('radio', name="Grade 6"); bb = await g.bounding_box()
        await pg.mouse.move(bb['x'] + 10, bb['y'] + 10); await pg.mouse.down()
        for x in range(int(bb['x']), int(bb['x']) - 400, -40): await pg.mouse.move(x, bb['y'] + 12)
        await pg.mouse.up(); await pg.wait_for_timeout(800)
        ok('a drag that starts on a button never drags the deck', await pg.evaluate(ACTIVE) == 1)
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1000)  # the page turns forward first
        ok('arrow keys inside the grade picker move between grades, not stops', await pg.evaluate(ACTIVE) == 1 and 'Grade 7' in await pg.locator('.bk-static.bk-left').inner_text())

        # 8 the try-it slider
        await pg.locator('body').click(position={'x': 700, 'y': 120})
        await pg.get_by_role('button', name='Stop 4: Ratne haina, bujhne: try one').first.click(); await pg.wait_for_timeout(900)
        sl = pg.get_by_role('slider', name='Angle of elevation'); await sl.focus()
        for _ in range(5): await pg.keyboard.press('ArrowRight')
        ok('slider keys change the angle, not the stop', await pg.evaluate(ACTIVE) == 3 and await sl.input_value() == '25')
        await sl.fill('60'); await pg.wait_for_timeout(1500)  # see the picture first; the working follows a beat later
        ok('the learning rail walks Try it → See it → Get it', await pg.locator('.bu-rail li.is-on').count() == 3)
        ok('reaching 60° solves it: "Bhayo!" and the working appear', 'Bhayo' in await pg.locator('.bu-explain').inner_text() and '3.46' in await pg.locator('.bu-explain').inner_text())
        await pg.get_by_role('button', name='Try again').click()
        await pg.get_by_role('button', name='Show me').click(); await pg.wait_for_timeout(1300)
        ok('"Show me" sweeps to the answer', await pg.locator('.bu.is-solved').count() == 1)

        # 9 routes from the deck
        await pg.locator('.dk-cta-main').click(); await pg.wait_for_url('**/signup')
        ok('Start learning opens /signup', True)
        await pg.go_back(); await pg.wait_for_timeout(800)
        await pg.locator('.dk-login').click(); await pg.wait_for_url('**/login')
        ok('Log in opens /login', True)
        await pg.go_back(); await pg.wait_for_timeout(800)
        ok('back to the landing page works (no scrollbars)', await pg.evaluate('document.documentElement.scrollHeight <= innerHeight + 1'))
        ok('no page errors', not errs, str(errs[:2]))
        await ctx.close()

        # 10 auto-advance resumes after interaction (7 s idle + rest of the stop)
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}); pg = await ctx.new_page()
        await pg.add_init_script("sessionStorage.setItem('piverse:intro-done','1')")
        await pg.goto(APP + '/'); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(5000)
        held = await pg.evaluate(ACTIVE)
        await pg.wait_for_timeout(16500)  # 7 s idle + 12 s on the stop + the turn
        ok('auto-advance pauses after a manual move, then resumes', held == 1 and await pg.evaluate(ACTIVE) == 2, f'{held} → {await pg.evaluate(ACTIVE)}')
        await ctx.close()

        # 11 touch swipe on a phone
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True, is_mobile=True); pg = await ctx.new_page()
        await pg.add_init_script("sessionStorage.setItem('piverse:intro-done','1')")
        await pg.goto(APP + '/'); await pg.wait_for_timeout(1500)
        cdp = await ctx.new_cdp_session(pg)
        async def swipe(x0, x1, y=420, steps=10):
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': x0, 'y': y}]})
            for k in range(1, steps + 1):
                await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': x0 + (x1 - x0) * k / steps, 'y': y + k}]}); await pg.wait_for_timeout(16)
            await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await swipe(330, 90); await pg.wait_for_timeout(900)
        ok('touch swipe left → next stop', await pg.evaluate(ACTIVE) == 1)
        await swipe(80, 340); await pg.wait_for_timeout(900)
        ok('touch swipe right → previous stop', await pg.evaluate(ACTIVE) == 0)
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 200, 'y': 600}]})
        for k in range(1, 10): await cdp.send('Input.dispatchTouchEvent', {'type': 'touchMove', 'touchPoints': [{'x': 202, 'y': 600 - k * 30}]})
        await cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await pg.wait_for_timeout(700)
        ok('vertical swipe does not scroll the page or change stop', await pg.evaluate(ACTIVE) == 0 and await pg.evaluate('scrollY') == 0)
        ok('no horizontal overflow on a phone', await pg.evaluate('document.documentElement.scrollWidth <= innerWidth'))
        await ctx.close()

        # 12 reduced motion
        ctx = await b.new_context(viewport={'width': 1280, 'height': 800}, reduced_motion='reduce'); pg = await ctx.new_page()
        await pg.goto(APP + '/'); await pg.wait_for_timeout(1200)
        ok('reduced motion: no intro', await pg.locator('.intro').count() == 0)
        ok('reduced motion: auto-advance starts paused', await pg.get_by_role('button', name='Play the slides').count() == 1)
        await pg.wait_for_timeout(10000)
        ok('reduced motion: stays put', await pg.evaluate(ACTIVE) == 0)
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(100)
        ok('reduced motion: the stop changes at once, nothing folds', await pg.evaluate(ACTIVE) == 1 and await pg.locator('[data-fly], .fold-rig').count() == 0)
        await ctx.close()

        # 13 review findings: autoplay respects in-slide use, focus survives moves, wheel scrolls panels, layouts never overlap
        async def fresh(w, h):
            c = await b.new_context(viewport={'width': w, 'height': h})
            await c.add_init_script("sessionStorage.setItem('piverse:intro-done','1')")
            q = await c.new_page(); await q.goto(APP + '/'); await q.wait_for_selector('.dk-slide.is-active'); await q.wait_for_timeout(600)
            return c, q
        ctx, pg = await fresh(1366, 768)
        await pg.wait_for_timeout(9600)  # autoplay lands on stop 2
        for g in (7, 8, 9, 10, 11, 12):
            await pg.locator('.uni-g').nth(g - 6).click(); await pg.wait_for_timeout(2000)
        ok('autoplay holds while a student clicks inside a slide', await pg.evaluate(ACTIVE) == 1, f'active {await pg.evaluate(ACTIVE)}')
        await pg.locator('.bk-src a').first.focus(); await pg.wait_for_timeout(12500)
        ok('autoplay holds while focus is inside a slide', await pg.evaluate(ACTIVE) == 1, f'active {await pg.evaluate(ACTIVE)}')
        await pg.locator('.uni-g').nth(2).focus(); await pg.keyboard.press('PageDown'); await pg.wait_for_timeout(1400)  # the sheet turnsanges
        ok('focus survives a keyboard move out of a slide', await pg.evaluate(ACTIVE) == 2 and await pg.evaluate("document.activeElement !== document.body"))
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(700)
        nb = pg.locator('.dk-next'); await nb.focus()
        for _ in range(6): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(120)
        ok('focus survives pressing Next stop to the end', await pg.evaluate("document.activeElement !== document.body"))
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(300)
        nx = pg.get_by_role('button', name='Next stop', exact=True); await nx.focus()
        for _ in range(6): await pg.keyboard.press('Enter'); await pg.wait_for_timeout(120)
        await pg.wait_for_timeout(1500)  # the last sheet lands
        ok('focus survives the Next arrow at the last stop', await pg.evaluate(ACTIVE) == 5 and await pg.evaluate("document.activeElement !== document.body"))
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(300); await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(900)
        fits = []
        for g in range(6, 13):
            await pg.get_by_role('radio', name=f'Grade {g}', exact=False).first.click(); await pg.wait_for_timeout(900)
            fits.append(await pg.evaluate("(() => [...document.querySelectorAll('.bk-static')].every((c) => getComputedStyle(c).display === 'none' || c.firstElementChild.scrollHeight <= c.clientHeight + 1))()"))
        ok('every grade\'s pages fit the book with no scrolling', all(fits), str(fits))
        box = await pg.locator('.bk').bounding_box()
        await pg.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2); await pg.mouse.wheel(0, 120); await pg.wait_for_timeout(1400)
        ok('wheel over the book moves to the next stop', await pg.evaluate(ACTIVE) == 2)
        await pg.wait_for_timeout(1500)
        h0 = await pg.evaluate("document.querySelector('.climb-hiker').style.top"); await pg.wait_for_timeout(1800)
        h1 = await pg.evaluate("document.querySelector('.climb-hiker').style.top"); await pg.wait_for_timeout(1200)
        ok('the hiker treks up the mountain and reaches a camp', h0 != h1 and await pg.locator('.mtn-camp.is-reached').count() >= 1, f'{h0} → {h1}')
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(300)
        await pg.wait_for_timeout(700); sl = pg.locator('.dk-track > .dk-slide .bu input[type=range]'); await sl.focus()
        for _ in range(39): await pg.keyboard.press('ArrowRight')
        await pg.wait_for_timeout(300)
        ok('focus survives solving the try-it by keyboard', await pg.locator('.bu.is-solved').count() == 1 and await pg.evaluate("document.activeElement !== document.body"))
        await pg.evaluate("document.activeElement.blur()")  # the try-it check above left focus on the slider
        await pg.keyboard.press('Home'); await pg.wait_for_timeout(1500)
        await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(200)
        air = await pg.evaluate("[...document.querySelectorAll('.dk-track > .dk-slide')].map(s => s.dataset.fly || '').join(',')")
        rig = await pg.evaluate("[...document.querySelectorAll('.fold-rig')].map(r => r.className + ':' + r.querySelectorAll('.fold-p').length).join(' ')")
        ok('a move folds the sheet in three while the next one waits', rig == 'fold-rig out:3' and air == ',wait,,,,', f'{rig} | {air}')
        await pg.wait_for_timeout(650)
        rig = await pg.evaluate("[...document.querySelectorAll('.fold-rig')].map(r => r.className).join(' ')")
        ok('then the next sheet unfolds', rig == 'fold-rig in', rig)
        await pg.wait_for_timeout(1000)
        flat = await pg.evaluate("getComputedStyle(document.querySelector('.dk-track > .dk-slide.is-active')).transform")
        ok('the new sheet lies flat with no fold left over', await pg.evaluate(ACTIVE) == 1 and await pg.locator('[data-fly], .fold-rig').count() == 0 and flat == 'none', flat)
        for _ in range(3): await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(90)
        await pg.wait_for_timeout(1800)
        ok('three quick presses land three stops on, every sheet open', await pg.evaluate(ACTIVE) == 4 and await pg.locator('[data-fly], .fold-rig').count() == 0, f'active {await pg.evaluate(ACTIVE)}')
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(350)  # the sheet is still folding
        await pg.keyboard.press('ArrowLeft'); await pg.wait_for_timeout(1800)
        ok('a press mid-fold moves on cleanly, one fold at a time', await pg.evaluate(ACTIVE) == 2 and await pg.locator('[data-fly], .fold-rig').count() == 0 and await pg.locator('.dk-track > .dk-slide.is-active').is_visible(), f'active {await pg.evaluate(ACTIVE)}')
        await pg.mouse.move(700, 420); await pg.mouse.down()
        for x in range(700, 560, -14): await pg.mouse.move(x, 422); await pg.wait_for_timeout(16)
        held = await pg.evaluate("document.querySelector('.dk-track > .dk-slide.is-active').style.transform")
        await pg.wait_for_timeout(300); await pg.mouse.up(); await pg.wait_for_timeout(800)
        ok('a drag picks the sheet up under the finger, a short one settles it back', 'translate3d(-' in held and await pg.evaluate(ACTIVE) == 2
           and await pg.evaluate("getComputedStyle(document.querySelector('.dk-track > .dk-slide.is-active')).transform") == 'none', held[:60])
        ok('the top bar has no stop menu', await pg.locator('.dk-top nav, .dk-topnav').count() == 0)
        await pg.keyboard.press('End'); await pg.wait_for_timeout(2600)
        go = await pg.locator('.sum-go').bounding_box(); li = await pg.locator('.sum-login').bounding_box()
        ok('summit buttons sit side by side, same height, not overlapping', abs(go['height'] - li['height']) < 1 and go['x'] + go['width'] <= li['x'] + 1, f'{go} {li}')
        ok('pinch-zoom stays available on touch', 'pinch-zoom' in await pg.evaluate("getComputedStyle(document.querySelector('.dk')).touchAction"))
        await ctx.close()

        OVERLAP = """() => {
          const vis = el => { const s = getComputedStyle(el), r = el.getBoundingClientRect(); return s.visibility !== 'hidden' && +s.opacity > 0.05 && r.width > 0 && r.height > 0; };
          const chrome = [...document.querySelectorAll('.dk-brand,.dk-auth,.dk-next,.dk-controls,.dk-cta')].filter(vis).map(e => [e.className, e.getBoundingClientRect()]);
          const pane = document.querySelector('.dk-track > .dk-slide.is-active');
          const bad = [];
          for (const el of pane.querySelectorAll('h1,h2,.dk-lead,button,input,a,.bu-explain,.sum-catch')) {
            if (!vis(el)) continue;
            let r = el.getBoundingClientRect();
            const clip = el.closest('.bk-page');  // clipped page content is not hidden by the bars
            if (clip) { const c = clip.getBoundingClientRect(); if (r.bottom <= c.top + 2 || r.top >= c.bottom - 2) continue; r = { left: r.left, right: r.right, top: Math.max(r.top, c.top), bottom: Math.min(r.bottom, c.bottom) }; }
            if (r.top < -1 || r.bottom > innerHeight + 1 || r.left < -1 || r.right > innerWidth + 1) { bad.push((el.className || el.tagName) + ' off-screen'); continue; }
            for (const [n, c] of chrome) if (r.left < c.right - 2 && r.right > c.left + 2 && r.top < c.bottom - 2 && r.bottom > c.top + 2) bad.push((el.className || el.tagName) + ' under ' + n);
          }
          return bad;
        }"""
        for w, h in ((360, 640), (320, 568), (844, 390)):
            ctx, pg = await fresh(w, h)
            await pg.keyboard.press('ArrowRight'); await pg.wait_for_timeout(1400)
            cut = []
            for g in range(6, 13):
                await pg.evaluate(f"[...document.querySelectorAll('.uni-g')][{g - 6}].click()"); await pg.wait_for_timeout(900)  # let the tiles finish dealing in
                if not await pg.evaluate("(() => [...document.querySelectorAll('.bk-static')].every((c) => getComputedStyle(c).display === 'none' || c.firstElementChild.scrollHeight <= c.clientHeight + 1))()"): cut.append(g)
            ok(f'{w}×{h}: no grade\'s subjects are cut off in the book', not cut, f'cut: {cut}')
            await ctx.close()
        ctx, pg = await fresh(1440, 900)
        await pg.get_by_role('button', name='Pause the slides').click()
        await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('ArrowRight')
        await pg.get_by_role('button', name='Play the slides').click(); await pg.wait_for_timeout(200)
        boss = False
        for _ in range(26):
            await pg.wait_for_timeout(500)
            if await pg.evaluate(ACTIVE) != 2: break
            boss = boss or await pg.locator('.mtn-boss.is-reached').count() == 1
        ok('on autoplay the hiker reaches the boss test before the stop moves on', boss)
        await ctx.close()
        for w, h in ((844, 390), (320, 568), (390, 844), (1366, 768), (1440, 900)):
            ctx, pg = await fresh(w, h)
            await pg.get_by_role('button', name='Pause the slides').click()
            found = []
            for i in range(6):
                if i: await pg.keyboard.press('ArrowRight')
                await pg.wait_for_timeout(1100)
                if i == 3:
                    await pg.evaluate("document.querySelector('.bu-show').click()"); await pg.wait_for_timeout(1800)
                found += [f'{i}:{x}' for x in await pg.evaluate(OVERLAP)]
            ok(f'{w}×{h}: nothing hides under the bars or off-screen (try-it solved)', not found, '; '.join(found[:5]))
            await ctx.close()
        await b.close()
    print(f"\n{sum(c for _, c in R)}/{len(R)} passed")
asyncio.run(main())
