// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { app, request, pool, resetDatabase, accounts, loginAs, validItem } from '../helpers/api.js';

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==',
  'base64'
);

async function seededItem(title) {
  const [rows] = await pool.query('SELECT id FROM items WHERE title = ? LIMIT 1', [title]);
  return rows[0].id;
}

describe('items API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('lists approved items for anonymous visitors and hides pending ones', async () => {
    const res = await request(app).get('/api/items');
    expect(res.status).toBe(200);
    expect(res.body.items.length).toBeGreaterThan(0);
    expect(res.body.items.every((item) => item.approved)).toBe(true);
    expect(res.body.items[0].claims).toEqual([]);
  });

  it('lets a new listing be pending when auto-approval is off', async () => {
    const admin = request.agent(app);
    await loginAs(admin, accounts.admin.email, accounts.admin.password);
    const off = await admin.put('/api/settings').send({ autoApprove: false });
    expect(off.status).toBe(200);
    expect(off.body.settings.autoApprove).toBe(false);

    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const created = await owner.post('/api/items').field(validItem);
    expect(created.status).toBe(201);
    expect(created.body.item.approved).toBe(false);

    const anonymous = await request(app).get(`/api/items/${created.body.item.id}`);
    expect(anonymous.status).toBe(404);
    const own = await owner.get(`/api/items/${created.body.item.id}`);
    expect(own.status).toBe(200);
    const asAdmin = await admin.get(`/api/items/${created.body.item.id}`);
    expect(asAdmin.status).toBe(200);

    const approved = await admin.patch(`/api/items/${created.body.item.id}`).send({ approved: true });
    expect(approved.status).toBe(200);
    expect(approved.body.item.approved).toBe(true);
    const nowPublic = await request(app).get(`/api/items/${created.body.item.id}`);
    expect(nowPublic.status).toBe(200);
  });

  it('requires login and validates fields when creating an item', async () => {
    const anonymous = await request(app).post('/api/items').send(validItem);
    expect(anonymous.status).toBe(401);

    const agent = request.agent(app);
    await loginAs(agent, accounts.maya.email, accounts.maya.password);

    const cases = [
      [{ ...validItem, type: 'stolen' }, 'Please choose whether the item was lost or found.'],
      [{ ...validItem, title: 'abc' }, 'Please give the item a clear title (at least 4 characters).'],
      [{ ...validItem, category: 'Nope' }, 'Please choose a category.'],
      [{ ...validItem, location: 'Nope' }, 'Please choose where it was lost or found.'],
      [{ ...validItem, date: '2025-02-31' }, 'Please choose a date.'],
      [{ ...validItem, date: '2999-01-01' }, 'The date cannot be in the future.'],
      [
        { ...validItem, description: 'too short' },
        'Please describe the item in a little more detail (at least 15 characters).'
      ],
      [{ ...validItem, contactEmail: 'bad' }, 'Please enter a valid contact email.']
    ];
    for (const [body, message] of cases) {
      const res = await agent.post('/api/items').field(body);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(message);
    }
  });

  it('creates an item with an uploaded photo and serves it back', async () => {
    const agent = request.agent(app);
    await loginAs(agent, accounts.maya.email, accounts.maya.password);
    const res = await agent
      .post('/api/items')
      .field(validItem)
      .attach('photo', PNG, { filename: 'photo.png', contentType: 'image/png' });
    expect(res.status).toBe(201);
    expect(res.body.item.photo).toMatch(/^\/uploads\/[a-f0-9]+\.png$/);
    expect(res.body.item.approved).toBe(true);
    expect(res.body.item.ownerId).toBeTruthy();

    const image = await request(app).get(res.body.item.photo);
    expect(image.status).toBe(200);
    expect(image.headers['content-type']).toMatch(/image\/png/);

    const del = await agent.delete(`/api/items/${res.body.item.id}`);
    expect(del.status).toBe(204);
    const missing = await request(app).get(res.body.item.photo);
    expect(missing.status).toBe(404);
  });

  it('rejects files that are not real images', async () => {
    const agent = request.agent(app);
    await loginAs(agent, accounts.maya.email, accounts.maya.password);
    const notImage = await agent
      .post('/api/items')
      .field(validItem)
      .attach('photo', Buffer.from('hello world this is text'), {
        filename: 'fake.png',
        contentType: 'image/png'
      });
    expect(notImage.status).toBe(400);
    expect(notImage.body.error.message).toBe('That file does not look like an image.');

    const wrongType = await agent
      .post('/api/items')
      .field(validItem)
      .attach('photo', PNG, { filename: 'photo.gif', contentType: 'image/gif' });
    expect(wrongType.status).toBe(400);
    expect(wrongType.body.error.message).toBe('That file does not look like an image.');
  });

  it('updates status and enforces ownership or moderator rights', async () => {
    const id = await seededItem('Navy blue hoodie, size M');
    const owner = request.agent(app);
    await loginAs(owner, accounts.daniel.email, accounts.daniel.password);
    const other = request.agent(app);
    await loginAs(other, accounts.maya.email, accounts.maya.password);

    const forbidden = await other.patch(`/api/items/${id}`).send({ status: 'resolved' });
    expect(forbidden.status).toBe(403);
    const empty = await owner.patch(`/api/items/${id}`).send({});
    expect(empty.status).toBe(400);
    const badStatus = await owner.patch(`/api/items/${id}`).send({ status: 'claimed' });
    expect(badStatus.status).toBe(400);
    const notAdmin = await owner.patch(`/api/items/${id}`).send({ approved: false });
    expect(notAdmin.status).toBe(403);

    const resolved = await owner.patch(`/api/items/${id}`).send({ status: 'resolved' });
    expect(resolved.status).toBe(200);
    expect(resolved.body.item.status).toBe('resolved');
    const reopened = await owner.patch(`/api/items/${id}`).send({ status: 'open' });
    expect(reopened.body.item.status).toBe('open');

    const missing = await owner.patch('/api/items/i_missing').send({ status: 'open' });
    expect(missing.status).toBe(404);
  });

  it('deletes items for the owner or an admin only', async () => {
    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const created = await owner.post('/api/items').field(validItem);
    const id = created.body.item.id;
    const other = request.agent(app);
    await loginAs(other, accounts.daniel.email, accounts.daniel.password);

    const forbidden = await other.delete(`/api/items/${id}`);
    expect(forbidden.status).toBe(403);
    const admin = request.agent(app);
    await loginAs(admin, accounts.admin.email, accounts.admin.password);
    const removed = await admin.delete(`/api/items/${id}`);
    expect(removed.status).toBe(204);
    const missing = await admin.delete(`/api/items/${id}`);
    expect(missing.status).toBe(404);
  });
});
