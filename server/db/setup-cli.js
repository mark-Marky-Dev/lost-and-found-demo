require('dotenv').config({ quiet: true });
const { setupDatabase } = require('./setup');
const { pool } = require('./pool');

const reset = process.argv.includes('--reset');

setupDatabase({ reset })
  .then(() => {
    console.log(reset ? 'Database reset and seeded.' : 'Database schema and demo data are ready.');
    return pool.end();
  })
  .catch(async (err) => {
    console.error('Database setup failed:', err.message);
    await pool.end().catch(() => {});
    process.exit(1);
  });
