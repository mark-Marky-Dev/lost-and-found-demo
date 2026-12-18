const express = require('express');
const db = require('../db/pool');
const validate = require('../lib/validate');
const { AppError, asyncHandler } = require('../lib/errors');
const { serializeUser } = require('../lib/serialize');
const { getSettings } = require('../lib/items');
const { resetDemoData } = require('../db/setup');
const { requireAdmin, destroySession } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/users',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    const rows = await db.query('SELECT id, name, email, role, created_at FROM users ORDER BY created_at ASC');
    res.json({ users: rows.map(serializeUser) });
  })
);

router.patch(
  '/users/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const role = validate.role(req.body && req.body.role);
    if (req.params.id === req.user.id) throw new AppError(400, 'You cannot change your own role.');
    const rows = await db.query('SELECT id, name, email, role, created_at FROM users WHERE id = ? LIMIT 1', [
      req.params.id
    ]);
    if (!rows[0]) throw new AppError(404, 'That member no longer exists.');
    await db.query('UPDATE users SET role = ? WHERE id = ?', [role, req.params.id]);
    res.json({ user: serializeUser({ ...rows[0], role }) });
  })
);

router.delete(
  '/users/:id',
  requireAdmin,
  asyncHandler(async (req, res) => {
    if (req.params.id === req.user.id) throw new AppError(400, 'You cannot remove your own account.');
    const result = await db.query('DELETE FROM users WHERE id = ?', [req.params.id]);
    if (!result.affectedRows) throw new AppError(404, 'That member no longer exists.');
    res.status(204).end();
  })
);

router.get(
  '/settings',
  requireAdmin,
  asyncHandler(async (_req, res) => {
    res.json({ settings: await getSettings() });
  })
);

router.put(
  '/settings',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const autoApprove = validate.autoApprove(req.body && req.body.autoApprove);
    await db.query(
      'INSERT INTO settings (id, auto_approve) VALUES (1, ?) ON DUPLICATE KEY UPDATE auto_approve = VALUES(auto_approve)',
      [autoApprove ? 1 : 0]
    );
    res.json({ settings: { autoApprove } });
  })
);

router.post(
  '/admin/reset',
  requireAdmin,
  asyncHandler(async (req, res) => {
    await resetDemoData();
    await destroySession(req, res);
    res.json({ ok: true });
  })
);

module.exports = router;
