# Vice Store System Dashboard

This web server powers the Vice Store management dashboard for the Discord bot that lives in the `system/` project. It mirrors the ticket dashboard structure but focuses on guild configuration and module controls for the system bot.

## Features

- Public landing page for Vice Store with service highlights and developer credits.
- Discord OAuth2 login using Passport with session support.
- User dashboard with sidebar navigation and avatar display.
- System dashboard showing Discord guilds the user owns or administers, including bot membership detection and invite flow.
- Guild-specific dashboard scaffolding with category navigation (Overview, Server Settings, Utility, Moderation, Welcome, Logs, Roles Settings).
- Prefix update endpoint that persists to MongoDB and keeps the bot configuration in sync.

## Prerequisites

- Node.js 18+
- A MongoDB instance that already contains the `system` bot configuration documents.
- Discord application credentials (client ID, secret, redirect URL) and an optional bot token for REST lookups.

## Configuration

Create a `.env` file alongside `server.js` or populate `system/data/config.json` with the following keys:

```
MONGO_URL=
SESSION_SECRET=
DISCORD_CLIENT_ID=
DISCORD_CLIENT_SECRET=
DISCORD_CALLBACK_URL=
DISCORD_BOT_CLIENT_ID=
DISCORD_BOT_PERMISSIONS=
DISCORD_BOT_SCOPES=
DISCORD_BOT_TOKEN=
SYSTEM_DASHBOARD_ALLOWED=
```

Any values missing from the environment will fall back to `data/config.json` when possible. `SYSTEM_DASHBOARD_ALLOWED` accepts a comma-separated list of Discord user IDs that can bypass guild permission checks.

## Running the server

Inside the `system/` workspace run:

```powershell
npm install
npm run web
```

The dashboard defaults to port `4100` (configurable via `WEBSITE_PORT`).

## Development tips

- The API lives under `/api`. All endpoints require authentication.
- Static assets and pages are served from `website/public/`.
- `services/` contains the guild selection logic and MongoDB helpers; adjust these as the bot schema evolves.
- Update `public/styles.css` or add new JS modules under `public/` for custom UI interactions.

## TODOs / Future work

- Wire the Module Settings category to real toggles in `systemDB`.
- Integrate live updates through the existing websocket broadcast channel so bot settings refresh instantly.
- Reuse the ticket dashboard assets once the Ticket Dashboard navigation item is enabled.
