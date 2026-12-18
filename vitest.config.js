require('dotenv').config({ quiet: true });
const { defineConfig } = require('vitest/config');

module.exports = defineConfig({
  test: {
    environment: 'jsdom',
    include: ['tests/**/*.test.js'],
    fileParallelism: false,
    coverage: {
      provider: 'v8',
      reporter: ['text', 'lcov', 'json-summary'],
      reportsDirectory: 'coverage',
      include: [
        'server/app.js',
        'server/lib/**/*.js',
        'server/middleware/**/*.js',
        'server/routes/**/*.js',
        'server/db/setup.js',
        'js/store.js'
      ],
      thresholds: {
        lines: 80,
        functions: 80,
        statements: 80,
        branches: 70
      }
    }
  }
});
