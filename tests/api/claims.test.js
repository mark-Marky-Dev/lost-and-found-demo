// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { app, request, pool, resetDatabase, accounts, loginAs } from '../helpers/api.js';

const listingTitle = 'Black iPhone 13 with a blue case';
const idCardTitle = 'Student ID card — Priya Raman';
const message = 'It has a photo of my golden retriever on the lock screen.';

async function itemIdByTitle(title = listingTitle) {
  const [rows] = await pool.query('SELECT id FROM items WHERE title = ? LIMIT 1', [title]);
  return rows[0].id;
}

async function claimOn(agent, id, text = message) {
  return agent.post(`/api/items/${id}/claims`).send({ message: text });
}

async function registerStudent(agent, email) {
  const res = await agent.post('/api/auth/register').send({ name: 'Second Student', email, password: 'secret1' });
  expect(res.status).toBe(201);
  return res.body.user;
}

describe('claims API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('requires auth, validates the message and blocks self-claims', async () => {
    const id = await itemIdByTitle();
    const anonymous = await request(app).post(`/api/items/${id}/claims`).send({ message });
    expect(anonymous.status).toBe(401);

    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const short = await claimOn(owner, id, 'too short');
    expect(short.status).toBe(400);
    expect(short.body.error.message).toBe('Please add a little more detail to your claim.');
    const self = await claimOn(owner, id);
    expect(self.status).toBe(400);
    expect(self.body.error.message).toBe('You cannot claim your own listing.');

    const missing = await claimOn(owner, 'i_missing');
    expect(missing.status).toBe(404);
  });

  it('lets a student claim, prevents duplicates and keeps claims private', async () => {
    const id = await itemIdByTitle();
    const daniel = request.agent(app);
    await loginAs(daniel, accounts.daniel.email, accounts.daniel.password);
    const created = await claimOn(daniel, id);
    expect(created.status).toBe(201);
    expect(created.body.item.claims).toHaveLength(1);
    expect(created.body.item.claims[0]).toMatchObject({
      userName: 'Daniel Okafor',
      status: 'pending',
      message
    });

    const dup = await claimOn(daniel, id);
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toBe('You already sent a claim for this item.');

    const admin = request.agent(app);
    await loginAs(admin, accounts.admin.email, accounts.admin.password);
    const adminView = await admin.get(`/api/items/${id}`);
    expect(adminView.body.item.claims).toHaveLength(1);
    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    expect((await owner.get(`/api/items/${id}`)).body.item.claims).toHaveLength(1);
  });

  it('approves one claim, declines competitors and marks the item claimed', async () => {
    const id = await itemIdByTitle(idCardTitle);
    const daniel = request.agent(app);
    await loginAs(daniel, accounts.daniel.email, accounts.daniel.password);
    const claim = await claimOn(daniel, id, 'Priya is in my statistics class and I found her card.');
    expect(claim.status).toBe(201);
    const claimId = claim.body.item.claims[0].id;

    const rival = request.agent(app);
    await registerStudent(rival, 'rival@campus.edu');
    const rivalClaim = await claimOn(rival, id, 'I also saw a card matching this description at the desk.');
    expect(rivalClaim.status).toBe(201);
    expect(rivalClaim.body.item.claims).toHaveLength(1);

    const forbidden = await daniel.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'approve' });
    expect(forbidden.status).toBe(403);

    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const badDecision = await owner.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'maybe' });
    expect(badDecision.status).toBe(400);

    const approved = await owner.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'approve' });
    expect(approved.status).toBe(200);
    expect(approved.body.item.status).toBe('claimed');
    expect(approved.body.item.claimedBy).toBe('Daniel Okafor');
    const statuses = approved.body.item.claims.map((entry) => entry.status).sort();
    expect(statuses).toEqual(['approved', 'declined']);

    const again = await owner.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'approve' });
    expect(again.status).toBe(409);
    expect(again.body.error.message).toBe('This claim has already been answered.');

    const missingClaim = await owner.patch(`/api/items/${id}/claims/c_missing`).send({ decision: 'decline' });
    expect(missingClaim.status).toBe(404);
  });

  it('declines a claim without closing the listing', async () => {
    const id = await itemIdByTitle();
    const daniel = request.agent(app);
    await loginAs(daniel, accounts.daniel.email, accounts.daniel.password);
    const claim = await claimOn(daniel, id);
    const claimId = claim.body.item.claims[0].id;

    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const declined = await owner.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'decline' });
    expect(declined.status).toBe(200);
    expect(declined.body.item.status).toBe('open');
    expect(declined.body.item.claimedBy).toBe('');
    expect(declined.body.item.claims[0].status).toBe('declined');
  });

  it('lets a moderator answer claims and blocks claims on returned items', async () => {
    const id = await itemIdByTitle();
    const daniel = request.agent(app);
    await loginAs(daniel, accounts.daniel.email, accounts.daniel.password);
    const claim = await claimOn(daniel, id);
    const claimId = claim.body.item.claims[0].id;

    const admin = request.agent(app);
    await loginAs(admin, accounts.admin.email, accounts.admin.password);
    const adminOk = await admin.patch(`/api/items/${id}/claims/${claimId}`).send({ decision: 'approve' });
    expect(adminOk.status).toBe(200);

    const owner = request.agent(app);
    await loginAs(owner, accounts.maya.email, accounts.maya.password);
    const resolved = await owner.patch(`/api/items/${id}`).send({ status: 'resolved' });
    expect(resolved.status).toBe(200);

    const newbie = request.agent(app);
    await registerStudent(newbie, 'newbie@campus.edu');
    const blocked = await claimOn(newbie, id);
    expect(blocked.status).toBe(400);
    expect(blocked.body.error.message).toBe('This item has already been returned.');

    const missingItem = await admin.patch(`/api/items/i_missing/claims/${claimId}`).send({ decision: 'approve' });
    expect(missingItem.status).toBe(404);
  });
});
