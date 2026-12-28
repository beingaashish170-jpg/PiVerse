import asyncio, glob, os, re, subprocess, time
from playwright.async_api import async_playwright, expect

"""
End-to-end check of every auth flow in a real browser, against a running server (dev mail mode) and Vite.
  pip install playwright && playwright install chromium
  E2E_DB_URL=postgresql://piverse_app:PASS@localhost:5432/piverse_e2e python e2e/auth-flow.py
Use a throwaway database: the test signs up pema@example.com and tashi@example.com.
"""
APP = os.environ.get('E2E_APP', 'http://localhost:5173')
MAIL = os.environ.get('E2E_MAIL_DIR', os.path.join(os.path.dirname(__file__), '..', 'server', '.dev-mail'))
DB = os.environ['E2E_DB_URL']
CHROME = os.environ.get('E2E_CHROME')  # optional path to a Chrome binary
def psql(q): return subprocess.run(['psql', DB, '-Atc', q], capture_output=True, text=True).stdout.strip()

def code_for(email, after):
    for _ in range(40):
        files = sorted(f for f in glob.glob(f'{MAIL}/*.txt') if os.path.getmtime(f) >= after and f'To: {email}' in open(f).read())
        if files: return re.search(r'\b(\d{6})\b', open(files[-1]).read().split('\n\n',1)[1]).group(1)
        time.sleep(0.25)
    raise Exception('no mail for '+email)

# a real photo for the upload: a 640 x 480 JPEG made with Pillow
PHOTO = '/tmp/e2e/face.jpg'
if not os.path.exists(PHOTO):
    from PIL import Image, ImageDraw
    os.makedirs('/tmp/e2e', exist_ok=True)
    im = Image.new('RGB', (640, 480), (90, 140, 200)); ImageDraw.Draw(im).ellipse((220, 120, 420, 360), fill=(200, 150, 110)); im.save(PHOTO, quality=90)

results = []
def ok(name, cond): results.append((name, bool(cond))); print(('PASS ' if cond else 'FAIL ') + name)

async def signup(page, email, name='Pema Sherpa', verify=True, photo=False):
    await page.goto(APP + '/signup'); await page.evaluate('sessionStorage.clear()'); await page.reload()
    await page.get_by_role('radiogroup', name='Pick your guide').get_by_role('radio').nth(2).click()
    if photo: await page.locator('.photo-pick input[type=file]').set_input_files(PHOTO)
    await page.locator('input[name=name]').fill(name)
    if photo: await expect(page.locator('.tp-face img')).to_be_visible()
    await page.get_by_role('button', name='Continue').click()
    await page.get_by_role('radiogroup', name='Grade').get_by_role('radio', name='Grade 11').click()
    await page.get_by_role('button', name='Continue').click()
    await page.get_by_role('radiogroup', name='Stream').get_by_role('radio').first.click()
    await page.get_by_role('button', name='Continue').click()
    await page.locator('label.departure').nth(1).click()
    await expect(page.locator('.exam-count')).to_contain_text('days')
    await page.locator('.aims label.choice').first.click()
    await page.get_by_role('button', name='Continue').click()
    await page.get_by_label('Email').fill(email)
    await page.get_by_label('Mobile number (optional)').fill('+977 981-234-5678')
    await page.get_by_label('Create a password').fill('chiya2083')
    await page.locator('label.agree input').check(force=True)
    t = time.time() - 1
    await page.get_by_role('button', name='Create account').click()
    try:
        await expect(page.get_by_role('heading', name='Check your email.')).to_be_visible()
    except Exception:
        await page.screenshot(path='/tmp/e2e/fail.png'); print('ERRORS:', await page.locator('.field-error, .form-error').all_inner_texts()); raise
    if not verify: return
    code = code_for(email, t)
    await page.get_by_label('6-digit code').fill('000000' if code != '000000' else '111111')
    await page.get_by_role('button', name='Confirm email').click()
    await expect(page.locator('.field-error')).to_contain_text('wrong or has expired')
    await page.get_by_label('6-digit code').fill(code)
    await page.get_by_role('button', name='Confirm email').click()
    await expect(page.get_by_role('heading', name='Your first stop.')).to_be_visible()

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(**({'executable_path': CHROME} if CHROME else {}))
        ctx = await b.new_context(viewport={'width':1280,'height':860}, reduced_motion='reduce')  # the bus rocks and its passengers sway; reduced motion holds them still to click
        page = await ctx.new_page()
        errs=[]; page.on('pageerror', lambda e: errs.append(str(e)))

        # 1 sign up + verify + warm-up + ticket + ride to Home
        await signup(page, 'pema@example.com', photo=True)
        await page.screenshot(path='/tmp/e2e/1-warmup.png')
        await page.get_by_role('button', name='Skip for now').click()
        await page.get_by_role('button', name='Go to my route').click()
        await page.wait_for_url('**/piverse')
        await expect(page.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        ok('signup → verify → PiVerse', True)
        ok('PiVerse is the bus: five passengers to visit and the door, no scroll', await page.locator('a.bus-pax').count() == 5 and await page.locator('[data-place="gate"]').count() == 1
           and await page.evaluate('document.documentElement.scrollHeight <= innerHeight') and await page.locator('.bus-guide-hit').count() == 1)
        if await page.get_by_role('button', name='Skip').count(): await page.get_by_role('button', name='Skip').click()
        await page.locator('[data-place="tea"]').click(); await page.wait_for_url('**/piverse/chiya-pasal')
        await page.get_by_role('link', name='PiVerse').click(); await page.wait_for_url('**/piverse')
        await expect(page.locator('a.bus-pax')).to_have_count(5)
        ok('a place opens with a zoom and Back returns to PiVerse', True)
        # the driver asks where to; the gateway's passes come from the profile, never a fixed list
        subs = psql("select array_to_string(subjects, ',') from users where email='pema@example.com'").split(',')
        await page.locator('[data-place="tickets"]').click()
        await expect(page.locator('.db')).to_have_count(2)
        await page.get_by_role('button', name='Back to my seat').click(); await expect(page.locator('.db')).to_have_count(0)
        ok('the driver offers two destinations, in the bus', '/piverse' == page.url[-8:])
        await page.locator('[data-place="tickets"]').click()
        await page.locator('.db.is-trek').click(); await page.wait_for_url('**/piverse/trek')
        await expect(page.locator('.tk')).to_have_count(len(subs))
        ok('the gateway has one pass per profile subject', len(subs) >= 1)
        await page.locator('.tk').first.click(); await page.wait_for_url(f'**/piverse/climb/{subs[0]}', timeout=10000)
        await expect(page.locator('a.camp')).to_have_count(5)
        labels = await page.locator('a.camp').evaluate_all('els => els.map(e => e.getAttribute("aria-label"))')
        ok('a subject with no chapters yet shows only labelled sample camps', len(labels) == 5 and all(l.startswith('Sample camp') for l in labels))
        await page.get_by_role('button', name='Back to the bus').click(); await page.wait_for_url('**/piverse')
        # camps come from the admin's curriculum: move Pema to Grade 10 (seeded with Mathematics) and publish its first level
        psql("update users set grade = 10, subjects = array_append(subjects, 'maths') where email='pema@example.com'")
        psql("""insert into level_content (node_id, draft, published, published_at)
                select id, '{"blocks":[{"id":"t1","type":"question","question":{"kind":"truefalse","prompt":"A set can be empty.","marks":1,"correct":true,"explanation":""}}]}', '{"blocks":[{"id":"t1","type":"question","question":{"kind":"truefalse","prompt":"A set can be empty.","marks":1,"correct":true,"explanation":""}}]}', now()
                from curriculum_nodes where kind = 'topic' and title = 'Set language and Venn diagrams'""")
        await page.reload(); await expect(page.locator('a.bus-pax')).to_have_count(5)
        if await page.get_by_role('button', name='Skip').count(): await page.get_by_role('button', name='Skip').click()
        await page.locator('[data-place="tickets"]').click()
        await page.locator('.db.is-trek').click(); await page.wait_for_url('**/piverse/trek')
        await page.get_by_role('button', name='Mathematics, Grade 10').click(); await page.wait_for_url('**/piverse/climb/maths', timeout=10000)
        camps = page.locator('a.camp')
        await expect(camps.first).to_be_visible(timeout=10000)
        ok('a pass opens one mountain with a camp per real chapter', await camps.count() == 15
           and await page.evaluate('document.documentElement.scrollHeight <= innerHeight'))
        await page.get_by_role('button', name='Skip').click()
        await page.locator('.mt-guide').click(); await expect(page.locator('.mt-say')).to_be_visible()
        await page.locator('.mt-say-x').click(); await expect(page.locator('.mt-say')).to_have_count(0)
        await page.locator('a.camp.is-current').click(); await page.get_by_role('button', name='Enter camp').click(); await page.wait_for_url('**/piverse/climb/maths/camp/**')
        await expect(page.locator('.cp-level.is-current')).to_have_count(1)
        await page.go_back(); await page.wait_for_url('**/piverse/climb/maths')
        await page.locator('a.mt-bus').click(); await page.wait_for_url('**/piverse')
        await expect(page.locator('a.bus-pax')).to_have_count(5)
        ok('guide talks, a camp opens its chapter, and the parked bus rides you back', True)
        ok('guide, exam date and photo saved', psql("select guide||'|'||(exam_date - current_date between 85 and 95)::text||'|'||exam_date_exact::text||'|'||(octet_length(photo) between 2000 and 65536)::text from users where email='pema@example.com'") == 'newar|true|false|true')
        ok('phone stored normalised, not verified', psql("select phone||'|'||coalesce(phone_verified_at::text,'null') from users where email='pema@example.com'") == '+9779812345678|null')
        await page.screenshot(path='/tmp/e2e/2-home.png')
        ls = await page.evaluate('JSON.stringify(localStorage)')
        ok('no tokens in localStorage or document.cookie', 'eyJ' not in ls and 'piverse_' not in await page.evaluate('document.cookie'))
        uid = psql("select id from users where email='pema@example.com'")
        
        # 2 browser refresh keeps the session
        await page.reload(); await expect(page.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        ok('refresh keeps session', True)
        await page.goto(APP + '/piverse/leaderboard?demo=progress'); await expect(page.locator('.tb-chip.xp b')).to_have_text('640', timeout=10000)
        ok('beta progress + XP still work (demo=progress)', f'piverse:mock-progress:{uid}' in await page.evaluate('JSON.stringify(Object.keys(localStorage))'))
        await page.goto(APP + '/piverse'); await expect(page.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        ok('PiVerse has no header: the square is the whole screen', await page.locator('.topbar').count() == 0)

        # 3 multi-tab: access cookie expires, three tabs reload at once
        t2 = await ctx.new_page(); t3 = await ctx.new_page()
        for t in (t2, t3): await t.goto(APP + '/piverse'); await expect(t.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        before = psql("select count(*) from sessions where revoked_at is null")
        await ctx.clear_cookies(name='piverse_at')
        await asyncio.gather(page.reload(), t2.reload(), t3.reload())
        for t in (page, t2, t3): await expect(t.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        fam = psql("select count(*) filter (where revoked_at is null) || '/' || count(*) from sessions where family_id=(select family_id from sessions order by created_at desc limit 1)")
        ok(f'3 tabs refresh at once, nobody logged out (live/total in family {fam})', fam.startswith('1/'))
        # 4 log out in one tab (from the office) -> the others follow
        await page.goto(APP + '/piverse/office')
        ok('photo shows in the office', await page.locator('.om-photo img').count() == 1)
        await page.get_by_role('main').get_by_role('button', name='Log out').click()
        await page.wait_for_url(APP + '/')
        await expect(t2).to_have_url(re.compile('/login'), timeout=5000)
        ok('logout in one tab signs out the other tabs', True)
        ok('session revoked in DB', psql("select count(*) from sessions where revoked_at is null") == '0')
        await t2.close(); await t3.close()
        await page.goto(APP + '/dashboard'); await page.wait_for_url('**/login')
        ok('protected route redirects to login when signed out', True)

        # 5 login: wrong then right
        await page.get_by_label('Email').fill('Pema@Example.com'); await page.get_by_label('Password').fill('wrong1234')
        await page.get_by_role('button', name='Log in').click()
        await expect(page.locator('.form-error')).to_contain_text('don’t match')
        await page.get_by_label('Password').fill('chiya2083'); await page.get_by_role('button', name='Log in').click()
        await page.wait_for_url('**/piverse'); await expect(page.get_by_text('नमस्ते, Pema!')).to_be_visible(timeout=10000)
        ok('login (wrong, then right)', True)
        await page.screenshot(path='/tmp/e2e/3-login-home.png')

        # 6 forgot password with another context (fresh browser)
        c2 = await b.new_context(viewport={'width':390,'height':844}); f = await c2.new_page()
        await f.goto(APP + '/forgot-password'); await f.get_by_label('Email').fill('pema@example.com')
        t = time.time() - 1; await f.get_by_role('button', name='Send code').click()
        await expect(f.get_by_role('heading', name='Check your email.')).to_be_visible()
        await f.screenshot(path='/tmp/e2e/4-reset-code.png')
        await f.get_by_label('6-digit code').fill(code_for('pema@example.com', t)); await f.get_by_role('button', name='Continue').click()
        await f.get_by_label('New password').fill('newroute2084'); await f.get_by_role('button', name='Save new password').click()
        await expect(f.get_by_role('heading', name='Password changed.')).to_be_visible()
        ok('forgot → code → new password', True)
        await page.reload(); await page.wait_for_url('**/login', timeout=10000)
        ok('reset signed out the other device', True)
        await page.get_by_label('Email').fill('pema@example.com'); await page.get_by_label('Password').fill('chiya2083'); await page.get_by_role('button', name='Log in').click()
        await expect(page.locator('.form-error')).to_be_visible(); ok('old password rejected', True)
        await page.get_by_label('Password').fill('newroute2084'); await page.get_by_role('button', name='Log in').click()
        await page.wait_for_url('**/piverse'); ok('new password works', True)
        # the bus door asks first, then logs out, like the office's Log out
        try: await page.get_by_role('button', name='Skip').first.click(timeout=6000)
        except Exception: pass
        door = page.locator('[data-place="gate"]'); box = await door.bounding_box()
        at_top = {'x': box['width'] / 2, 'y': box['height'] * .2}  # the seats in front hide the door's lower half, as on a real bus
        await door.click(position=at_top)
        await page.get_by_role('button', name='Stay on').click(); ok('door asks before logging out, and Stay on keeps you', '/piverse' in page.url)
        await door.click(position=at_top); await page.get_by_role('button', name='Get off').click()
        await page.wait_for_url(lambda u: not u.rstrip('/').endswith('/piverse'))
        ok('getting off the bus logs out (session revoked)', psql("select count(*) from sessions where revoked_at is null") == '0')
        await page.goto(APP + '/piverse'); await page.wait_for_url('**/login**')
        await page.get_by_label('Email').fill('pema@example.com'); await page.get_by_label('Password').fill('newroute2084'); await page.get_by_role('button', name='Log in').click()
        await page.wait_for_url('**/piverse')

        # 7 unverified account: login asks for the code
        c3 = await b.new_context(); u = await c3.new_page()
        await signup(u, 'tashi@example.com', name='Tashi Lama', verify=False)
        await u.goto(APP + '/login'); await u.get_by_label('Email').fill('tashi@example.com'); await u.get_by_label('Password').fill('chiya2083')
        t = time.time() - 1; await u.get_by_role('button', name='Log in').click()
        try:
            await expect(u.get_by_role('heading', name='Confirm your email first.')).to_be_visible()
        except Exception:
            await u.screenshot(path='/tmp/e2e/fail.png'); print('URL', u.url, await u.locator('.field-error, .form-error').all_inner_texts()); raise
        await u.screenshot(path='/tmp/e2e/5-unverified-login.png')
        mails = sorted(glob.glob(f'{MAIL}/*tashi*.txt'))
        code = re.search(r'\b(\d{6})\b', open(mails[-1]).read().split('\n\n',1)[1]).group(1)
        await u.get_by_label('6-digit code').fill(code); await u.get_by_role('button', name='Confirm and log in').click()
        await u.wait_for_url('**/piverse'); await expect(u.get_by_text('नमस्ते, Tashi!')).to_be_visible(timeout=10000)
        ok('unverified login → code → Home', True)
        ok('no page errors', not errs); print(errs[:3])
        await b.close()
    print(f"\n{sum(r for _,r in results)}/{len(results)} passed")

asyncio.run(main())
