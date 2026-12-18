const express = require('express');
const bcrypt = require('bcryptjs');
const db = require('../db/pool');
const config = require('../config');
const validate = require('../lib/validate');
const { AppError, asyncHandler } = require('../lib/errors');
const { serializeUser } = require('../lib/serialize');
const { newId } = require('../lib/ids');
const { createSession, destroySession } = require('../middleware/auth');
const { loginLimiter, registerLimiter } = require('../middleware/rate-limit');

const router = express.Router();

router.get('/me', (req, res) => {
  res.json({ user: req.user || null });
});

router.post(
  '/register',
  registerLimiter,
  asyncHandler(async (req, res) => {
    const data = validate.register(req.body || {});
    const existing = await db.query('SELECT id FROM users WHERE email = ? LIMIT 1', [data.email]);
    if (existing.length) throw new AppError(409, 'An account with that email already exists.');

    const countRows = await db.query('SELECT COUNT(*) AS count FROM users');
    const role = Number(countRows[0].count) === 0 ? 'admin' : 'user';
    const passwordHash = await bcrypt.hash(data.password, config.bcryptRounds);
    const id = newId('u');
    const now = new Date();
    try {
      await db.query('INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)', [
        id,
        data.name,
        data.email,
        passwordHash,
        role,
        now
      ]);
    } catch (err) {
      if (err && err.code === 'ER_DUP_ENTRY') {
        throw new AppError(409, 'An account with that email already exists.');
      }
      throw err;
    }
    await createSession(res, id);
    res.status(201).json({
      user: serializeUser({ id, name: data.name, email: data.email, role, created_at: now.toISOString() })
    });
  })
);

router.post(
  '/login',
  loginLimiter,
  asyncHandler(async (req, res) => {
    const data = validate.login(req.body || {});
    const rows = await db.query(
      'SELECT id, name, email, role, password_hash, created_at FROM users WHERE email = ? LIMIT 1',
      [data.email]
    );
    const row = rows[0];
    const matches = row ? await bcrypt.compare(data.password, row.password_hash) : false;
    if (!matches) throw new AppError(401, 'Email or password is incorrect.');
    await createSession(res, row.id);
    res.json({ user: serializeUser(row) });
  })
);

router.post(
  '/logout',
  asyncHandler(async (req, res) => {
    await destroySession(req, res);
    res.json({ ok: true });
  })
);

module.exports = router;
