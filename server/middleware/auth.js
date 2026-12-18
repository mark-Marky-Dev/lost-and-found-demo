const crypto = require('node:crypto');
const db = require('../db/pool');
const config = require('../config');
const { AppError, asyncHandler } = require('../lib/errors');
const { serializeUser } = require('../lib/serialize');

function hashToken(token) {
  return crypto.createHash('sha256').update(token).digest('hex');
}

const loadUser = asyncHandler(async (req, _res, next) => {
  req.user = null;
  const token = req.cookies[config.session.cookieName];
  if (!token || typeof token !== 'string') return next();
  const rows = await db.query(
    `SELECT u.id, u.name, u.email, u.role, u.created_at
       FROM sessions s
       JOIN users u ON u.id = s.user_id
      WHERE s.token_hash = ? AND s.expires_at > UTC_TIMESTAMP(3)
      LIMIT 1`,
    [hashToken(token)]
  );
  if (rows[0]) req.user = serializeUser(rows[0]);
  next();
});

async function createSession(res, userId) {
  await db.query('DELETE FROM sessions WHERE expires_at <= UTC_TIMESTAMP(3)');
  const token = crypto.randomBytes(32).toString('hex');
  const now = new Date();
  const expiresAt = new Date(now.getTime() + config.session.ttlDays * 86400000);
  await db.query('INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)', [
    hashToken(token),
    userId,
    expiresAt,
    now
  ]);
  res.cookie(config.session.cookieName, token, {
    httpOnly: true,
    secure: config.session.secure,
    sameSite: 'lax',
    maxAge: config.session.ttlDays * 86400000,
    path: '/'
  });
}

async function destroySession(req, res) {
  const token = req.cookies[config.session.cookieName];
  if (token && typeof token === 'string') {
    await db.query('DELETE FROM sessions WHERE token_hash = ?', [hashToken(token)]);
  }
  res.clearCookie(config.session.cookieName, {
    httpOnly: true,
    secure: config.session.secure,
    sameSite: 'lax',
    path: '/'
  });
}

function requireAuth(req, _res, next) {
  if (!req.user) return next(new AppError(401, 'You must be logged in to continue.'));
  next();
}

function requireAdmin(req, _res, next) {
  if (!req.user) return next(new AppError(401, 'You must be logged in to continue.'));
  if (req.user.role !== 'admin') return next(new AppError(403, 'Moderator access required.'));
  next();
}

module.exports = { loadUser, createSession, destroySession, requireAuth, requireAdmin };
