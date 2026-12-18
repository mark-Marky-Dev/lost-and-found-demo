import { beforeEach, describe, expect, it } from 'vitest';
import { loadApp } from '../helpers/load-app.js';

const ITEM_DATA = {
  type: 'lost',
  title: 'Silver water bottle with stickers',
  category: 'Water Bottles',
  location: 'Library',
  date: '2026-01-15',
  description: 'Left it on the second floor study table near the windows.',
  contactEmail: 'maya@campus.edu',
  contactPhone: '+1 555 0100'
};

describe('items and visibility', () => {
  let lf;

  beforeEach(() => {
    lf = loadApp();
    window.localStorage.clear();
    lf.resetAll();
  });

  it('creates a listing owned by the signed-in user with auto-approval on', () => {
    lf.login('maya@campus.edu', 'student123');
    const item = lf.createItem(ITEM_DATA);
    expect(item.id).toMatch(/^i_/);
    expect(item.ownerId).toBe('u_maya');
    expect(item.ownerName).toBe('Maya Chen');
    expect(item.approved).toBe(true);
    expect(item.status).toBe('open');
    expect(item.claims).toEqual([]);
    expect(lf.getItems()[0].id).toBe(item.id);
  });

  it('requires login to create a listing and sanitizes bad input', () => {
    expect(() => lf.createItem(ITEM_DATA)).toThrow('You must be logged in to post an item.');
    lf.login('maya@campus.edu', 'student123');
    const item = lf.createItem({ ...ITEM_DATA, type: 'weird', category: 'Unknown', title: '  Trim me  ' });
    expect(item.type).toBe('lost');
    expect(item.category).toBe('Other');
    expect(item.title).toBe('Trim me');
  });

  it('hides pending listings from the public and other students', () => {
    lf.login('admin@campus.edu', 'admin123');
    lf.saveSettings({ autoApprove: false });
    lf.logout();

    lf.login('maya@campus.edu', 'student123');
    const pending = lf.createItem(ITEM_DATA);
    expect(pending.approved).toBe(false);
    expect(lf.visibleItems().some((i) => i.id === pending.id)).toBe(true);

    lf.logout();
    expect(lf.visibleItems().some((i) => i.id === pending.id)).toBe(false);

    lf.login('daniel@campus.edu', 'student123');
    expect(lf.visibleItems().some((i) => i.id === pending.id)).toBe(false);
    expect(lf.isVisible(pending)).toBe(false);

    lf.login('admin@campus.edu', 'admin123');
    expect(lf.visibleItems().some((i) => i.id === pending.id)).toBe(true);
    expect(lf.isVisible(pending)).toBe(true);
  });

  it('updates, fetches and deletes listings', () => {
    lf.login('maya@campus.edu', 'student123');
    const item = lf.createItem(ITEM_DATA);
    const resolved = lf.updateItem(item.id, { status: 'resolved' });
    expect(resolved.status).toBe('resolved');
    expect(lf.getItem(item.id).status).toBe('resolved');
    expect(lf.getItem('missing')).toBeNull();
    expect(lf.updateItem('missing', { status: 'open' })).toBeNull();

    lf.deleteItem(item.id);
    expect(lf.getItem(item.id)).toBeNull();
  });

  it('persists settings and restores demo data on reset', () => {
    lf.saveSettings({ autoApprove: false });
    expect(lf.getSettings().autoApprove).toBe(false);
    expect(Object.keys(lf.getSettings())).toEqual(['autoApprove']);

    lf.login('maya@campus.edu', 'student123');
    lf.createItem(ITEM_DATA);
    lf.resetAll();
    expect(lf.currentUser()).toBeNull();
    expect(lf.getItems()).toHaveLength(window.LF_SEED.items.length);
    expect(lf.getSettings().autoApprove).toBe(true);
  });
});
