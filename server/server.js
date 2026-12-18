require('dotenv').config({ quiet: true });
const config = require('./config');
const { setupDatabase } = require('./db/setup');
const { pool } = require('./db/pool');
const app = require('./app');

async function start() {
  if (config.autoSetup) await setupDatabase();
  const server = app.listen(config.port, () => {
    console.log(`Campus Lost & Found running at http://localhost:${config.port}`);
  });

  let closing = false;
  async function shutdown(signal) {
    if (closing) return;
    closing = true;
    console.log(`${signal} received, shutting down.`);
    server.close(async () => {
      await pool.end().catch(() => {});
      process.exit(0);
    });
    setTimeout(() => process.exit(1), 5000).unref();
  }
  process.on('SIGINT', () => shutdown('SIGINT'));
  process.on('SIGTERM', () => shutdown('SIGTERM'));
}

start().catch((err) => {
  console.error('Failed to start server:', err.message);
  process.exit(1);
});
