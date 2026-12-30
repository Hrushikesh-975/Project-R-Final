# Azure Deployment Guide — Ajara Nisarga Resort

This guide describes a production-ready deployment approach for the Ajara Nisarga Resort web application on Microsoft Azure.

## Target architecture

- **Frontend (SPA):** Azure Static Web Apps
- **Backend (API):** Azure App Service (Linux, Node.js)
- **Database (initial):** SQLite stored on **persistent** Azure storage mounted to the App Service
- **Transport:** HTTPS only

> Important: Do **not** store `bookings.db` inside ephemeral deployment paths. SQLite data must live on persistent storage and be backed up.

## 1. Prerequisites

- Azure subscription
- Azure CLI (`az`) installed (optional but recommended)
- GitHub repository connected for CI/CD (recommended)
- Node.js LTS locally for build/test validation
- Production domain/DNS access (if configuring custom domain)

## 2. Backend deployment (Azure App Service)

### 2.1 Create App Service
1. Create a **Resource Group** (e.g. `rg-ajara-nisarga`).
2. Create an **App Service Plan** (Linux).
3. Create a **Web App** (Node.js runtime, e.g. Node 20 LTS).
4. Configure deployment:
   - GitHub Actions (recommended), or
   - ZIP deploy / Azure DevOps pipeline

**App root:** `backend/`

### 2.2 Configure startup
- App Service should run the backend from the `backend` folder.
- Startup command (if needed): `npm start`
- The backend listens on `process.env.PORT` (already supported).

### 2.3 Configure application settings (environment variables)
In **App Service > Configuration > Application settings**, set:

| Name | Example / Notes |
|---|---|
| `NODE_ENV` | `production` |
| `PORT` | Provided by Azure (optional to set manually) |
| `FRONTEND_URL` | `https://<your-static-web-app-domain>` (comma-separated if multiple) |
| `ADMIN_USERNAME` | Admin username |
| `ADMIN_PASSWORD_HASH` | **Required in production** (bcrypt hash) |
| `SESSION_SECRET` | Long random secret value |
| `DATABASE_PATH` | Persistent path, e.g. `/home/data/bookings.db` |
| `VAPID_PUBLIC_KEY` / `VAPID_PRIVATE_KEY` | Optional fixed keys for browser phone push; generated automatically and stored in SQLite if omitted |
| `SMTP_HOST` | Optional email alerts via SMTP, e.g. `smtp.gmail.com` (or configure Gmail + App Password in Admin > Settings) |
| `SMTP_PORT` | Optional email alerts, `587` (or `465` with `SMTP_SECURE=true`) |
| `SMTP_USER` | Optional email alerts, sender Gmail/SMTP address |
| `SMTP_PASS` | Optional email alerts, Gmail App Password (not your normal password) |
| `ADMIN_NOTIFY_EMAIL` | Optional recipient for admin alerts (defaults to `sindhujadhav975@gmail.com`) |
| `NTFY_TOPIC` | Optional phone push: private topic from the ntfy app (`https://ntfy.sh`) |
| `TELEGRAM_BOT_TOKEN` / `TELEGRAM_CHAT_ID` | Optional phone push via Telegram bot |

> Do not commit secrets to source control. Use Azure App Settings / Key Vault integration.
> Free phone push needs no Azure settings: after deploying, open **Admin → Settings** on your phone and click **Enable Phone Notifications**, then **Send Test Notification**. For email/ntfy/Telegram, add the optional variables above and restart the App Service.

Generate bcrypt hash locally:
```bash
node -e "require('bcryptjs').hash('your-strong-password', 12).then(console.log)"
```

### 2.4 Enable persistent storage for SQLite (critical)
SQLite requires a writable, persistent filesystem path.

**Recommended approach:**
1. In App Service, ensure persistent storage is enabled for `/home` (Linux App Service persists `/home` by default in many configurations, but verify for your plan/setup).
2. Create/use a data directory such as `/home/data`.
3. Set `DATABASE_PATH=/home/data/bookings.db`.
4. Verify after redeploy/restart that bookings remain.

**Alternative (recommended for resilience):** mount Azure Files and point `DATABASE_PATH` to the mounted path.

> Validate persistence by creating a test enquiry, restarting the app, and confirming the record still exists.

### 2.5 Health check and logging
- **Health endpoint:** `GET /api/health`
- Configure **App Service Health Check** path to `/api/health`.
- Enable **App Service Logs** / **Log Stream** / Application Insights (recommended) for monitoring.
- Backend logs avoid customer PII; continue to avoid logging sensitive request bodies.

### 2.6 CORS and HTTPS
- Set `FRONTEND_URL` to the exact Static Web App origin(s).
- Enforce HTTPS-only in App Service.
- Backend already supports CORS allowlist and production proxy trust.

## 3. Frontend deployment (Azure Static Web Apps)

### 3.1 Create Static Web App
1. Create an **Azure Static Web App** resource.
2. Connect to the GitHub repo and select the build configuration:
   - **App location:** `frontend`
   - **Output location:** `dist`
   - **API location:** *(leave empty; backend is separate App Service)*

### 3.2 Build configuration
The frontend uses Vite:
- Build command: `npm run build`
- Output: `frontend/dist`

Set Static Web App environment/build variables as needed:
- `VITE_API_URL=https://<your-backend-app>.azurewebsites.net`

> Vite env vars are embedded at build time. Rebuild/redeploy frontend when changing `VITE_API_URL`.

### 3.3 SPA route fallback (React Router)
Azure Static Web Apps must rewrite unknown routes to `index.html` for client-side routing.

Create `frontend/staticwebapp.config.json` (included in this repo if added) with a navigation fallback, for example:

```json
{
  "navigationFallback": {
    "rewrite": "/index.html",
    "exclude": ["/assets/*", "/*.css", "/*.js", "/*.png", "/*.jpg", "/*.jpeg", "/*.webp", "/*.svg", "/*.ico", "/robots.txt", "/sitemap.xml"]
  },
  "responseOverrides": {
    "404": {
      "rewrite": "/index.html",
      "statusCode": 200
    }
  }
}
```

Also ensure `robots.txt` and `sitemap.xml` remain publicly accessible.

### 3.4 Custom domain and HTTPS
- Add custom domain(s) in Static Web App settings.
- Configure DNS records as instructed by Azure.
- HTTPS certificates are managed by Azure Static Web Apps for supported configurations.
- Update:
  - `FRONTEND_URL` in backend app settings
  - canonical/OG/sitemap URLs in frontend/public files if domain changes

## 4. Database operations (SQLite)

### 4.1 Backup procedure
Because SQLite is a file database, backups must copy the database file safely.

**Basic backup (App Service SSH/console):**
1. Stop traffic or perform during low activity if possible.
2. Copy the DB file from persistent storage:
   - Source: `$DATABASE_PATH` (e.g. `/home/data/bookings.db`)
   - Destination: backup location (Azure Files/share/blob via mounted path or download)
3. Keep timestamped backups, e.g. `bookings-YYYYMMDD-HHMM.db`

**Recommended:** automate backups (scheduled job/script) to Azure Storage and periodically test restores.

### 4.2 Restore procedure
1. Put app in maintenance mode (or stop app) to avoid writes.
2. Replace `bookings.db` at `DATABASE_PATH` with the backup copy.
3. Restart the App Service.
4. Verify with `/api/health` and admin dashboard.

### 4.3 Data persistence checklist
- [ ] `DATABASE_PATH` points to persistent storage
- [ ] Test enquiry persists after app restart
- [ ] Test enquiry persists after redeploy
- [ ] Backup and restore tested

## 5. Post-deployment verification

### Functional
- [ ] Frontend loads over HTTPS
- [ ] Client-side routes refresh correctly (SPA fallback)
- [ ] `GET /api/health` returns `200 OK`
- [ ] Stay enquiry submission works and stores data
- [ ] Event enquiry submission works and stores data
- [ ] Admin login/logout works
- [ ] Admin booking list/status updates work
- [ ] CORS blocks unauthorized origins

### Security
- [ ] `ADMIN_PASSWORD_HASH` configured (no default/plain prod password)
- [ ] Secrets stored only in Azure configuration (not repo)
- [ ] HTTPS enforced
- [ ] CORS restricted to production frontend domain(s)
- [ ] No PII in logs

### SEO/UX
- [ ] robots.txt and sitemap.xml accessible
- [ ] canonical/OG URLs match production domain
- [ ] Contact details and map links verified

## 6. Scaling and future improvements

- **SQLite limitation:** suitable for low-to-moderate traffic and simple deployments; concurrent writes are limited.
- **Recommended upgrade path:** migrate to **Azure Database for PostgreSQL** for scalability, concurrency, managed backups, and operational resilience.
- Add Application Insights dashboards/alerts
- Add CI checks (lint/build/tests) before deploy
- Add automated DB backup jobs and retention policy
- Consider admin MFA / stronger auth if expanding admin capabilities

## 7. Important notes

- Do not perform production deployments or DNS changes without explicit authorization.
- Do not assume SQLite data persists automatically on Azure App Service; always configure and verify `DATABASE_PATH` on persistent storage.
- Keep frontend and backend deployments/configurations separate in this architecture.
