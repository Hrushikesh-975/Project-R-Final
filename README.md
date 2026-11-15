# Ajara Nisarga Resort — Web Application

Production-oriented resort website and booking enquiry system for **Ajara Nisarga Resort** (Near Parewadi & Pethewadi, Ajara, Kolhapur, Maharashtra, India).

This repository contains:
- **Frontend:** React 19 + Vite + React Router (SPA)
- **Backend:** Node.js + Express REST API
- **Database:** SQLite (configurable path, suitable for persistent storage in Azure)

> Important: The stay and event flows are **enquiry systems**. Submissions are saved and shared with the resort team, but availability is **confirmed by the resort** (not automatically confirmed online).

## Features

### Public website
- Premium nature-resort UI with consistent branding (forest green / gold / cream)
- Pages: Home, About, Stay, Activities, Gallery, Sightseeing, Reviews, Contact, Event Booking, Nature Impact, 404
- Responsive layout (mobile/tablet/desktop) with accessible navigation and forms
- Stay enquiry modal/form with validation and WhatsApp continuation
- Event/package enquiry form (weddings, birthdays, anniversaries, corporate retreats, one-day picnics)
- Gallery with category filters and lightbox
- SEO basics: metadata, canonical/OG tags, sitemap, robots, JSON-LD resort schema

### Backend & admin
- Express API for stay/event enquiries and admin management
- SQLite persistence with migrations/indexes and configurable database path
- Admin authentication with session tokens, expiry, logout, and rate limiting
- Secure headers, restricted CORS (configurable), request size limits, safe logging (no PII)
- Protected admin endpoints for listing bookings and updating statuses
- Admin dashboard: KPIs, search/filter, status updates, WhatsApp quick contact, cancellation confirmation

## Tech stack

- **Frontend:** React, Vite, React Router DOM, CSS
- **Backend:** Node.js, Express, SQLite3, Helmet, express-rate-limit, bcryptjs
- **Dev tooling:** ESLint, npm scripts, optional concurrently, Windows startup scripts

## Project structure

```text
.
├── backend/                 # Express API + SQLite
│   ├── server.js
│   ├── database.js
│   ├── authMiddleware.js
│   ├── .env.example
│   └── package.json
├── frontend/                # React + Vite SPA
│   ├── public/              # Static assets (robots, sitemap, media)
│   ├── src/
│   │   ├── components/
│   │   ├── data/
│   │   ├── pages/
│   │   ├── services/
│   │   └── ...
│   ├── .env.example
│   └── package.json
├── start-project.bat        # Windows one-click local dev startup
├── stop-project.bat         # Windows stop script for local dev servers
├── AZURE_DEPLOYMENT.md      # Azure deployment and operations guide
├── package.json             # Root convenience scripts (optional)
└── README.md
```

## Prerequisites

- Node.js (v18+ recommended; v20+ preferred)
- npm

## Local development

### Option 1: One-click startup (Windows)

1. Double-click **`start-project.bat`** in the project root.
2. The script will:
   - detect the project root
   - check Node.js/npm
   - install missing frontend/backend dependencies
   - start backend and frontend in separate terminal windows
   - wait briefly for backend initialization
   - open the frontend URL in your browser
3. To stop servers, run **`stop-project.bat`**.

> These `.bat` files are for **local development only**. Azure production uses separate frontend/backend startup/deployment configurations.

### Option 2: Root npm script (requires root dependencies)

```bash
npm install
npm run dev
```

This runs backend and frontend together using `concurrently` (if installed).

### Option 3: Run frontend and backend manually

#### Backend
```bash
cd backend
npm install
# copy backend/.env.example to backend/.env and set values
npm run dev   # or: npm run server
```
Default: `http://localhost:5000`

#### Frontend
```bash
cd frontend
npm install
# copy frontend/.env.example to frontend/.env if needed
npm run dev
```
Default: `http://localhost:5173`

## Environment variables

### Backend (`backend/.env`)

See [`backend/.env.example`](backend/.env.example).

| Variable | Description |
|---|---|
| `PORT` | API port (default `5000`) |
| `NODE_ENV` | `development` or `production` |
| `FRONTEND_URL` | Allowed frontend origin(s), comma-separated |
| `ADMIN_USERNAME` | Admin username |
| `ADMIN_PASSWORD_HASH` | **Recommended/required for production.** bcrypt hash of admin password |
| `ADMIN_PASSWORD` | Development fallback only (do not use in production) |
| `SESSION_SECRET` | Long random secret for production environments |
| `DATABASE_PATH` | SQLite database path (use persistent storage in Azure, e.g. `/home/data/bookings.db`) |

Generate a bcrypt hash (example):
```bash
node -e "require('bcryptjs').hash('your-strong-password', 12).then(console.log)"
```

### Frontend (`frontend/.env`)

See [`frontend/.env.example`](frontend/.env.example).

| Variable | Description |
|---|---|
| `VITE_API_URL` | Backend API base URL (no trailing slash) |
| `VITE_WHATSAPP_NUMBER` | Resort WhatsApp number in international format without `+` |

**Do not commit real `.env` files or secrets.**

## API overview

- `GET /api/health` — health check
- `POST /api/book-stay` — create stay enquiry (public)
- `POST /api/book-event` — create event enquiry (public)
- `POST /api/admin/login` — admin login
- `POST /api/admin/logout` — admin logout (auth required)
- `GET /api/stay-bookings` — list stay enquiries (admin)
- `PATCH /api/stay-bookings/:id/status` — update stay status (admin)
- `GET /api/event-bookings` — list event enquiries (admin)
- `PATCH /api/event-bookings/:id/status` — update event status (admin)

Statuses: `new`, `contacted`, `confirmed`, `cancelled`, `completed`

## Build, lint, and test

### Frontend
```bash
cd frontend
npm install
npm run lint
npm run build
npm run preview
```

### Backend
```bash
cd backend
npm install
npm run start
# Health check:
# GET http://localhost:5000/api/health
```

### Suggested manual QA
- Verify all routes load and navigation works
- Submit stay and event enquiries (valid/invalid cases)
- Confirm enquiry success shows reference and "enquiry, not confirmed" messaging
- Admin login/logout, unauthorized access handling, status updates, search/filter
- Responsive checks (mobile/tablet/desktop)
- Confirm SQLite data persists across restarts when using a persistent `DATABASE_PATH`

## Security notes

- Set **`ADMIN_PASSWORD_HASH`** in production (do not rely on default/plain passwords)
- Use strong, unique `SESSION_SECRET`
- Restrict `FRONTEND_URL`/CORS to approved origins
- Keep `.env` and database files out of source control
- Rotate any credentials that were previously committed or exposed
- Admin routes are protected, but you should still deploy behind HTTPS and follow Azure security best practices

## Deployment (Microsoft Azure)

This project is prepared for a split deployment:
- **Frontend:** Azure Static Web Apps
- **Backend:** Azure App Service (Node.js/Express)
- **Database:** SQLite on **persistent** Azure storage (initial), with documented path to PostgreSQL for future scale

See **[AZURE_DEPLOYMENT.md](AZURE_DEPLOYMENT.md)** for detailed steps, environment variables, SPA fallback, health checks, persistent storage, backups, and custom domain guidance.

## Documentation

- [`AZURE_DEPLOYMENT.md`](AZURE_DEPLOYMENT.md) — Azure deployment and operations
- [`backend/.env.example`](backend/.env.example) — backend configuration template
- [`frontend/.env.example`](frontend/.env.example) — frontend configuration template

## Known/manual follow-ups (recommended)

- Replace representative/stock gallery imagery with verified on-site resort photos where available
- Add real guest reviews only with permission (do not fabricate)
- Configure production domain, HTTPS certificates, and DNS
- Set production admin password hash and secrets in Azure configuration
- Configure persistent storage mount for `DATABASE_PATH` and automated backups
- Consider migrating from SQLite to managed PostgreSQL if concurrency/scale requirements grow

## License

© 2026 Ajara Nisarga Resort. All rights reserved.
