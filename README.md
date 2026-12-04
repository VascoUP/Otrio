# Otrio Online

A real-time multiplayer web version of **Otrio** built with Next.js (App Router), TypeScript, Tailwind CSS, and Server-Sent Events (SSE). Create a room, send the link to a friend, and play head-to-head from anywhere.

## Features

- **Shareable Room Links**: Create a game in one click and share `/game/<CODE>` with a friend.
- **Real-Time Sync (SSE)**: Instant board updates, turn indicators, and rematch requests with automatic reconnection.
- **Full Otrio Rules**:
  - 3×3 board with Small, Medium, and Large concentric ring slots.
  - Detects all 4 win conditions: same-size line, ascending sequence (S → M → L), descending sequence (L → M → S), and concentric bullseye.
  - Persistent score tracking across rematches with alternating starting player.
- **Zero-Config Local & Single-Node Hosting**: Uses an in-memory store out of the box, with optional Upstash Redis support (`UPSTASH_REDIS_REST_URL` / `UPSTASH_REDIS_REST_TOKEN`) for serverless deployments like Vercel.

## Getting Started

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) to create a game, then open the invite link in a second browser window (or send it to a friend) to play.

## Scripts

- `npm run dev` — Start development server
- `npm run build` — Production build
- `npm run start` — Start production server
- `npm run typecheck` — Run TypeScript type checking
- `npm test` — Run Otrio game engine unit tests
