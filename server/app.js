const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const cookieParser = require('cookie-parser');
const config = require('./config');
const { loadUser } = require('./middleware/auth');
const { apiNotFound, errorHandler } = require('./lib/errors');
const authRoutes = require('./routes/auth');
const itemRoutes = require('./routes/items');
const claimRoutes = require('./routes/claims');
const adminRoutes = require('./routes/admin');

const ROOT = path.resolve(__dirname, '..');
const FRONTEND_FILES = [
  'index.html',
  'report.html',
  'item.html',
  'login.html',
  'account.html',
  'admin.html',
  '404.html',
  'favicon.svg',
  'og-image.svg',
  'robots.txt'
];

const app = express();
app.disable('x-powered-by');

app.use(
  helmet({
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: ["'self'"],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", 'data:', 'blob:'],
        connectSrc: ["'self'"],
        fontSrc: ["'self'"],
        objectSrc: ["'none'"],
        baseUri: ["'self'"],
        formAction: ["'self'"],
        frameAncestors: ["'none'"],
        upgradeInsecureRequests: null
      }
    }
  })
);

app.use(express.json({ limit: '100kb' }));
app.use(cookieParser());
app.use(loadUser);

app.get('/api/health', (_req, res) => {
  res.json({ ok: true });
});
app.use('/api/auth', authRoutes);
app.use('/api/items/:itemId/claims', claimRoutes);
app.use('/api/items', itemRoutes);
app.use('/api', adminRoutes);
app.use('/api', apiNotFound);

app.use(
  '/uploads',
  express.static(config.uploadsDir, { dotfiles: 'deny', index: false, fallthrough: true, maxAge: '1d' })
);
app.use('/css', express.static(path.join(ROOT, 'css'), { index: false }));
app.use('/js', express.static(path.join(ROOT, 'js'), { index: false }));

for (const file of FRONTEND_FILES) {
  app.get('/' + file, (_req, res) => res.sendFile(path.join(ROOT, file)));
}
app.get('/', (_req, res) => res.sendFile(path.join(ROOT, 'index.html')));

app.use((req, res) => {
  if (req.method !== 'GET' && req.method !== 'HEAD') {
    res.status(404).json({ error: { message: 'That endpoint does not exist.' } });
    return;
  }
  res.status(404).sendFile(path.join(ROOT, '404.html'));
});

app.use(errorHandler);

module.exports = app;
