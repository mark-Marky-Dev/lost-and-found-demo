const express = require('express');
const db = require('../db/pool');
const validate = require('../lib/validate');
const { AppError, asyncHandler } = require('../lib/errors');
const { newId } = require('../lib/ids');
const { fetchItemFor } = require('../lib/items');
const { requireAuth } = require('../middleware/auth');
const { claimLimiter } = require('../middleware/rate-limit');

const router = express.Router({ mergeParams: true });

router.post(
  '/',
  requireAuth,
  claimLimiter,
  asyncHandler(async (req, res) => {
    const message = validate.claimMessage(req.body && req.body.message);
    const itemId = req.params.itemId;

    await db.transaction(async (conn) => {
      const [items] = await conn.query('SELECT id, user_id, status FROM items WHERE id = ? FOR UPDATE', [itemId]);
      const item = items[0];
      if (!item) throw new AppError(404, 'That listing no longer exists.');
      if (item.user_id && item.user_id === req.user.id) {
        throw new AppError(400, 'You cannot claim your own listing.');
      }
      if (item.status === 'resolved') throw new AppError(400, 'This item has already been returned.');
      const [existing] = await conn.query('SELECT id FROM claims WHERE item_id = ? AND user_id = ? LIMIT 1', [
        itemId,
        req.user.id
      ]);
      if (existing[0]) throw new AppError(409, 'You already sent a claim for this item.');
      await conn.query(
        `INSERT INTO claims
          (id, item_id, user_id, user_name, user_email, message, status, created_at, responded_at)
         VALUES (?, ?, ?, ?, ?, ?, 'pending', ?, NULL)`,
        [newId('c'), itemId, req.user.id, req.user.name, req.user.email, message, new Date()]
      );
    });

    const item = await fetchItemFor(itemId, req.user);
    res.status(201).json({ item });
  })
);

router.patch(
  '/:claimId',
  requireAuth,
  asyncHandler(async (req, res) => {
    const decision = req.body && req.body.decision;
    if (decision !== 'approve' && decision !== 'decline') {
      throw new AppError(400, 'Decision must be approve or decline.');
    }
    const itemId = req.params.itemId;
    const claimId = req.params.claimId;

    await db.transaction(async (conn) => {
      const [items] = await conn.query('SELECT id, user_id, status FROM items WHERE id = ? FOR UPDATE', [itemId]);
      const item = items[0];
      if (!item) throw new AppError(404, 'That listing no longer exists.');
      if (req.user.role !== 'admin' && item.user_id !== req.user.id) {
        throw new AppError(403, 'You do not have permission to respond to claims.');
      }
      const [claims] = await conn.query(
        'SELECT id, user_name, status FROM claims WHERE id = ? AND item_id = ? FOR UPDATE',
        [claimId, itemId]
      );
      const claim = claims[0];
      if (!claim) throw new AppError(404, 'That claim no longer exists.');
      if (claim.status !== 'pending') throw new AppError(409, 'This claim has already been answered.');
      if (decision === 'approve' && item.status === 'resolved') {
        throw new AppError(409, 'This item has already been returned.');
      }

      const now = new Date();
      if (decision === 'approve') {
        await conn.query('UPDATE claims SET status = ?, responded_at = ? WHERE id = ?', ['approved', now, claimId]);
        await conn.query(
          "UPDATE claims SET status = 'declined', responded_at = ? WHERE item_id = ? AND id <> ? AND status = 'pending'",
          [now, itemId, claimId]
        );
        await conn.query("UPDATE items SET status = 'claimed', claimed_by = ? WHERE id = ?", [claim.user_name, itemId]);
      } else {
        await conn.query('UPDATE claims SET status = ?, responded_at = ? WHERE id = ?', ['declined', now, claimId]);
      }
    });

    const item = await fetchItemFor(itemId, req.user);
    res.json({ item });
  })
);

module.exports = router;
