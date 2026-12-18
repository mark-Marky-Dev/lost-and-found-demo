import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

function reply(status, body) {
  return {
    status,
    ok: status >= 200 && status < 300,
    text: async () => (body === null || body === undefined ? '' : JSON.stringify(body))
  };
}

async function loadStore(initialUser = null) {
  vi.resetModules();
  const calls = [];
  const handler = vi.fn(async (url, options = {}) => {
    calls.push({ url, options });
    if (url === '/api/auth/me') return reply(200, { user: initialUser });
    return reply(200, { ok: true });
  });
  vi.stubGlobal('fetch', handler);
  await import('../../js/store.js');
  return { LF: window.LF, calls, handler };
}

describe('browser API client', () => {
  beforeEach(() => {
    window.LF_API_BASE = '';
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it('resolves ready with the signed-in user and exposes static lists', async () => {
    const user = { id: 'u_1', name: 'Maya Chen', email: 'maya@campus.edu', role: 'user' };
    const { LF, calls } = await loadStore(user);
    await LF.ready;
    expect(calls[0].url).toBe('/api/auth/me');
    expect(calls[0].options.credentials).toBe('same-origin');
    expect(LF.currentUser()).toEqual(user);
    expect(LF.isAdmin()).toBe(false);
    expect(LF.CATEGORIES).toContain('Electronics');
    expect(LF.LOCATIONS).toContain('Library');
    expect(LF.storageAvailable).toBe(false);
    expect(LF.uid('x')).toMatch(/^x_/);
    expect(LF.isVisible({ approved: true })).toBe(true);
    expect(LF.isVisible({ approved: false, ownerId: 'u_1' })).toBe(true);
    expect(LF.isVisible({ approved: false, ownerId: 'u_2' })).toBe(false);
    expect(LF.isVisible(null)).toBe(false);
    await LF.seed();
  });

  it('falls back to an anonymous session when /me fails', async () => {
    vi.resetModules();
    vi.stubGlobal(
      'fetch',
      vi.fn(async () => Promise.reject(new Error('offline')))
    );
    await import('../../js/store.js');
    const LF = window.LF;
    await LF.ready;
    expect(LF.currentUser()).toBeNull();
    expect(LF.isVisible({ approved: false, ownerId: 'u_1' })).toBe(false);
  });

  it('logs in, registers, logs out and marks admins', async () => {
    const { LF, handler } = await loadStore();
    await LF.ready;
    const admin = { id: 'u_admin', name: 'Mod', email: 'admin@campus.edu', role: 'admin' };
    handler.mockImplementationOnce(async (url, options) => {
      expect(url).toBe('/api/auth/login');
      expect(options.method).toBe('POST');
      expect(JSON.parse(options.body)).toEqual({ email: 'admin@campus.edu', password: 'admin123' });
      expect(options.headers['Content-Type']).toBe('application/json');
      return reply(200, { user: admin });
    });
    const loggedIn = await LF.login('admin@campus.edu', 'admin123');
    expect(loggedIn).toEqual(admin);
    expect(LF.isAdmin()).toBe(true);
    expect(LF.isVisible({ approved: false, ownerId: 'other' })).toBe(true);

    handler.mockImplementationOnce(async (url, options) => {
      expect(url).toBe('/api/auth/register');
      expect(JSON.parse(options.body)).toEqual({ name: 'Sam', email: 'sam@campus.edu', password: 'secret1' });
      return reply(201, { user: { id: 'u_2', name: 'Sam', email: 'sam@campus.edu', role: 'user' } });
    });
    const registered = await LF.register('Sam', 'sam@campus.edu', 'secret1');
    expect(registered.role).toBe('user');
    expect(LF.isAdmin()).toBe(false);

    handler.mockImplementationOnce(async (url, options) => {
      expect(url).toBe('/api/auth/logout');
      expect(options.method).toBe('POST');
      return reply(200, { ok: true });
    });
    await LF.logout();
    expect(LF.currentUser()).toBeNull();
  });

  it('maps API errors into Error objects with status and code', async () => {
    const { LF, handler } = await loadStore();
    await LF.ready;
    handler.mockImplementationOnce(async () => ({
      status: 400,
      ok: false,
      text: async () => JSON.stringify({ error: { message: 'Bad input.', code: 'E_BAD' } })
    }));
    await expect(LF.login('a@b.c', 'x')).rejects.toMatchObject({
      message: 'Bad input.',
      status: 400,
      code: 'E_BAD'
    });

    handler.mockImplementationOnce(async () => ({ status: 500, ok: false, text: async () => 'oops' }));
    await expect(LF.getItems()).rejects.toMatchObject({
      message: 'Something went wrong. Please try again.',
      status: 500
    });

    handler.mockImplementationOnce(async () => ({ status: 204, ok: true, text: async () => '' }));
    await expect(LF.deleteItem('i_1')).resolves.toBeNull();
    expect(LF.uid()).toMatch(/^id_/);
  });

  it('covers users, settings, items, claims and admin reset endpoints', async () => {
    const { LF, handler, calls } = await loadStore({ id: 'u_1', name: 'Maya', role: 'user' });
    await LF.ready;
    const routes = [
      ['/api/users', 'get', async () => (await LF.getUsers(), handler)],
      ['/api/users/u_2', 'patch', async () => (await LF.updateUser('u_2', { role: 'admin' }), handler)],
      ['/api/users/u_2', 'delete', async () => (await LF.deleteUser('u_2'), handler)],
      ['/api/settings', 'get', async () => (await LF.getSettings(), handler)],
      ['/api/settings', 'put', async () => (await LF.saveSettings({ autoApprove: false }), handler)],
      ['/api/items', 'get', async () => (await LF.visibleItems(), handler)],
      ['/api/items/i_1', 'patch', async () => (await LF.updateItem('i_1', { status: 'open' }), handler)],
      ['/api/items/i_1/claims', 'post', async () => (await LF.addClaim('i_1', 'A message here'), handler)],
      ['/api/items/i_1/claims/c_1', 'patch', async () => (await LF.respondToClaim('i_1', 'c_1', 'approve'), handler)],
      ['/api/admin/reset', 'post', async () => (await LF.resetAll(), handler)]
    ];
    for (const [path, verb, run] of routes) {
      const before = calls.length;
      handler.mockImplementationOnce(async (url, options = {}) => {
        calls.push({ url, options });
        if (path === '/api/users' && verb === 'get') return reply(200, { users: [{ id: 'u_2' }] });
        if (url.startsWith('/api/users/') && verb === 'patch') return reply(200, { user: { id: 'u_2' } });
        if (url === '/api/settings' && verb === 'get') return reply(200, { settings: { autoApprove: true } });
        if (url === '/api/settings' && verb === 'put') return reply(200, { settings: { autoApprove: false } });
        if (url === '/api/items' && verb === 'get') return reply(200, { items: [{ id: 'i_1' }] });
        if (url.startsWith('/api/items/i_1')) return reply(200, { item: { id: 'i_1' } });
        if (url === '/api/admin/reset') return reply(200, { ok: true });
        return reply(200, {});
      });
      await run();
      const made = calls.slice(before);
      expect(made.length).toBeGreaterThan(0);
      expect(made[made.length - 1].url).toBe(path);
      expect((made[made.length - 1].options.method || 'GET').toLowerCase()).toBe(verb);
    }
    expect(LF.currentUser()).toBeNull();

    handler.mockImplementationOnce(async (url) => {
      expect(url).toBe('/api/items/i_missing');
      return reply(404, { error: { message: 'This listing is not available.' } });
    });
    await expect(LF.getItem('i_missing')).resolves.toBeNull();
    handler.mockImplementationOnce(async (url) => {
      expect(url).toBe('/api/items/i_bad');
      return reply(500, { error: { message: 'Boom.' } });
    });
    await expect(LF.getItem('i_bad')).rejects.toThrow('Boom.');
  });

  it('creates multipart listings with a photo and without a photo', async () => {
    const { LF, handler, calls } = await loadStore();
    await LF.ready;
    const png =
      'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg==';
    handler.mockImplementationOnce(async (url, options) => {
      expect(url).toBe('/api/items');
      expect(options.method).toBe('POST');
      expect(options.body).toBeInstanceOf(FormData);
      expect(options.body.get('title')).toBe('Wallet');
      expect(options.body.get('photo')).toBeInstanceOf(Blob);
      expect(options.headers['Content-Type']).toBeUndefined();
      return reply(201, { item: { id: 'i_new' } });
    });
    const created = await LF.createItem({ title: 'Wallet', category: 'Bags', photo: png });
    expect(created.id).toBe('i_new');

    handler.mockImplementationOnce(async (url, options) => {
      expect(options.body.get('title')).toBe('No photo');
      expect(options.body.get('photo')).toBeNull();
      return reply(201, { item: { id: 'i_plain' } });
    });
    const plain = await LF.createItem({ title: 'No photo', contactPhone: null, description: 'x' });
    expect(plain.id).toBe('i_plain');
    expect(calls.length).toBeGreaterThan(0);
  });
});
