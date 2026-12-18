const fs = require('node:fs');
const path = require('node:path');
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');
const config = require('../config');
const poolModule = require('./pool');
const demo = require('./seed-data');
const { newId } = require('../lib/ids');

function daysAgoDate(n) {
  const d = new Date();
  d.setUTCDate(d.getUTCDate() - n);
  return d;
}

function isoDate(date) {
  return date.toISOString().slice(0, 10);
}

async function ensureDatabase() {
  const { database, ...connectionOptions } = config.db;
  const safeName = String(database).replace(/[^a-zA-Z0-9_]/g, '');
  if (!safeName) throw new Error('Invalid database name.');
  const connection = await mysql.createConnection(connectionOptions);
  try {
    await connection.query(
      `CREATE DATABASE IF NOT EXISTS \`${safeName}\` CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`
    );
  } finally {
    await connection.end();
  }
}

async function runSchema() {
  const schema = fs.readFileSync(path.join(__dirname, 'schema.sql'), 'utf8');
  const statements = schema
    .split(';')
    .map((statement) =>
      statement
        .split('\n')
        .filter((line) => !line.trim().startsWith('--'))
        .join('\n')
        .trim()
    )
    .filter(Boolean);
  for (const statement of statements) {
    await poolModule.query(statement);
  }
}

async function seedDemo(executor = poolModule.pool) {
  const [userRows] = await executor.query('SELECT COUNT(*) AS count FROM users');
  if (Number(userRows[0].count) === 0) {
    for (const user of demo.users) {
      const passwordHash = await bcrypt.hash(user.password, config.bcryptRounds);
      await executor.query(
        'INSERT INTO users (id, name, email, password_hash, role, created_at) VALUES (?, ?, ?, ?, ?, ?)',
        [user.id, user.name, user.email, passwordHash, user.role, daysAgoDate(user.daysAgo)]
      );
    }
  }

  const [itemRows] = await executor.query('SELECT COUNT(*) AS count FROM items');
  if (Number(itemRows[0].count) === 0) {
    for (const item of demo.items) {
      const createdAt = daysAgoDate(item.daysAgo);
      await executor.query(
        `INSERT INTO items
          (id, user_id, type, title, category, location, item_date, description, photo,
           contact_name, contact_email, contact_phone, owner_name, status, approved, claimed_by, created_at)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
        [
          newId('i'),
          item.ownerId,
          item.type,
          item.title,
          item.category,
          item.location,
          isoDate(createdAt),
          item.description,
          null,
          item.ownerName,
          item.contactEmail,
          item.contactPhone,
          item.ownerName,
          item.status || 'open',
          1,
          item.claimedBy || null,
          createdAt
        ]
      );
    }
  }

  await executor.query('INSERT IGNORE INTO settings (id, auto_approve) VALUES (1, 1)');
}

async function resetDemoData(executor = poolModule.pool) {
  for (const table of ['sessions', 'claims', 'items', 'users', 'settings']) {
    await executor.query(`DELETE FROM ${table}`);
  }
  await seedDemo(executor);
}

async function setupDatabase({ reset = false } = {}) {
  await ensureDatabase();
  await runSchema();
  if (reset) await resetDemoData();
  else await seedDemo();
}

module.exports = { setupDatabase, ensureDatabase, runSchema, seedDemo, resetDemoData, newId };
