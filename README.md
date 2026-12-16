# Arcade

Turn a laptop browser into a shared multiplayer console. Friends scan a QR code and their phones become controllers tailored to each game. The inspiration was a multiplayer tennis game where phones acted as rackets. The bigger idea is one pairing flow that works across original games.

The launch page is live at [grabarcade.vercel.app](https://grabarcade.vercel.app).

## Local setup

Use Node.js 24 and pnpm 10.34.10.

```sh
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000) to see the launch page. The Next.js
site lives at the repository root.

Run `pnpm lint`, `pnpm typecheck`, and `pnpm build` before pushing.

See the [QR pairing API guide](docs/pairing.md) for laptop and phone integration,
local testing and Vercel storage setup.

## First experiment

The first five games are Car Racing, Boxing, Penalty Shootout, Bowling, and
Dodgeball. They share the characters, materials, and interface described in the
[game visual style guide](docs/design/game-visual-style.md).

Open a room on a laptop, join from two phones without installing anything, pick names and colors, then play a short round. Try a simple racing game with touch steering and optional tilt. Show each player which vehicle they control. Keep the room together for a rematch.

Test on iOS and Android. Check input latency, simultaneous presses, screen rotation, permission denial and reconnecting after a phone locks. Make touch controls usable without motion sensors or haptics.

## Open design choices

Consider a browser game loop on the host, a small room service and WebSockets for inputs. Keep scores and game state authoritative on the host. Use short-lived pairing links, cap room size and clear stuck inputs when someone disconnects. Choose the stack after trying the interaction.

## Where it could go

Give the console a distinctive startup sound, tactile game library and player avatars. Try a drawing game or a mystery where phones reveal private clues. Once two games work, extract the shared controller and room APIs into an SDK. Community publishing, achievements and audience-scale play are later possibilities.

Car Racing is the first gameplay prototype. The site currently hosts the launch page.
