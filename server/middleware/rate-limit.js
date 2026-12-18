const { rateLimit } = require('express-rate-limit');
const config = require('../config');

function limiter(limit, message) {
  return rateLimit({
    windowMs: 15 * 60 * 1000,
    limit,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({ error: { message } });
    }
  });
}

module.exports = {
  loginLimiter: limiter(config.rateLimits.login, 'Too many login attempts. Please wait a few minutes and try again.'),
  registerLimiter: limiter(
    config.rateLimits.register,
    'Too many registration attempts. Please wait a few minutes and try again.'
  ),
  claimLimiter: limiter(config.rateLimits.claims, 'Too many claim attempts. Please wait a few minutes and try again.')
};
