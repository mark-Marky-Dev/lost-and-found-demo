const db = require('../db/pool');
const { serializeItem } = require('./serialize');

const ITEM_COLUMNS = `i.id, i.user_id, i.type, i.title, i.category, i.location, i.item_date, i.description,
  i.photo, i.contact_name, i.contact_email, i.contact_phone, i.owner_name, i.status, i.approved,
  i.claimed_by, i.created_at`;

function visibility(viewer) {
  if (viewer && viewer.role === 'admin') return { sql: '1 = 1', params: [] };
  if (viewer) return { sql: '(i.approved = 1 OR i.user_id = ?)', params: [viewer.id] };
  return { sql: 'i.approved = 1', params: [] };
}

function canSeeClaim(row, viewer, claim) {
  if (!viewer) return false;
  if (viewer.role === 'admin') return true;
  if (row.user_id && row.user_id === viewer.id) return true;
  return claim.user_id === viewer.id;
}

function groupClaims(claimRows) {
  const grouped = new Map();
  for (const claim of claimRows) {
    if (!grouped.has(claim.item_id)) grouped.set(claim.item_id, []);
    grouped.get(claim.item_id).push(claim);
  }
  return grouped;
}

async function fetchItemsFor(viewer) {
  const visible = visibility(viewer);
  const rows = await db.query(
    `SELECT ${ITEM_COLUMNS} FROM items i WHERE ${visible.sql} ORDER BY i.created_at DESC`,
    visible.params
  );
  if (!rows.length) return [];
  const claimRows = await db.query(
    `SELECT c.* FROM claims c JOIN items i ON i.id = c.item_id
      WHERE ${visible.sql} ORDER BY c.created_at ASC`,
    visible.params
  );
  const grouped = groupClaims(claimRows);
  return rows.map((row) => {
    const claims = (grouped.get(row.id) || []).filter((claim) => canSeeClaim(row, viewer, claim));
    return serializeItem(row, claims);
  });
}

async function fetchItemFor(id, viewer) {
  const visible = visibility(viewer);
  const rows = await db.query(`SELECT ${ITEM_COLUMNS} FROM items i WHERE i.id = ? AND ${visible.sql} LIMIT 1`, [
    id,
    ...visible.params
  ]);
  if (!rows[0]) return null;
  const claimRows = await db.query('SELECT * FROM claims WHERE item_id = ? ORDER BY created_at ASC', [id]);
  const claims = claimRows.filter((claim) => canSeeClaim(rows[0], viewer, claim));
  return serializeItem(rows[0], claims);
}

async function getSettings() {
  const rows = await db.query('SELECT auto_approve FROM settings WHERE id = 1 LIMIT 1');
  return { autoApprove: rows[0] ? Boolean(rows[0].auto_approve) : true };
}

module.exports = { fetchItemsFor, fetchItemFor, getSettings };
