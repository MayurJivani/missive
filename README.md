<div align="center">

# Missive

**Love Letter for the whole table, illustrated and played on your phones.**

[Play it](https://missive.futile.studio) · [Futile Studio](https://futile.studio)

[![live](https://img.shields.io/badge/live-missive.futile.studio-0d0b19?style=flat-square&labelColor=0b0b0b)](https://missive.futile.studio)
![React](https://img.shields.io/badge/React-19-0b0b0b?style=flat-square&logo=react)
![Node](https://img.shields.io/badge/Node-26-0b0b0b?style=flat-square&logo=nodedotjs)
![Socket.IO](https://img.shields.io/badge/Socket.IO-4-0b0b0b?style=flat-square&logo=socketdotio)
![last commit](https://img.shields.io/github/last-commit/MayurJivani/missive?style=flat-square&labelColor=0b0b0b&color=0d0b19)

</div>

> **Futile Studio** · Games, card game · Live since Dec 2026

## How a round goes

Missive is Love Letter, played to the Z-Man 2019 rulebook, for 2 to 6 players. The deck has 21 cards valued 0 to 9, and one card is set aside face down at the start of each round. With two players, three more go face up. On your turn you draw one card and play one of the two in your hand. Cards knock rivals out, peek at hands, swap them or shield you for a turn. When one player is left, or the deck runs out, the highest card wins the round and a favour token. A tie gives every tied player a token, and a lone Spy earns one extra.

| Players | Tokens to win |
| --- | --- |
| 2 | 6 |
| 3 | 5 |
| 4 | 4 |
| 5 or 6 | 3 |

| Card | Value | Copies | What it does |
| --- | --- | --- | --- |
| Spy | 0 | 2 | Token at round end if you are the only one left who played or discarded a Spy |
| Guard | 1 | 6 | Name a card other than Guard; if they hold it, they are out |
| Priest | 2 | 2 | Look at another player's hand |
| Baron | 3 | 2 | Compare hands, the lower value is out |
| Handmaid | 4 | 2 | Nobody can target you until your next turn |
| Prince | 5 | 2 | Any player, yourself included, discards and draws again |
| Chancellor | 6 | 2 | Draw two, keep one of three, put two at the bottom |
| King | 7 | 1 | Trade hands with another player |
| Countess | 8 | 1 | Must be played if you also hold the King or a Prince |
| Princess | 9 | 1 | Play or discard her and you are out |

## Ways to join a table

- **Room code or link.** The host shares the code, or the `/r/CODE` link.
- **QR code.** The lobby shows one; players scan it from the cover.
- **Listen.** The host's device plays the room code as a sound above hearing, and phones nearby tap Listen to join. This uses a vendored copy of Knock (`src/vendor/knock`).
- **Rejoin.** A dropped player can take their seat back by name or account, and the host is asked first when a new device claims a seat by name.

Accounts are optional. They keep a ledger of matches, wins, rounds and tokens, and you can sign in with a password or through Futile Club. The cover also has the full card collection (`/cards`) and the rules (`/rules`).

## Stack

React 19, Vite, Tailwind and Motion on the front, with Zustand for state. Node and TypeScript (run with tsx) on the back, with Express and Socket.IO. The rules live in `shared/engine.ts` as pure functions over plain JSON, with randomness passed in, so tests can replay any deal. Rooms and accounts are kept in `rooms.json` and `accounts.json` under `DATA_DIR`.

## Running it locally

Node 26 is what the Docker image uses.

```bash
npm install
npm run dev      # server on :4451, Vite on :5173 (proxies /api, /socket.io and /auth/club)
```

Production build:

```bash
npm run build
PUBLIC_URL=http://localhost:4451 npm start
```

Or with Docker: `docker build -t missive .` and run it with `PUBLIC_URL` set and a volume on `/data`. The image listens on 4451.

## Configuration

All settings are read once in `server/env.ts`:

- `PORT`: default 4451.
- `DATA_DIR`: where rooms and accounts are kept, default `data`.
- `PUBLIC_URL`: the public origin, used for reset links. Required when `NODE_ENV=production`.
- `CLUB_URL`: the Futile Club server for single sign on.
- `BREVO_API_KEY`, `MAIL_FROM`: password reset mail through Brevo.
- `ROUND_PAUSE_MS` (9000), `HOST_GRACE_MS` (20000), `CLAIM_MS` (120000): the pause between rounds, how long a dropped player is waited for before their seat closes or the host passes on, and how long a seat claim by name waits for the host.
- `TRUST_PROXY=1`: trust `X-Forwarded-For` for the rate limits.

## Tests

```bash
npm test          # Vitest: rules, engine properties, accounts, Club, joining, server
npm run typecheck
npm run e2e       # full match on desktop, phone and tablet browsers; needs npm run build and a Chromium (CHROME=...)
```

The Docker build runs the unit tests too, so a failing test stops the image.

## Deploy

Port on Jinx: 4481 (missive.futile.studio). Check or pick ports with FRC/port.sh; the full table is in FRC/DEPLOY.md.

Every push to `main` builds `ghcr.io/mayurjivani/missive` (`.github/workflows/image.yml`). Coolify runs it from `deploy/compose.yaml` with a read-only filesystem, all capabilities dropped and 256 MB of memory. `deploy/deploy.sh` sets up the state directory and the Caddy block on the box; secrets come from `/etc/apps/missive.env`, never from the repo.

## Licence

No licence file yet, all rights reserved. The vendored Knock code in `src/vendor/knock` is MIT.

---

<p align="center">
  <a href="https://futile.studio"><img src="https://raw.githubusercontent.com/MayurJivani/MayurJivani/main/assets/futile-studio.png" alt="futile.studio" width="180"></a>
  <br>
  <sub>Built by <a href="https://github.com/MayurJivani">Mayur Jivani</a>. Everything is futile. Do it anyway.</sub>
</p>
