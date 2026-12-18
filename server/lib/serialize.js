function toIso(value) {
  if (!value) return null;
  if (value instanceof Date) return value.toISOString();
  const text = String(value);
  const parsed = new Date(text.includes('T') ? text : text.replace(' ', 'T') + 'Z');
  return Number.isNaN(parsed.getTime()) ? null : parsed.toISOString();
}

function toDateOnly(value) {
  if (!value) return '';
  if (value instanceof Date) return value.toISOString().slice(0, 10);
  return String(value).slice(0, 10);
}

function serializeUser(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    role: row.role,
    createdAt: toIso(row.created_at)
  };
}

function serializeClaim(row) {
  return {
    id: row.id,
    userId: row.user_id,
    userName: row.user_name,
    userEmail: row.user_email,
    message: row.message,
    status: row.status,
    createdAt: toIso(row.created_at),
    respondedAt: toIso(row.responded_at)
  };
}

function serializeItem(row, claimRows) {
  return {
    id: row.id,
    type: row.type,
    title: row.title,
    category: row.category,
    location: row.location,
    date: toDateOnly(row.item_date),
    description: row.description,
    photo: row.photo || '',
    contactName: row.contact_name,
    contactEmail: row.contact_email,
    contactPhone: row.contact_phone || '',
    ownerId: row.user_id,
    ownerName: row.owner_name,
    status: row.status,
    approved: Boolean(row.approved),
    claimedBy: row.claimed_by || '',
    claims: (claimRows || []).map(serializeClaim),
    createdAt: toIso(row.created_at)
  };
}

module.exports = { toIso, toDateOnly, serializeUser, serializeClaim, serializeItem };
