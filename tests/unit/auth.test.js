import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { loadApp } from '../helpers/load-app.js';

describe('auth and users', () => {
  let lf;

  beforeEach(() => {
    vi.restoreAllMocks();
    lf = loadApp();
    window.localStorage.clear();
    lf.resetAll();
  });

  afterEach(() => {
    vi.restoreAllMocks();
  });

  it('logs in a seeded demo account and stores the session', () => {
    const user = lf.login('maya@campus.edu', 'student123');
    expect(user.role).toBe('user');
    expect(lf.currentUser().email).toBe('maya@campus.edu');
    expect(lf.isAdmin()).toBe(false);
  });

  it('rejects a wrong password and an unknown email with the same message', () => {
    expect(() => lf.login('maya@campus.edu', 'wrong-password')).toThrow('Email or password is incorrect.');
    expect(() => lf.login('nobody@campus.edu', 'student123')).toThrow('Email or password is incorrect.');
    expect(lf.currentUser()).toBeNull();
  });

  it('validates registration fields', () => {
    expect(() => lf.register('A', 'a@campus.edu', 'secret1')).toThrow('Please enter your full name.');
    expect(() => lf.register('Alex Rivera', 'not-an-email', 'secret1')).toThrow('Please enter a valid email address.');
    expect(() => lf.register('Alex Rivera', 'alex@campus.edu', '123')).toThrow(
      'Password must be at least 6 characters.'
    );
  });

  it('rejects duplicate emails regardless of case or whitespace', () => {
    expect(() => lf.register('Maya Clone', '  MAYA@campus.edu ', 'student123')).toThrow(
      'An account with that email already exists.'
    );
  });

  it('registers a new student, logs them in, and logs them out', () => {
    const user = lf.register('Alex Rivera', 'Alex@Campus.edu', 'secret1');
    expect(user.email).toBe('alex@campus.edu');
    expect(user.role).toBe('user');
    expect(lf.currentUser().id).toBe(user.id);
    lf.logout();
    expect(lf.currentUser()).toBeNull();
  });

  it('makes the first registered user an admin when the board has no users', () => {
    window.localStorage.removeItem('campuslf.users.v1');
    window.localStorage.removeItem('campuslf.session.v1');
    const user = lf.register('First Admin', 'first@campus.edu', 'secret1');
    expect(user.role).toBe('admin');
    expect(lf.isAdmin()).toBe(true);
  });

  it('updates roles and removes users', () => {
    const updated = lf.updateUser('u_maya', { role: 'admin' });
    expect(updated.role).toBe('admin');
    expect(lf.updateUser('missing', { role: 'admin' })).toBeNull();
    lf.deleteUser('u_daniel');
    expect(lf.getUsers().some((u) => u.id === 'u_daniel')).toBe(false);
  });

  it('surfaces a storage-full error when localStorage rejects the write', () => {
    const proto = Object.getPrototypeOf(window.localStorage);
    vi.spyOn(proto, 'setItem').mockImplementation(() => {
      throw new Error('QuotaExceededError');
    });

    let caught;
    try {
      lf.register('Alex Rivera', 'alex@campus.edu', 'secret1');
    } catch (err) {
      caught = err;
    }
    expect(caught).toBeInstanceOf(Error);
    expect(caught.code).toBe('storage-full');
  });
});
