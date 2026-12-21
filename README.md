# Cadence — Team Availability Tracker

A full-stack team availability dashboard backed by SQLite with real-time Server-Sent Events (SSE) synchronization, strict server-confirmed state updates, automatic rollback on request failures, search, and role filtering.

## Features

- **SQLite Persistence**: Uses Node's built-in `node:sqlite` (`DatabaseSync`) with a `members` table (`id`, `name`, `role`, `department`, `location`, `timezone`, `email`, `avatar_url`, `available`, `updated_at`) automatically seeded with 6 realistic sample members on first run.
- **REST API**:
  - `GET /members` — returns the full ordered list of team members (`available` serialized as boolean `true` or `false`).
  - `PATCH /members/:id` — validates `id` and `{ "available": boolean }`, persists the update via parameterized SQL, and broadcasts the change immediately to all connected dashboards.
  - `GET /events` — Server-Sent Events stream pushing `sync:init`, `member:updated`, and `presence:updated` frames with keepalive heartbeats.
- **Real-Time Multi-Tab Sync**: Any toggle change made in one browser window (or via `curl` / API) updates every other open dashboard instantaneously without refreshing.
- **Confirmed-Only Toggle Updates & Rollback**: Clicking a toggle displays a pending indicator while keeping the card color and top availability count locked to the confirmed server state. Only after `PATCH /members/:id` succeeds do the card and counter transition; if the request fails, the toggle switches back with a shake animation and displays an error banner with a **Retry** action.
- **Search & Role Filtering**: Live search across name, role, department, and location, combined with a dynamically populated role filter dropdown and availability status tabs (`All`, `Available`, `Unavailable`).
- **Dual Views**: Switch seamlessly between responsive **Cards** (green when available, grey when unavailable) and **Table** views.
- **Mobile-First Responsive Layout**: Adapts cleanly from desktop (`1440px`) grids down to phone screens (`390px`) with generous touch targets and zero horizontal overflow.

## Screenshots

### Desktop (`1440 × 900`)
![Cadence desktop dashboard](docs/screenshots/desktop.png)

### Phone (`390 × 844`)
![Cadence mobile dashboard](docs/screenshots/phone.png)

## Tech Stack

- **Frontend**: React 19, TypeScript, Tailwind CSS v4, Lucide Icons, Vite
- **Backend**: Express 4, Node.js `node:sqlite`, Server-Sent Events (SSE)
- **Testing**: Node's built-in test runner (`node:test` + `tsx`)

## Prerequisites

- **Node.js 22.5+** (includes `node:sqlite` natively — no native compiler toolchain required)
- **npm**

## Setup & Run Locally

1. Install dependencies:
   ```bash
   npm install
   ```

2. (Optional) Copy environment defaults:
   ```bash
   cp .env.example .env
   ```
   By default the server listens on port `3000` and stores the SQLite database at `./data/availability.db`.

3. Start the development server (Express API + SSE + Vite middleware on port 3000):
   ```bash
   npm run dev
   ```

4. Open `http://localhost:3000` in your browser. Open a second tab side by side to watch live availability changes sync immediately across both views.

## Production Build

```bash
npm run build
NODE_ENV=production npm start
```

## Running Tests & Type Checks

```bash
npm test
npm run lint
```

## API Examples

Fetch all members:
```bash
curl http://localhost:3000/members
```

Toggle member #1 to unavailable (updates SQLite and broadcasts over `/events`):
```bash
curl -X PATCH http://localhost:3000/members/1 \
  -H "Content-Type: application/json" \
  -d '{"available": false}'
```

Verify validation (returns HTTP `400`):
```bash
curl -X PATCH http://localhost:3000/members/1 \
  -H "Content-Type: application/json" \
  -d '{"available": "yes"}'
```

## Database Schema

```sql
CREATE TABLE IF NOT EXISTS members (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT NOT NULL,
  role TEXT NOT NULL,
  department TEXT NOT NULL,
  location TEXT NOT NULL,
  timezone TEXT NOT NULL,
  email TEXT NOT NULL UNIQUE,
  avatar_url TEXT NOT NULL,
  available INTEGER NOT NULL DEFAULT 0 CHECK (available IN (0, 1)),
  updated_at TEXT NOT NULL
);
```

## Checklist Verification

- Refreshing the page preserves all saved states directly from SQLite.
- Failed `PATCH` requests never leave a mismatched card color or count; the toggle reverts and displays an accessible alert banner and inline error message.
- The top availability count (`X / 6 available`) is derived directly from the authoritative member list so it always matches the cards.
- Changes made by another user or API client appear instantly over Server-Sent Events without a manual refresh.
