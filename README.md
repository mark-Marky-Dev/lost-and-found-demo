# Campus Lost &amp; Found

[![CI](https://github.com/mark-Marky-Dev/lost-and-found-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/mark-Marky-Dev/lost-and-found-demo/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/mark-Marky-Dev/lost-and-found-demo/branch/main/graph/badge.svg)](https://codecov.io/gh/mark-Marky-Dev/lost-and-found-demo)

A full-stack campus lost-and-found board. Students report lost items, post found
items, search the board, and claim an item with proof of ownership. Moderators
review listings, manage members, and configure auto-approval.

**Stack:** Node.js + Express + MySQL (`mysql2`) on the backend, bcrypt password
hashing, server-side sessions in `httpOnly` cookies, and a dependency-free
vanilla HTML/CSS/JS frontend served by the same Express app.

---

## Run it locally

Requirements: **Node.js 20+** and **MySQL 8.0+**.

```bash
npm install
cp .env.example .env      # then edit DB_USER / DB_PASSWORD / DB_NAME
npm run db:setup          # creates the database, schema and demo data
npm start                 # http://localhost:3000
```

On startup the server also creates the schema and seeds demo data automatically
when `AUTO_SETUP=true` (the default), so `npm run db:setup` is optional.
`npm run db:reset` wipes everything and restores the demo data.

**No MySQL password?** If your MySQL 8 binaries are installed locally, you can
run a project-local MySQL instance instead of the system service. Set
`DB_PORT=3307` and `DB_PASSWORD=campus_dev_pw` in `.env`, then:

```bash
npm run db:start         # starts/initializes mysql-data/ (git-ignored) on 127.0.0.1:3307
npm run db:setup
npm start                # or `npm run dev` to start the local DB and server together
npm run db:stop          # stop the local instance when finished
```

The helper is `scripts/dev-db.js` (`db:start`, `db:stop`, `db:status`). It
never touches the Windows `MySQL80` service, and `npm run dev` starts it
automatically if it is not already listening.

### Demo accounts

| Role      | Email               | Password     |
| --------- | ------------------- | ------------ |
| Moderator | `admin@campus.edu`  | `admin123`   |
| Student   | `maya@campus.edu`   | `student123` |
| Student   | `daniel@campus.edu` | `student123` |

The board starts with eight sample listings. **Admin → Settings → Reset demo
data** restores everything and logs the moderator out.

### Environment variables

See `.env.example`. Important settings:

| Variable                | Default             | Purpose                                         |
| ----------------------- | ------------------- | ----------------------------------------------- |
| `PORT`                  | `3000`              | HTTP port                                       |
| `NODE_ENV`              | `development`       | `production` enables `Secure` session cookies   |
| `DB_HOST`/`DB_PORT`     | `127.0.0.1`/`3306`  | MySQL connection                                |
| `DB_USER`/`DB_PASSWORD` | `root`/empty        | MySQL credentials                               |
| `DB_NAME`               | `campus_lost_found` | Database created automatically                  |
| `AUTO_SETUP`            | `true`              | Create schema/seed on boot (`false` to disable) |
| `BCRYPT_ROUNDS`         | `10`                | Password hashing cost                           |
| `SESSION_DAYS`          | `7`                 | Session cookie lifetime                         |
| `MAX_UPLOAD_BYTES`      | `5242880`           | Photo upload limit (5 MB)                       |
| `*_RATE_LIMIT`          | `20`/`10`/`30`      | Requests per 15 min for login/register/claims   |

---

## What's included

| Feature                                                  | Where                     |
| -------------------------------------------------------- | ------------------------- |
| Browse, keyword search, category/status filters, sorting | `index.html`              |
| Report a lost or found item                              | `report.html`             |
| Photo upload with client-side resizing                   | `report.html`             |
| Item detail, contact details, claim form                 | `item.html?id=…`          |
| Approve / decline claims, mark as returned               | item page, `account.html` |
| My listings, claims received, claims sent                | `account.html`            |
| Moderation queue, hide/delete, member roles, settings    | `admin.html`              |
| Login / registration                                     | `login.html`              |

### Listing lifecycle

`open` → (a claim is approved) `claimed` → (owner/moderator) `resolved`.
Reopening sets the listing back to `open`. New listings publish immediately
while **auto-approve** is on; turn it off in **Admin → Settings** to send new
posts to the moderation queue, visible only to their author and moderators.

---

## API overview

All endpoints return JSON and use the session cookie automatically
(`credentials: 'same-origin'`). Errors look like `{ "error": { "message": "…" } }`.

| Method & path                              | Access      | Purpose                              |
| ------------------------------------------ | ----------- | ------------------------------------ |
| `GET /api/health`                          | public      | Health check                         |
| `GET /api/auth/me`                         | any         | Current session user or `null`       |
| `POST /api/auth/register`                  | public      | Create account (first user = admin)  |
| `POST /api/auth/login`                     | public      | Log in, sets `campuslf_sid` cookie   |
| `POST /api/auth/logout`                    | any         | Destroy server-side session          |
| `GET /api/items`                           | any         | Visible listings (pending filtered)  |
| `GET /api/items/:id`                       | any         | Single visible listing               |
| `POST /api/items`                          | signed in   | Create listing (multipart `photo`)   |
| `PATCH /api/items/:id`                     | owner/admin | Change `status` (owner) / `approved` |
| `DELETE /api/items/:id`                    | owner/admin | Delete listing and its photo         |
| `POST /api/items/:itemId/claims`           | signed in   | Send a claim                         |
| `PATCH /api/items/:itemId/claims/:claimId` | owner/admin | `approve` or `decline` a claim       |
| `GET /api/users`                           | admin       | List members                         |
| `PATCH /api/users/:id`                     | admin       | Change member role                   |
| `DELETE /api/users/:id`                    | admin       | Remove member                        |
| `GET`/`PUT /api/settings`                  | admin       | Read / update `autoApprove`          |
| `POST /api/admin/reset`                    | admin       | Reset database to demo data          |

---

## Security model

- **Passwords** are hashed with bcrypt (`bcryptjs`) on the server. Hashes are
  never returned by the API, and login failures share one generic message.
- **Sessions** are random 256-bit tokens stored hashed (SHA-256) in MySQL. The
  raw token lives only in an `httpOnly`, `SameSite=Lax` cookie; `Secure` is set
  when `NODE_ENV=production`. Logout and reset delete the server-side session.
- **Authorization** is checked per endpoint: only owners or moderators can
  modify listings, only owners/moderators can answer claims, moderation routes
  require the `admin` role, and pending listings are filtered server-side.
- **Validation** runs server-side for auth, listings, claims, roles and settings.
  SQL queries use parameter placeholders throughout.
- **Rate limiting** (`express-rate-limit`) guards login, registration and claim
  creation (per IP, 15-minute windows; configurable via env).
- **Security headers** come from `helmet` with a self-only Content Security
  Policy (`script-src 'self'`, `img-src 'self' data: blob:`, no inline scripts).
  `style-src` allows inline styles because the UI uses a few CSS custom
  properties; `upgrade-insecure-requests` is disabled for local HTTP.
- **Uploads** are capped at 5 MB, checked by magic bytes (JPEG/PNG/WebP) as well
  as MIME type, stored under `server/uploads/` with random names, and served
  read-only. They are never stored in the database or the browser.

---

## Project structure

```
.
├── index.html / report.html / item.html / login.html / account.html / admin.html
├── 404.html, favicon.svg, og-image.svg, robots.txt
├── css/                     design system split by concern (all files ≤ 300 lines)
├── js/
│   ├── config.js            optional API origin for separate frontend hosting
│   ├── store.js             async API client + session cache (window.LF)
│   ├── ui.js / ui-nav.js    shared UI helpers and navigation
│   ├── browse.js / report.js / login.js / item.js / account.js / admin.js
│   └── *-views.js            page view templates
├── server/
│   ├── server.js / app.js   startup, helmet CSP, static hosting, error handling
│   ├── config.js            env-driven configuration
│   ├── db/                  pool, schema.sql, demo seed data, setup CLI
│   ├── lib/                 validation, serialization, uploads, errors, queries
│   ├── middleware/          session auth, rate limiters
│   ├── routes/              auth, items, claims, admin
│   └── uploads/             uploaded photos (git-ignored, created at runtime)
├── tests/
│   ├── api/                 Supertest + MySQL integration tests
│   └── unit/                jsdom tests for the browser API client
├── e2e/                     Playwright end-to-end lifecycle test
├── scripts/
│   ├── dev-db.js            project-local MySQL start/stop helper
│   └── serve-static.js      static-only preview server (no API)
└── .github/workflows/ci.yml CI, MySQL service, coverage, Pages deploy
```

---

## Testing and CI

```bash
npm run lint            # ESLint 9 flat config
npm run format:check    # Prettier
npm test                # Vitest API integration + client tests (needs MySQL)
npm run test:coverage   # coverage with thresholds (needs MySQL)
npx playwright install chromium
npm run test:e2e        # resets the database, then runs the full flow
```

API tests read the same `DB_*` env vars as the server and use `DB_NAME` — point
them at a disposable test database (for example `campus_lost_found_test`). The
Playwright config starts the backend and runs `db:reset` before the suite.

GitHub Actions runs lint/format/tests with coverage, Playwright E2E, and deploys
the static frontend to GitHub Pages on `main` when Pages is enabled. To point a
Pages deployment at a separately hosted API, set a repository variable
`LF_API_BASE` (for example `https://api.example.com`); otherwise the deployed
Pages build has no backend and only the static shell is served.

---

## Design notes & limitations

- Palette: campus blue (`#2563eb`) on soft off-white, amber for **lost** and
  green for **found**; mobile-first breakpoints at 900/760/560 px; respect for
  `prefers-reduced-motion`, visible focus rings and ARIA live regions.
- Photos are stored on the server's local filesystem; for multi-instance or
  serverless production deployments, swap `server/lib/upload.js` for S3/object
  storage. Session and rate-limit stores are likewise single-instance (in-memory
  limiter).
- There is no email verification, password reset or CSRF token beyond
  `SameSite=Lax` cookies; add those before exposing the app to the public.
- Run behind HTTPS in production so `NODE_ENV=production` cookies are sent.
