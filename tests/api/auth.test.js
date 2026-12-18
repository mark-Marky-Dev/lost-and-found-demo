// @vitest-environment node
import { beforeEach, describe, expect, it } from 'vitest';
import { app, request, pool, resetDatabase, accounts, loginAs } from '../helpers/api.js';

describe('auth API', () => {
  beforeEach(async () => {
    await resetDatabase();
  });

  it('returns a null user for anonymous visitors', async () => {
    const res = await request(app).get('/api/auth/me');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ user: null });
  });

  it('logs in a seeded account and sets an httpOnly session cookie', async () => {
    const agent = request.agent(app);
    const res = await agent.post('/api/auth/login').send(accounts.maya);
    expect(res.status).toBe(200);
    expect(res.body.user).toMatchObject({ email: 'maya@campus.edu', role: 'user' });
    expect(res.body.user.password_hash).toBeUndefined();
    const cookie = res.headers['set-cookie'].join(';');
    expect(cookie).toMatch(/campuslf_sid=/);
    expect(cookie).toMatch(/HttpOnly/i);
    expect(cookie).toMatch(/SameSite=Lax/i);

    const me = await agent.get('/api/auth/me');
    expect(me.body.user.email).toBe('maya@campus.edu');
  });

  it('rejects wrong passwords and unknown emails with the same generic error', async () => {
    const wrong = await request(app)
      .post('/api/auth/login')
      .send({ email: 'maya@campus.edu', password: 'wrong-password' });
    expect(wrong.status).toBe(401);
    expect(wrong.body.error.message).toBe('Email or password is incorrect.');

    const missing = await request(app)
      .post('/api/auth/login')
      .send({ email: 'nobody@campus.edu', password: 'student123' });
    expect(missing.status).toBe(401);
    expect(missing.body.error.message).toBe('Email or password is incorrect.');
  });

  it('logs out and destroys the server-side session', async () => {
    const agent = request.agent(app);
    await loginAs(agent, accounts.daniel.email, accounts.daniel.password);
    const cookieBefore = await agent.get('/api/auth/me');
    expect(cookieBefore.body.user.email).toBe('daniel@campus.edu');

    const out = await agent.post('/api/auth/logout');
    expect(out.status).toBe(200);
    const me = await agent.get('/api/auth/me');
    expect(me.body.user).toBeNull();
    const [rows] = await pool.query('SELECT COUNT(*) AS count FROM sessions');
    expect(Number(rows[0].count)).toBe(0);
  });

  it('registers a student with a bcrypt hash and never exposes the password', async () => {
    const agent = request.agent(app);
    const res = await agent
      .post('/api/auth/register')
      .send({ name: 'Alex Rivera', email: 'Alex@Campus.edu', password: 'secret1' });
    expect(res.status).toBe(201);
    expect(res.body.user).toMatchObject({ name: 'Alex Rivera', email: 'alex@campus.edu', role: 'user' });
    expect(JSON.stringify(res.body)).not.toContain('secret1');

    const [rows] = await pool.query('SELECT password_hash FROM users WHERE email = ?', ['alex@campus.edu']);
    expect(rows[0].password_hash).not.toContain('secret1');
    expect(rows[0].password_hash).toMatch(/^\$2[aby]\$/);

    const me = await agent.get('/api/auth/me');
    expect(me.body.user.email).toBe('alex@campus.edu');
  });

  it('validates registration input and rejects duplicate emails', async () => {
    const bad = [
      [{ name: 'A', email: 'a@campus.edu', password: 'secret1' }, 'Please enter your full name.'],
      [{ name: 'Alex', email: 'nope', password: 'secret1' }, 'Please enter a valid email address.'],
      [{ name: 'Alex', email: 'alex@campus.edu', password: '123' }, 'Password must be at least 6 characters.']
    ];
    for (const [body, message] of bad) {
      const res = await request(app).post('/api/auth/register').send(body);
      expect(res.status).toBe(400);
      expect(res.body.error.message).toBe(message);
    }

    const dup = await request(app)
      .post('/api/auth/register')
      .send({ name: 'Maya Clone', email: ' MAYA@campus.edu ', password: 'student123' });
    expect(dup.status).toBe(409);
    expect(dup.body.error.message).toBe('An account with that email already exists.');
  });

  it('makes the first registered user an admin when the users table is empty', async () => {
    await pool.query('DELETE FROM sessions');
    await pool.query('DELETE FROM claims');
    await pool.query('DELETE FROM items');
    await pool.query('DELETE FROM users');
    const res = await request(app)
      .post('/api/auth/register')
      .send({ name: 'First Admin', email: 'first@campus.edu', password: 'secret1' });
    expect(res.status).toBe(201);
    expect(res.body.user.role).toBe('admin');
  });
});
