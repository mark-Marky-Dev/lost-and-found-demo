const express = require('express');
const db = require('../db/pool');
const validate = require('../lib/validate');
const { AppError, asyncHandler } = require('../lib/errors');
const { newId } = require('../lib/ids');
const { fetchItemsFor, fetchItemFor, getSettings } = require('../lib/items');
const { upload, savePhoto, removePhoto } = require('../lib/upload');
const { requireAuth } = require('../middleware/auth');

const router = express.Router();

router.get(
  '/',
  asyncHandler(async (req, res) => {
    res.json({ items: await fetchItemsFor(req.user) });
  })
);

router.get(
  '/:id',
  asyncHandler(async (req, res) => {
    const item = await fetchItemFor(req.params.id, req.user);
    if (!item) throw new AppError(404, 'This listing is not available.');
    res.json({ item });
  })
);

router.post(
  '/',
  requireAuth,
  upload.single('photo'),
  asyncHandler(async (req, res) => {
    const data = validate.item(req.body || {});
    const settings = await getSettings();
    let photo = null;
    try {
      photo = await savePhoto(req.file);
      const id = newId('i');
      await db.query(
        `INSERT INTO items
          (id, user_id, type, title, category, location, item_date, description, photo,
           contact_name, contact_email, contact_phone, owner_name, status, approved, claimed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'open', ?, NULL, ?)`,
        [
          id,
          req.user.id,
          data.type,
          data.title,
          data.category,
          data.location,
          data.date,
          data.description,
          photo,
          req.user.name,
          data.contactEmail,
          data.contactPhone || null,
          req.user.name,
          settings.autoApprove ? 1 : 0,
          new Date()
        ]
      );
      const item = await fetchItemFor(id, req.user);
      res.status(201).json({ item });
    } catch (err) {
      if (photo) await removePhoto(photo);
      throw err;
    }
  })
);

router.patch(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await db.query('SELECT id, user_id FROM items WHERE id = ? LIMIT 1', [req.params.id]);
    const row = rows[0];
    if (!row) throw new AppError(404, 'That listing no longer exists.');
    const isOwner = row.user_id === req.user.id;
    const isAdmin = req.user.role === 'admin';
    if (!isOwner && !isAdmin) throw new AppError(403, 'You do not have permission to change this listing.');

    const body = req.body || {};
    const hasStatus = Object.prototype.hasOwnProperty.call(body, 'status');
    const hasApproved = Object.prototype.hasOwnProperty.call(body, 'approved');
    if (!hasStatus && !hasApproved) throw new AppError(400, 'Nothing to update.');

    const updates = [];
    const params = [];
    if (hasApproved) {
      if (!isAdmin) throw new AppError(403, 'Moderator access required.');
      if (typeof body.approved !== 'boolean') throw new AppError(400, 'approved must be true or false.');
      updates.push('approved = ?');
      params.push(body.approved ? 1 : 0);
    }
    if (hasStatus) {
      if (body.status !== 'open' && body.status !== 'resolved') {
        throw new AppError(400, 'Status must be open or resolved.');
      }
      updates.push('status = ?');
      params.push(body.status);
      if (body.status === 'open') updates.push('claimed_by = NULL');
    }

    params.push(req.params.id);
    await db.query(`UPDATE items SET ${updates.join(', ')} WHERE id = ?`, params);
    const item = await fetchItemFor(req.params.id, req.user);
    res.json({ item });
  })
);

router.delete(
  '/:id',
  requireAuth,
  asyncHandler(async (req, res) => {
    const rows = await db.query('SELECT id, user_id, photo FROM items WHERE id = ? LIMIT 1', [req.params.id]);
    const row = rows[0];
    if (!row) throw new AppError(404, 'That listing no longer exists.');
    if (row.user_id !== req.user.id && req.user.role !== 'admin') {
      throw new AppError(403, 'You do not have permission to delete this listing.');
    }
    await db.query('DELETE FROM items WHERE id = ?', [req.params.id]);
    if (row.photo) await removePhoto(row.photo);
    res.status(204).end();
  })
);

module.exports = router;
