# FudIt.fun

Web3 trench-culture platform for posting structured Fud (bearish) or Glaze
(bullish) calls on crypto projects, with a public reputation score (Fud
Score) tracking whether calls age well.

This is the MVP scaffold. Built so far:

1. Wallet connect auth (Sign-In with Ethereum) + user profile (username,
   wallet address, Fud Score)
2. Project submission form (name, chain, contract address, socials)

Not yet built: project detail pages with live price data, Fud/Glaze posts,
voting, scheduled Fud Score scoring, leaderboard, rank titles, share cards.

## Stack

- **Frontend**: React + Vite + TypeScript, wagmi + RainbowKit (wallet
  connect / SIWE), Tailwind CSS
- **Backend**: Node + Express + TypeScript, `pg` (raw SQL, no ORM)
- **Database**: Postgres
- **Auth**: Sign-In with Ethereum (SIWE), JWT in an httpOnly cookie

## Prerequisites

- Node.js 20+
- A running Postgres instance

## Setup

```bash
npm install

# Backend env
cp backend/.env.example backend/.env
# edit backend/.env — set DATABASE_URL to point at your Postgres instance

# Frontend env
cp frontend/.env.example frontend/.env
# optionally set VITE_WALLETCONNECT_PROJECT_ID (get a free one at
# https://cloud.walletconnect.com) — without it, wallet connect still works
# locally via RainbowKit's demo project id, but you'll want your own before
# shipping to real users.

# Create the database (adjust to your local Postgres setup)
createdb fudit

# Run migrations (creates users + projects tables)
npm run migrate
```

## Run locally

```bash
# terminal 1
npm run dev:backend   # http://localhost:4000

# terminal 2
npm run dev:frontend  # http://localhost:5173
```

Open http://localhost:5173, connect a wallet, sign the SIWE message to
authenticate, then submit a project.

## Project structure

```
backend/
  src/
    config.ts            env config
    db/                  pg pool, schema.sql, migration runner
    middleware/auth.ts    session cookie -> req.session
    routes/                auth.ts, users.ts, projects.ts
    services/              authService (SIWE + nonce), userService, projectService
    utils/jwt.ts

frontend/
  src/
    providers/Web3Provider.tsx   wagmi + RainbowKit config
    context/AuthContext.tsx       SIWE sign-in flow, current user state
    lib/api.ts                     fetch wrapper (credentials: include)
    pages/                          Home, SubmitProject, Profile
    components/Navbar.tsx
```

## API

| Method | Path                    | Auth | Description                          |
| ------ | ------------------------ | ---- | ------------------------------------- |
| GET    | `/auth/nonce`            | –    | Issue a SIWE nonce                    |
| POST   | `/auth/verify`           | –    | Verify SIWE message + signature, sets session cookie |
| POST   | `/auth/logout`           | –    | Clear session cookie                  |
| GET    | `/auth/me`                | ✓    | Current user                          |
| GET    | `/users/:wallet`          | –    | Public profile lookup by wallet       |
| PUT    | `/users/me/username`      | ✓    | Set/change username                   |
| GET    | `/projects`                | –    | List submitted projects               |
| GET    | `/projects/:id`             | –    | Project detail                        |
| POST   | `/projects`                | ✓    | Submit a project                      |

## Notes / known MVP limitations

- SIWE nonces are stored in-memory on the backend — fine for one instance,
  won't survive a restart or scale past a single process. Swap for Redis
  before running multiple backend instances.
- No indexer: price/liquidity data will come from Dexscreener/Birdeye's
  public APIs when the project detail page is built, keeping infra cheap.
