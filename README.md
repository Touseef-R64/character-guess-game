# Guess The Character 🎭

A real-time, multiplayer "guess who/what you are" party game.

Each player is secretly assigned a character, place, event, animal, or object
from a category pool the host picks. Everyone else can see your assignment —
you can't. Take turns asking the room questions to figure out who you are.

Two answer modes, set per room:
- **Fixed answers** — other players respond with Yes / No / Maybe / Not sure / Sometimes / Mostly.
- **Custom answers** — other players type free-text answers, capped at a character limit the host sets.

No accounts required — players just enter a name and a room code.

## Stack

- **Backend:** Django + Django REST Framework (room/player REST endpoints) + Django Channels (websockets) + Redis (channel layer) + PostgreSQL
- **Frontend:** Next.js (App Router) + Tailwind CSS + native WebSocket client, no extra socket library needed
- **Deployment:** Docker Compose (redis, postgres, backend, frontend)

## Project layout

```
character-guess-game/
├── docker-compose.yml
├── backend/                Django + Channels project
│   ├── core/                settings, asgi/wsgi, urls
│   └── game/                 models, consumers (websocket game logic), REST views
└── frontend/                Next.js (App Router) + Tailwind app
    ├── app/
    │   ├── layout.jsx         fonts, global shell
    │   ├── page.jsx            Home
    │   ├── create/page.jsx     Create Room
    │   ├── join/page.jsx       Join Room
    │   ├── join/[code]/page.jsx  Join Room, prefilled code
    │   └── room/[code]/page.jsx  the live game room
    ├── components/          Button, PlayerTag, RedactedBar, JoinForm
    ├── lib/
    │   ├── api.js             REST calls
    │   ├── socket.js          WebSocket wrapper
    │   └── session.js         localStorage-based "no account" player session
    └── tailwind.config.js   design tokens (colors, fonts)
```

### Design notes

The UI leans into the game's core idea — a name tag everyone else can read
except you. Each player renders as a torn-corner "name tag" card
(`.name-tag` in `app/globals.css`), and your own hidden identity shows as a
**redacted censor bar** (`components/RedactedBar.jsx`) instead of a plain
blank, with a subtle scan-line animation (disabled under
`prefers-reduced-motion`). Type pairing is Space Grotesk (display) + Inter
(body) + IBM Plex Mono (room codes, scores), loaded via `next/font/google`
— this requires outbound access to `fonts.googleapis.com` at build time.

## Quickstart (Docker)

```bash
docker compose up --build
```

This starts:
- `redis` — channel layer for websockets
- `db` — Postgres database
- `backend` — Django + Daphne (ASGI) on http://localhost:8000, auto-runs migrations and seeds default categories on boot
- `frontend` — Next.js dev server on http://localhost:3000

Open http://localhost:3000, create a room, and share the room code with friends
(open more browser tabs/windows to simulate other players).

Django admin is available at http://localhost:8000/admin/ once you create a
superuser:

```bash
docker compose exec backend python manage.py createsuperuser
```

## Running without Docker (local dev)

**Backend** (needs Python 3.12, and either a local Redis + Postgres, or drop
the `POSTGRES_*` env vars to fall back to SQLite):

```bash
cd backend
python -m venv .venv && source .venv/bin/activate
pip install -r requirements.txt
export REDIS_HOST=localhost
python manage.py migrate
python manage.py seed_categories
daphne -b 0.0.0.0 -p 8000 core.asgi:application
```

**Frontend** (needs Node 20; requires outbound internet access to
`fonts.googleapis.com` for `next/font/google` at build/dev time):

```bash
cd frontend
cp .env.example .env.local   # adjust API/WS URLs if needed
npm install
npm run dev
```

## How the game works

1. **Create a room** — host picks a name, answer mode (fixed or custom),
   character-limit (custom mode), max players, and which categories to draw
   from (defaults to all categories if none picked).
2. **Share the room code** — other players join with just a name, no
   account. Everyone connects over a websocket to `ws/rooms/<code>/`.
3. **Start the game** — the host assigns each connected player a random
   item from the chosen categories. Every player can see everyone else's
   assignment except their own.
4. **Turns rotate** — the current player asks a question about themselves.
   Everyone else answers (fixed choices, or free text under the char limit).
5. **Guessing** — any player can submit a guess at any time. Correct
   guesses are scored and flagged; the round can continue for others.
6. **New round / end game** — the host can reshuffle assignments for
   another round, or end the game to show the final leaderboard.

## Customizing the character pool

Categories and items live in the `game.Category` / `game.Item` models. Seed
data is in `backend/game/management/commands/seed_categories.py` — edit
that file (or use the Django admin) to add your own categories, e.g. "Anime
Characters", "80s Movies", "World Landmarks", etc. Re-run
`python manage.py seed_categories` after editing to load new entries (it's
idempotent — safe to re-run).

## Troubleshooting

**`ERROR Exception inside application: Timeout reading from redis:6379`**

This is a known compatibility issue, not a bug in this project's game
logic. `channels-redis==4.2.0` declares its `redis` dependency as
`redis>=4.6` with no upper bound, so a plain `pip install` can silently
pull in a much newer major version of `redis-py` (observed: 8.x) that has
async read-timeout behavior changes channels_redis 4.2.0 was never tested
against. Since Channels runs a background `BRPOP` (5s blocking timeout)
per open websocket to receive group broadcasts, any event-loop contention
— e.g. a new player connecting — can trip a spurious timeout that crashes
that consumer's receive loop.

This project's `backend/requirements.txt` pins `redis==5.0.1`, a version
contemporary with channels_redis 4.2.0's own test matrix, which resolves
it. If you see this error after changing dependencies, run `pip show
redis` inside the backend container/venv and pin it back down. The
`CHANNEL_LAYERS` config in `core/settings.py` also sets
`socket_keepalive`, `retry_on_timeout`, and `health_check_interval` as
defense-in-depth against transient Redis network blips.

If you're running with an existing container/volume, rebuild rather than
just restart so the pinned dependency actually gets installed:

```bash
docker compose build backend
docker compose up -d
```

## Production notes
- The provided `frontend/Dockerfile` runs the Next.js **dev server**, which
  is convenient for quick deployment/demoing but not optimized for
  production. For a real deployment, use `frontend/Dockerfile.prod`
  (multi-stage build using Next's standalone output) behind a reverse proxy
  (nginx/Caddy) that also fronts the Daphne backend, terminating TLS and
  forwarding `/ws/` to Daphne.
- Set a real `DJANGO_SECRET_KEY`, set `DJANGO_DEBUG=0`, and lock down
  `DJANGO_ALLOWED_HOSTS` / `CORS_ALLOWED_ORIGINS` to your real domain(s).
- Consider adding `channels-redis` sentinel/cluster config and Postgres
  connection pooling for larger deployments.
