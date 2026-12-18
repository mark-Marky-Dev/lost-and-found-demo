# Campus Lost &amp; Found

[![CI](https://github.com/mark-Marky-Dev/lost-and-found-demo/actions/workflows/ci.yml/badge.svg)](https://github.com/mark-Marky-Dev/lost-and-found-demo/actions/workflows/ci.yml)
[![codecov](https://codecov.io/gh/mark-Marky-Dev/lost-and-found-demo/branch/main/graph/badge.svg)](https://codecov.io/gh/mark-Marky-Dev/lost-and-found-demo)

A small, dependency-free website for a campus lost-and-found board. Students can
report items they lost, post items they found, search the board, and claim an
item with proof of ownership. Moderators can review, hide and delete listings.

Everything runs in the browser — no server, no build step, no install.

---

## Run it

**Option 1 — just open it**

Double-click `index.html`. That's it.

**Option 2 — serve it locally** (recommended; behaves exactly like hosting)

```bash
# Python 3
python -m http.server 8000

# or Node
npx serve .
```

Then visit <http://localhost:8000>.

---

## Demo accounts

| Role      | Email               | Password     |
| --------- | ------------------- | ------------ |
| Moderator | `admin@campus.edu`  | `admin123`   |
| Student   | `maya@campus.edu`   | `student123` |
| Student   | `daniel@campus.edu` | `student123` |

Or register your own account on the **Create account** tab.

The board starts with eight sample listings so the search and filters have
something to work with. **Admin → Settings → Reset demo data** restores it all.

---

## What's included

| Feature                                                  | Where                     |
| -------------------------------------------------------- | ------------------------- |
| Browse, keyword search, category/status filters, sorting | `index.html`              |
| Report a lost item                                       | `report.html?type=lost`   |
| Report a found item                                      | `report.html?type=found`  |
| Photo upload with automatic resizing                     | `report.html`             |
| Item detail, contact details, claim form                 | `item.html?id=…`          |
| Approve / decline claims, mark as returned               | item page, `account.html` |
| My listings, claims received, claims sent                | `account.html`            |
| Moderation queue, hide/delete, member roles, settings    | `admin.html`              |
| Login / registration                                     | `login.html`              |

### Listing lifecycle

```
open ──(claim approved)──▶ claimed ──(owner/moderator)──▶ resolved
  ▲                                                          │
  └────────────────────(reopen)──────────────────────────────┘
```

New listings are published immediately while **auto-approve** is on (the
default). Turn it off in **Admin → Settings** and every new post enters a
review queue first, visible only to its author and moderators.

---

## Project structure

```
.
├── index.html          Browse + search
├── report.html         Create a listing
├── item.html           Listing detail + claims
├── login.html          Login / register
├── account.html        My posts and claims
├── admin.html          Moderation panel
├── 404.html            Not-found page
├── favicon.svg         Site icon
├── og-image.svg        Social preview image
├── robots.txt          Crawler rules
├── css/
│   ├── base.css        Design tokens + layout
│   ├── nav.css         Top navigation
│   ├── buttons.css     Button styles
│   ├── components.css  Hero, panels, filters
│   ├── forms.css       Forms and photo picker
│   ├── cards.css       Listing cards
│   ├── detail.css      Badges, item detail, lists, stats
│   ├── widgets.css     Tables, empty states, toasts
│   └── responsive.css  Media queries
├── js/
│   ├── store-utils.js  Storage helpers, ids, demo password hashing
│   ├── seed-data.js    Demo accounts and sample listings
│   ├── store.js        Data layer core: auth + settings
│   ├── store-items.js  Listings, claims, seeding
│   ├── ui.js           Shared nav, cards, badges, toasts
│   ├── browse.js       Search and filter logic
│   ├── report.js       Form validation + image compression
│   ├── item-views.js   Detail page fragments
│   ├── item.js         Detail page and claim workflow
│   ├── login.js        Auth screens
│   ├── account-views.js Dashboard fragments
│   ├── account.js      User dashboard
│   ├── admin-views.js  Moderation panel fragments
│   └── admin.js        Moderation panel
├── package.json        Lint / format scripts and pinned dev tooling
└── README.md
```

### Data layer

`js/store.js` is the only module that touches `localStorage`. Everything else
calls `window.LF`. Storage keys are namespaced under `campuslf.*`.

| Key                    | Contents                             |
| ---------------------- | ------------------------------------ |
| `campuslf.items.v1`    | Listings, each with a `claims` array |
| `campuslf.users.v1`    | Accounts (salted password hash)      |
| `campuslf.session.v1`  | Current user id                      |
| `campuslf.settings.v1` | Board settings (`autoApprove`)       |

To plug in a real backend later, replace the bodies of the `LF` functions that
read and write items/users — the UI code does not need to change.

---

## Known limitations (it's a front-end prototype)

These are deliberate trade-offs, not oversights:

- **Passwords are hashed with a simple non-cryptographic function.** Anyone with
  devtools can read `localStorage`. Never use this auth design for real accounts.
- **Data is per browser.** Listings do not sync between devices, and clearing
  site data deletes everything.
- **One upload per listing** and photos are capped at roughly 900 px to stay
  within the ~5 MB `localStorage` quota.
- **No server-side validation.** All checks run in the browser.

To make it a real service you would add a backend (Node/Express, Supabase or
Firebase all fit well), move the logic in `store.js` to API calls, hash passwords
with bcrypt/argon2 on the server, and store photos in file storage rather than
`localStorage`.

---

## Design notes

- Palette: campus blue (`#2563eb`) on a soft off-white background, with amber
  for **lost** and green for **found** so the two are distinguishable at a glance.
- Mobile-first breakpoints at 900 px, 760 px and 560 px; the nav collapses into a
  hamburger menu under 760 px.
- Respects `prefers-reduced-motion`, uses visible focus rings, labelled inputs,
  `aria-live` for toasts and `role="alert"` for form errors.

To change the accent colour, edit `--blue-600` (and friends) at the top of
`css/base.css`.

---

## Tooling

```bash
npm install
npm run lint
npm run format:check
npm test                # Vitest unit tests
npm run test:coverage   # unit tests with coverage thresholds
npx playwright install chromium
npm run test:e2e        # Playwright login → report → claim → approve → resolve
```

The GitHub Actions workflow in `.github/workflows/ci.yml` runs lint, format
checks, unit tests with coverage, Playwright end-to-end tests, and deploys the
static frontend to GitHub Pages on `main`.
