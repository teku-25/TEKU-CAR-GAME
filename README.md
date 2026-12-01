# TEKU RACING CHAMPIONSHIP

A browser racing game built with Vite, Three.js, Socket.IO, and optional Supabase services.

## 1. Install and run

Open PowerShell in the project folder, then install the client dependencies:

```powershell
npm.cmd install --prefix client
```

Install the multiplayer server dependencies:

```powershell
npm.cmd install --prefix server
```

Start the website:

```powershell
npm.cmd run dev
```

Open `http://localhost:5173/`. Solo races work without the multiplayer server. Use WASD or arrow keys on desktop; on Android, use the on-screen steering and pedal controls.

For online rooms, open a second PowerShell window in the project folder and start the server:

```powershell
npm.cmd run dev:server
```

Open the site in two browser tabs, choose **Open online lobby**, create a private room in one tab, and join its code in the other. Both players must select **Ready up** before the host starts the race. Public matchmaking is also available.

## 2. Optional Supabase services

Supabase enables account registration, online profiles and garage syncing, verified race history, the global leaderboard, tournament enrollment, and protected admin tools.

1. Create a Supabase project and open its SQL Editor.
2. Run the complete, current `database/schema.sql` script. If you applied an older version before, run this updated script again so the added tracks, tournament weather field, and verified-race checks are installed.
3. Copy `client/.env.example` to `client/.env` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` using the project URL and public anon/publishable key.
4. Copy `server/.env.example` to `server/.env`; set `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` using the same project and its server-only service-role key.
5. Restart the website and race server, then create an account from **Driver profile**. If email confirmation is enabled, confirm the account before signing in.

Never put the service-role key in `client/.env`, browser code, source control, or a public message. The server verifies account tokens and saves only its own simulated multiplayer race results. Guest and solo races are not submitted as verified results. The schema and cloud flows have not been tested against your Supabase project; no project credentials are included here.

### Give an account admin access

First create and confirm the account in the game. Then, in Supabase SQL Editor, replace the email below with that account's email and run:

```sql
insert into public.admin_users (user_id, role)
select id, 'admin'
from auth.users
where lower(email) = lower('admin@example.com')
on conflict (user_id) do update set role = excluded.role;
```

Admin authorization is checked server-side against `admin_users`. The service-role key must remain on the server. Admins can manage tournament status and settings, player display names, reports, and the car/track catalog. Car changes are propagated to the live race server. Moderators can review reports but cannot make admin-only changes.

### Tournament scope

Players can browse events, enter while registration is open, and view seeded brackets. Admins start single-elimination brackets and cancel open or in-progress events. Players assigned to an active match can enter its private two-driver lobby from the bracket, ready up, and race the event's track and weather. The trusted race server verifies both accounts and results, then saves race history and advances the bracket in one database transaction. Byes advance automatically; winners receive tournament points, and the champion receives a championship achievement. Run one race-server instance; if it restarts mid-match, the next startup releases unfinished matches so the drivers can retry.

## 3. Installable/offline app

The production build includes a PWA manifest and service worker. Deploy the site over HTTPS (or test at `localhost`), visit it once while online, then use the browser's **Install app** prompt when available. Android Chrome supports installation; other browsers may offer a different install flow. On iOS, use Safari's **Share → Add to Home Screen**.

The service worker caches the app shell and production assets after they are requested. API and Socket.IO requests are intentionally never cached. The game can load its cached app shell offline after the first visit, but online multiplayer, authentication, and Supabase-backed features still require a network.

Pushing to `main` runs the GitHub Pages workflow and publishes the solo-playable website at `https://teku-25.github.io/TEKU-CAR-GAME/`. GitHub Pages hosts the frontend only; online multiplayer still needs the Node race server deployed separately.

## 4. Build and tests

Build the production website:

```powershell
npm.cmd run build
```

Run the multiplayer server tests:

```powershell
npm.cmd run test:server
```

## Current feature status

- Implemented: responsive homepage, four Three.js tracks (circuit, city, desert, mountain), clear/rain/sunset/night visuals with rain-adjusted grip, solo races against 12 AI drivers, difficulty settings, race controls/cameras/pickups/results, ten-car garage and tuning, Socket.IO private/public rooms for up to eight players matched by track and weather, readiness and reconnect grace period, server-simulated multiplayer movement, Supabase auth/profile/history/leaderboard groundwork, server-protected admin endpoints, tournament enrollment and single-elimination brackets with verified in-game two-player matches, and the production PWA shell. The solo-playable site is published on GitHub Pages.
- Requires your setup: Supabase credentials and applying `database/schema.sql`. Cloud-backed behavior cannot be confirmed until configured against your own project.
- Still not implemented: production hosting for the Node.js multiplayer server and testing on physical Android/iOS devices. GitHub Pages hosts the frontend only, so online multiplayer is unavailable on the public site until the race server is deployed separately. Private-room codes can be shared as friend invitations; a persistent friends list is not included.
- The race scene uses original geometry generated in code; no third-party car or track models are bundled. Optional Barlow Condensed and DM Sans fonts load from Google Fonts with system fallbacks.

## Project layout

- `client/` — Vite website, game, screens, and multiplayer client
- `server/` — Node.js and Socket.IO authoritative race server and admin API
- `shared/` — car catalog and shared performance calculations
- `database/schema.sql` — Supabase tables, policies, triggers, and verified-result RPC

The race server uses port `3001` by default. Copy `server/.env.example` to `server/.env` only when configuring Supabase, the port, or allowed browser origins. The Vite development server proxies API and Socket.IO requests to it.
