# Handoff: swarm/2026-12-25

Branch `swarm/2026-12-25`, not merged, not deployed. Every commit is pushed.

## What changed

| Commit | Area | What |
| --- | --- | --- |
| `a3e0b08` | Dependencies | Express 5, Vite 8, Vitest 5, TypeScript 7, Motion 15 and the rest at latest; Docker base `node:26-slim` (current LTS). `npm outdated` empty, `npm audit` 0 vulnerabilities. |
| `dc50844` | Security | CSP, `nosniff` and `Referrer-Policy` on every reply; socket payloads capped at 16 kB; wrong room codes throttled (60 per 10 min per address); room creation capped (30 per 10 min); registration capped (20 per hour per address, counted before scrypt). |
| `26fc861` | Bugs | A second tab (or a fast reconnect) no longer loses its lobby seat; a socket that creates or joins another room now releases its old seat, so the host passes on. |
| `a2d545f` | Performance | Table and side screens lazy-loaded (main chunk now 438 kB, was 484 kB); `/assets/*` served `immutable` for a year. |
| `ec5e11e` | UI | Focus ring readable on paper panels (was champagne on cream); phone table header wraps under the title so the room code shows. |
| `1c9f449` | Features | Screen wake lock at the table; on your turn the phone buzzes and a hidden tab's title says "Your turn". |
| `abef737` | Content | Cover sighs: 25 lines, was 5. Moved to `src/ui/sighs.ts`, with a uniqueness and length test. |

### Why the throttles look like this

- **Room codes:** keyed by client address (CF-Connecting-IP from the local proxy, `X-Forwarded-For` only with `TRUST_PROXY=1`). A whole party can share one NAT, so the limit is generous and only wrong codes count. A token that already holds a seat in the room skips the gate, so a lockout never stops a reconnect or the host. This is stricter than Noggin, which lets any join to a live room through: here a locked address cannot keep probing live codes.
- **Without an address** (direct loopback, as in tests) the key falls back to the socket id.
- **CSP:** `script-src blob:` is for Knock's audio worklet; `style-src 'unsafe-inline'` because React and Motion write style attributes. Checked in Chromium with no console violations on every screen.

## What failed and the fix

| Failed | Fix |
| --- | --- |
| Previous session stopped mid-work with the security diff uncommitted and the dependency commit unpushed. | Reviewed the diff, kept it, changed the join gate (it refused even seat holders, the trap in GUIDELINES), pushed. |
| `enter()` kicked the old socket before recording its own seat, so the kicked socket's disconnect saw an empty seat and the lobby timer removed a live player. | Set `socket.data` first, then kick. Test: "a second tab with the same token takes the seat". |
| Switching rooms on one socket left the old seat `connected` forever. | Shared `away()` for disconnect and room switches. Test: "moving to another room releases the old seat". |
| `room:ready` from a socket whose seat was gone threw a raw TypeError text. | Plain "You are not in a room." error. |
| First longer sighs would clip on a 390 px phone (`whitespace-nowrap` script text). | Capped at 32 characters, enforced by the test. |

## Left for the owner

- Deploy is your call: nothing here was shipped. A staging look at the phone table header first is worthwhile.
- `public/og.png` is 746 kB. It is only fetched by link previews; regenerating it as JPEG with `npm run og` would need a script and `index.html` change, so it was left.
- The GUIDELINES trap list could gain: "Set the new socket's seat before kicking the old one, or the kicked socket's disconnect handler empties the seat." Not added, since this pass worked only inside Missive.
- Wake lock and vibration only work on HTTPS and on browsers that support them; untested on a real phone.

## Next session prompt

> Missive (`~/Projects/FRC/Missive`), branch `swarm/2026-12-25`. Read HANDOFF.md. Check the phone table header and the paper focus ring on a real phone, then decide whether to merge. If merging, run `npm test`, `npm run build` and `npm run e2e` first.
