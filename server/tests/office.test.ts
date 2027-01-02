import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { inDays, setup, verifiedStudent } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.pool.end());

const login = { email: 'pema@example.com', password: 'chiya2083' };
/** The same student on a second device. */
async function second() { const a = await ctx.agent(); await a.post('/auth/login').set('User-Agent', 'Phone').send(login).expect(200); return a; }

describe('PUT /auth/me', () => {
  it('changes only what is sent, and it is there after logging in again', async () => {
    const { agent } = await verifiedStudent(ctx, { phone: '9812345678' });
    await agent.put('/auth/me').send({ name: ' Pema S. ', guide: 'newar', settings: { outfit: 'trek', board: false } }).expect(200);
    await agent.put('/auth/me').send({ examDate: inDays(40), settings: { sound: { music: false, effects: true, musicVolume: 0.2, effectsVolume: 1, voice: false, voiceVolume: 0.5 } } }).expect(200);
    const { user } = (await (await second()).get('/auth/me').expect(200)).body;
    expect(user).toMatchObject({ name: 'Pema S.', phone: '+9779812345678', profile: { guide: 'newar', examDate: inDays(40), examDateExact: true }, settings: { outfit: 'trek', board: false, sound: { music: false, voice: false } } });
    expect((await agent.put('/auth/me').send({ phone: '' }).expect(200)).body.user.phone).toBeNull();
  });

  it('refuses what it does not know, and anyone signed out', async () => {
    const { agent } = await verifiedStudent(ctx);
    for (const bad of [{}, { xp: 9999 }, { email: 'a@b.co' }, { name: 'x' }, { guide: 'king' }, { settings: { outfit: 'crown' } }, { settings: { xp: 1 } }, { settings: { speed: 9 } }, { phone: '123' }]) await agent.put('/auth/me').send(bad).expect(400);
    await (await ctx.agent()).put('/auth/me').send({ name: 'Somebody' }).expect(401);
  });
});

describe('password, devices and deletion', () => {
  it('changes the password only with the current one, and signs out the other devices', async () => {
    const { agent } = await verifiedStudent(ctx), phone = await second();
    expect((await agent.post('/auth/me/password').send({ current: 'wrong1234', password: 'newpass99' }).expect(400)).body).toMatchObject({ code: 'invalid_credentials', field: 'current' });
    await agent.post('/auth/me/password').send({ current: login.password, password: 'short' }).expect(400);
    await agent.post('/auth/me/password').send({ current: login.password, password: login.password }).expect(400);
    await phone.get('/auth/me').expect(200);
    await agent.post('/auth/me/password').send({ current: login.password, password: 'newpass99' }).expect(204);
    await agent.get('/auth/me').expect(200);
    await phone.get('/auth/me').expect(401);
    const again = await ctx.agent();
    await again.post('/auth/login').send(login).expect(401);
    await again.post('/auth/login').send({ ...login, password: 'newpass99' }).expect(200);
  });

  it('lists the devices and ends one, never another student’s', async () => {
    const { agent } = await verifiedStudent(ctx), phone = await second();
    await phone.post('/auth/refresh').expect(200); // still one line
    const { agent: other } = await verifiedStudent(ctx, { email: 'other@example.com' });
    const { devices } = (await agent.get('/auth/me/devices').expect(200)).body as { devices: { id: string; current: boolean; userAgent: string }[] };
    expect(devices.map((d) => d.current)).toEqual([true, false]);
    await other.post('/auth/me/devices/end').send({ id: devices[1]?.id }).expect(204);
    await phone.get('/auth/me').expect(200);
    await agent.post('/auth/me/devices/end').send({ id: devices[1]?.id }).expect(204);
    await phone.get('/auth/me').expect(401);
    const tablet = await second();
    await agent.post('/auth/me/devices/end').send({}).expect(204);
    await tablet.get('/auth/me').expect(401);
    await agent.get('/auth/me').expect(200);
    await other.get('/auth/me').expect(200);
  });

  it('deletes the account only with the password, and everything with it', async () => {
    const { agent } = await verifiedStudent(ctx);
    await verifiedStudent(ctx, { email: 'other@example.com' });
    await agent.post('/auth/me/delete').send({ password: 'wrong1234' }).expect(400);
    await agent.post('/auth/me/delete').send({ password: login.password }).expect(204);
    await agent.get('/auth/me').expect(401);
    await (await ctx.agent()).post('/auth/login').send(login).expect(401);
    expect((await ctx.pool.query('SELECT email FROM users')).rows).toEqual([{ email: 'other@example.com' }]);
    expect((await ctx.pool.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n).toBe(1);
  });
});
