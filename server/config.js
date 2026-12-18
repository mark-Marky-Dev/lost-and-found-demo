const path = require('node:path');

function num(value, fallback) {
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed > 0 ? parsed : fallback;
}

const nodeEnv = process.env.NODE_ENV || 'development';

module.exports = {
  env: nodeEnv,
  isProduction: nodeEnv === 'production',
  port: num(process.env.PORT, 3000),
  bcryptRounds: num(process.env.BCRYPT_ROUNDS, nodeEnv === 'test' ? 4 : 10),
  autoSetup: process.env.AUTO_SETUP !== 'false',
  uploadsDir: path.resolve(__dirname, 'uploads'),
  maxUploadBytes: num(process.env.MAX_UPLOAD_BYTES, 5 * 1024 * 1024),
  session: {
    cookieName: 'campuslf_sid',
    ttlDays: num(process.env.SESSION_DAYS, 7),
    secure: nodeEnv === 'production'
  },
  db: {
    host: process.env.DB_HOST || '127.0.0.1',
    port: num(process.env.DB_PORT, 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'campus_lost_found',
    waitForConnections: true,
    connectionLimit: num(process.env.DB_POOL_SIZE, 10),
    queueLimit: 0,
    timezone: 'Z',
    dateStrings: true
  },
  rateLimits: {
    login: num(process.env.LOGIN_RATE_LIMIT, 20),
    register: num(process.env.REGISTER_RATE_LIMIT, 10),
    claims: num(process.env.CLAIM_RATE_LIMIT, 30)
  }
};
