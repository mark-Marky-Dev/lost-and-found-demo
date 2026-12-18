import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);

process.env.NODE_ENV = process.env.NODE_ENV || 'test';
process.env.BCRYPT_ROUNDS = process.env.BCRYPT_ROUNDS || '4';
process.env.LOGIN_RATE_LIMIT = process.env.LOGIN_RATE_LIMIT || '1000';
process.env.REGISTER_RATE_LIMIT = process.env.REGISTER_RATE_LIMIT || '1000';
process.env.CLAIM_RATE_LIMIT = process.env.CLAIM_RATE_LIMIT || '1000';
process.env.AUTO_SETUP = 'false';

const request = require('supertest');
const app = require('../../server/app');
const { pool } = require('../../server/db/pool');
const { setupDatabase } = require('../../server/db/setup');
const config = require('../../server/config');

async function resetDatabase() {
  await setupDatabase({ reset: true });
}

async function loginAs(agent, email, password) {
  const response = await agent.post('/api/auth/login').send({ email, password });
  if (response.status !== 200) {
    throw new Error(`Login failed for ${email}: ${response.status} ${JSON.stringify(response.body)}`);
  }
  return response.body.user;
}

const accounts = {
  admin: { email: 'admin@campus.edu', password: 'admin123' },
  maya: { email: 'maya@campus.edu', password: 'student123' },
  daniel: { email: 'daniel@campus.edu', password: 'student123' }
};

const validItem = {
  type: 'lost',
  title: 'Silver water bottle with stickers',
  category: 'Water Bottles',
  location: 'Library',
  date: '2025-01-15',
  description: 'Left it on the second floor study table near the windows.',
  contactEmail: 'maya@campus.edu',
  contactPhone: '+1 555 0100'
};

export { app, request, pool, config, resetDatabase, loginAs, accounts, validItem };
