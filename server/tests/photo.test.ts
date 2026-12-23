import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { setup, verifiedStudent } from './helpers.js';

let ctx: Awaited<ReturnType<typeof setup>>;
beforeEach(async () => { ctx = await setup(); });
afterEach(() => ctx.pool.end());

// smallest JPEG shape the server checks: SOI marker, a body, EOI marker
const jpeg = (size = 300) => Buffer.concat([Buffer.from([0xff, 0xd8, 0xff, 0xe0]), Buffer.alloc(size, 7), Buffer.from([0xff, 0xd9])]);

describe('PUT /auth/me/photo', () => {
  it('needs a session', async () => {
    const a = await ctx.agent();
    await a.put('/auth/me/photo').set('Content-Type', 'image/jpeg').send(jpeg()).expect(401);
  });

  it('stores a JPEG and returns it on the user as a data URL', async () => {
    const { agent } = await verifiedStudent(ctx);
    const img = jpeg();
    const res = await agent.put('/auth/me/photo').set('Content-Type', 'image/jpeg').send(img).expect(200);
    expect(res.body.user.photo).toBe(`data:image/jpeg;base64,${img.toString('base64')}`);
    const me = await agent.get('/auth/me').expect(200);
    expect(me.body.user.photo).toBe(res.body.user.photo);
  });

  it('rejects bytes that are not a JPEG, even when labelled as one', async () => {
    const { agent } = await verifiedStudent(ctx);
    const png = Buffer.from('89504e470d0a1a0a0000000d49484452', 'hex');
    const res = await agent.put('/auth/me/photo').set('Content-Type', 'image/jpeg').send(png).expect(400);
    expect(res.body.code).toBe('validation');
  });

  it('rejects other content types', async () => {
    const { agent } = await verifiedStudent(ctx);
    await agent.put('/auth/me/photo').set('Content-Type', 'application/json').send({ photo: 'x' }).expect(400);
  });

  it('rejects a photo over 64 KB', async () => {
    const { agent } = await verifiedStudent(ctx);
    const res = await agent.put('/auth/me/photo').set('Content-Type', 'image/jpeg').send(jpeg(70_000)).expect(413);
    expect(res.body.code).toBe('validation');
  });

  it('needs the CSRF header', async () => {
    const { agent } = await verifiedStudent(ctx);
    await agent.put('/auth/me/photo').set('X-CSRF-Token', 'wrong').set('Content-Type', 'image/jpeg').send(jpeg()).expect(403);
  });
});

describe('CORS', () => {
  it('lets the app origin send the photo PUT', async () => {
    const a = await ctx.agent();
    const res = await a.options('/auth/me/photo').set('Access-Control-Request-Method', 'PUT').set('Access-Control-Request-Headers', 'content-type,x-csrf-token');
    expect(res.headers['access-control-allow-methods']).toMatch(/PUT/);
  });
});
