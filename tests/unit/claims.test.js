import { beforeEach, describe, expect, it } from 'vitest';
import { loadApp } from '../helpers/load-app.js';

function openItemOwnedBy(lf, ownerId, excludeTitle = '') {
  return lf
    .getItems()
    .find((item) => item.ownerId === ownerId && item.status === 'open' && item.title !== excludeTitle);
}

describe('claims workflow', () => {
  let lf;

  beforeEach(() => {
    lf = loadApp();
    window.localStorage.clear();
    lf.resetAll();
  });

  it('requires login and rejects invalid claims', () => {
    const item = openItemOwnedBy(lf, 'u_maya');
    expect(() => lf.addClaim(item.id, 'That is mine, here is proof.')).toThrow(
      'You must be logged in to claim an item.'
    );

    lf.login('maya@campus.edu', 'student123');
    expect(() => lf.addClaim(item.id, 'That is mine, here is proof.')).toThrow('You cannot claim your own listing.');
    expect(() => lf.addClaim('missing', 'That is mine, here is proof.')).toThrow('That listing no longer exists.');

    const resolved = lf.getItems().find((i) => i.status === 'resolved');
    expect(() => lf.addClaim(resolved.id, 'That is mine, here is proof.')).toThrow(
      'This item has already been returned.'
    );
  });

  it('adds one pending claim per user and rejects duplicates', () => {
    const item = openItemOwnedBy(lf, 'u_maya');
    lf.login('daniel@campus.edu', 'student123');
    lf.addClaim(item.id, '  It has a cracked blue case and a dog lock screen.  ');

    const updated = lf.getItem(item.id);
    expect(updated.claims).toHaveLength(1);
    expect(updated.claims[0]).toMatchObject({
      userId: 'u_daniel',
      userName: 'Daniel Okafor',
      message: 'It has a cracked blue case and a dog lock screen.',
      status: 'pending'
    });
    expect(updated.claims[0].id).toMatch(/^c_/);

    expect(() => lf.addClaim(item.id, 'Second attempt at the same item.')).toThrow(
      'You already sent a claim for this item.'
    );
  });

  it('approving a claim marks the item claimed and declines remaining pending claims', () => {
    const item = openItemOwnedBy(lf, 'u_maya');

    lf.login('daniel@campus.edu', 'student123');
    lf.addClaim(item.id, 'I know the lock screen photo and the case crack.');
    lf.logout();

    lf.login('admin@campus.edu', 'admin123');
    lf.addClaim(item.id, 'Moderator test claim with proof of ownership.');
    lf.logout();

    lf.login('maya@campus.edu', 'student123');
    const claimed = lf.getItem(item.id);
    const danielClaim = claimed.claims.find((c) => c.userId === 'u_daniel');
    const adminClaim = claimed.claims.find((c) => c.userId === 'u_admin');

    const after = lf.respondToClaim(item.id, danielClaim.id, 'approve');
    expect(after.status).toBe('claimed');
    expect(after.claimedBy).toBe('Daniel Okafor');

    const approved = after.claims.find((c) => c.id === danielClaim.id);
    const declined = after.claims.find((c) => c.id === adminClaim.id);
    expect(approved.status).toBe('approved');
    expect(approved.respondedAt).toBeTruthy();
    expect(declined.status).toBe('declined');
    expect(declined.respondedAt).toBe(approved.respondedAt);
  });

  it('declining a claim keeps the listing open', () => {
    const item = openItemOwnedBy(lf, 'u_maya');
    lf.login('daniel@campus.edu', 'student123');
    lf.addClaim(item.id, 'This is my item, please approve my claim.');
    const claimId = lf.getItem(item.id).claims[0].id;
    lf.logout();

    lf.login('maya@campus.edu', 'student123');
    const after = lf.respondToClaim(item.id, claimId, 'decline');
    expect(after.status).toBe('open');
    expect(after.claims[0].status).toBe('declined');
    expect(after.claims[0].respondedAt).toBeTruthy();
    expect(after.claimedBy).toBe('');
  });

  it('returns null when responding to a missing item or claim', () => {
    lf.login('maya@campus.edu', 'student123');
    expect(lf.respondToClaim('missing', 'missing', 'approve')).toBeNull();
    const item = openItemOwnedBy(lf, 'u_maya');
    expect(lf.respondToClaim(item.id, 'missing', 'approve')).toBeNull();
  });
});
