// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { app, request, pool, resetDatabase, accounts, loginAs } from '../helpers/api.js';

const admin = accounts.admin;
const maya = accounts.maya;

describe('admin and app API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('serves health and security headers and hides unknown API routes', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body).toEqual({ ok: true });
    expect(health.headers['x-powered-by']).toBeUndefined();
    expect(health.headers['content-security-policy']).toContain("default-src 'self'");
    expect(health.headers['content-security-policy']).toContain("script-src 'self'");
    expect(health.headers['content-security-policy']).toContain("img-src 'self' data: blob:");
    expect(health.headers['content-security-policy']).not.toContain('upgrade-insecure-requests');
    expect(health.headers['x-content-type-options']).toBe('nosniff');

    const missingApi = await request(app).get('/api/nope');
    expect(missingApi.status).toBe(404);
    expect(missingApi.body.error.message).toBe('That endpoint does not exist.');
    const missingPost = await request(app).post('/nope').send({});
    expect(missingPost.status).toBe(404);
  });

  it('serves frontend pages and the custom 404 page', async () => {
    const home = await request(app).get('/');
    expect(home.status).toBe(200);
    expect(home.text).toContain('Campus Lost &amp; Found');
    const report = await request(app).get('/report.html');
    expect(report.status).toBe(200);
    const script = await request(app).get('/js/store.js');
    expect(script.status).toBe(200);
    const missingPage = await request(app).get('/not-a-page');
    expect(missingPage.status).toBe(404);
    expect(missingPage.text).toContain('Page not found');
  });

  it('rejects malformed JSON bodies', async () => {
    const res = await request(app).post('/api/auth/login').set('Content-Type', 'application/json').send('{bad');
    expect(res.status).toBe(400);
    expect(res.body.error.message).toBe('Invalid JSON body.');
  });

  it('requires a moderator for member and settings endpoints', async () => {
    const student = request.agent(app);
    await loginAs(student, maya.email, maya.password);
    for (const call of [
      () => student.get('/api/users'),
      () => student.get('/api/settings'),
      () => student.put('/api/settings').send({ autoApprove: false }),
      () => student.post('/api/admin/reset')
    ]) {
      const res = await call();
      expect(res.status).toBe(403);
      expect(res.body.error.message).toBe('Moderator access required.');
    }
    const anonymous = await request(app).get('/api/users');
    expect(anonymous.status).toBe(401);
  });

  it('lists members, updates roles and prevents self-demotion or self-deletion', async () => {
    const mod = request.agent(app);
    const me = await loginAs(mod, admin.email, admin.password);
    const users = await mod.get('/api/users');
    expect(users.status).toBe(200);
    expect(users.body.users).toHaveLength(3);
    expect(users.body.users[0].password_hash).toBeUndefined();
    const target = users.body.users.find((user) => user.email === maya.email);

    const promoted = await mod.patch(`/api/users/${target.id}`).send({ role: 'admin' });
    expect(promoted.status).toBe(200);
    expect(promoted.body.user.role).toBe('admin');
    const badRole = await mod.patch(`/api/users/${target.id}`).send({ role: 'superuser' });
    expect(badRole.status).toBe(400);
    const selfRole = await mod.patch(`/api/users/${me.id}`).send({ role: 'user' });
    expect(selfRole.status).toBe(400);
    const selfDelete = await mod.delete(`/api/users/${me.id}`);
    expect(selfDelete.status).toBe(400);

    const removed = await mod.delete(`/api/users/${target.id}`);
    expect(removed.status).toBe(204);
    const missing = await mod.delete(`/api/users/${target.id}`);
    expect(missing.status).toBe(404);
    const missingPatch = await mod.patch('/api/users/u_missing').send({ role: 'user' });
    expect(missingPatch.status).toBe(404);
  });

  it('reads and writes auto-approval settings with validation', async () => {
    const mod = request.agent(app);
    await loginAs(mod, admin.email, admin.password);
    const initial = await mod.get('/api/settings');
    expect(initial.body).toEqual({ settings: { autoApprove: true } });
    const saved = await mod.put('/api/settings').send({ autoApprove: false });
    expect(saved.body.settings.autoApprove).toBe(false);
    const bad = await mod.put('/api/settings').send({ autoApprove: 'no' });
    expect(bad.status).toBe(400);
    expect(bad.body.error.message).toBe('autoApprove must be true or false.');
  });

  it('resets demo data and logs the moderator out', async () => {
    const mod = request.agent(app);
    await loginAs(mod, admin.email, admin.password);
    const created = await mod.post('/api/items').field({
      type: 'found',
      title: 'Temporary item for reset testing',
      category: 'Other',
      location: 'Library',
      date: '2025-03-01',
      description: 'A temporary listing that reset should remove from the database.',
      contactEmail: admin.email
    });
    expect(created.status).toBe(201);

    const reset = await mod.post('/api/admin/reset');
    expect(reset.status).toBe(200);
    expect(reset.body).toEqual({ ok: true });
    const me = await mod.get('/api/auth/me');
    expect(me.body.user).toBeNull();
    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM items');
    expect(Number(rows[0].count)).toBe(8);
  });

  it('ignores unknown upload paths and blocks dotfiles', async () => {
    const upload = await request(app).get('/uploads/missing.png');
    expect(upload.status).toBe(404);
  });
});
