// @vitest-environment node
import { describe, expect, it, vi } from 'vitest';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const express = require('express');
const request = require('supertest');

describe('rate limiting middleware', () => {
  it('returns a 429 JSON message after the configured limit', async () => {
    vi.resetModules();
    process.env.LOGIN_RATE_LIMIT = '1';
    const { loginLimiter } = require('../../server/middleware/rate-limit');
    const config = require('../../server/config');
    expect(config.rateLimits.login).toBe(1);

    const testApp = express();
    testApp.post('/login', loginLimiter, (_req, res) => res.json({ ok: true }));
    const first = await request(testApp).post('/login');
    expect(first.status).toBe(200);
    const second = await request(testApp).post('/login');
    expect(second.status).toBe(429);
    expect(second.body.error.message).toBe('Too many login attempts. Please wait a few minutes and try again.');
    expect(Object.keys(second.headers).some((name) => name.toLowerCase().includes('ratelimit'))).toBe(true);
    process.env.LOGIN_RATE_LIMIT = '1000';
    vi.resetModules();
  });
});
