<div align="center">

# Arcade

**Turn a laptop into a game console. Use your phones as the controllers.**

[![Next.js](https://img.shields.io/badge/Next.js-App_Router-26211C?style=for-the-badge&logo=next.js&logoColor=white)](https://nextjs.org/)
[![React](https://img.shields.io/badge/React-UI-149ECA?style=for-the-badge&logo=react&logoColor=white)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-Typed-3178C6?style=for-the-badge&logo=typescript&logoColor=white)](https://www.typescriptlang.org/)

[Open Arcade](https://grabarcade.vercel.app) · [Try the games](https://grabarcade.vercel.app/games) · [Run locally](#quick-start)

</div>

<picture>
  <img alt="Arcade’s Game night hero with three game characters" src="docs/arcade-hero.png">
</picture>

## Overview

Arcade is a browser-based party game console. The laptop is the shared screen. Players join from their phones with a QR scan or an eight-digit room code. No app installation is needed.

Car Racing, Boxing, Dodgeball and Penalty Shootout support Solo and multiplayer. Bowling is available as a library preview.

## What works

- **Game library.** Browse five games in a searchable menu with animated preview scenes. Save favourites for quick access.
- **Solo play.** Choose the **Solo** filter in the game library to race three computer drivers, box a CPU opponent, play team Dodgeball or take penalties against a CPU keeper. Solo opens a private lobby on your laptop or tablet. Phones join rooms as controllers, including when someone opens a direct game link.
- **Host room screen.** Open a room on the laptop and share its QR or short-lived room code.
- **Phone pairing.** Visit [`/join`](https://grabarcade.vercel.app/join) on a phone to scan a QR or enter a room code, choose a player name, and join the lobby. Camera scanning requires HTTPS or localhost. The phone’s Camera app can also open the invite link.
- **Room membership.** Join, reconnect, and leave a room. The lobby shows the players who have joined.

## Car Racing

Open **Car Racing → Solo race** in the game library. Choose a kart, circuit, one to five laps and a difficulty. Drive with WASD or the arrow keys, drift with Space and recover with R. Rookie drivers brake early, Pro drivers compete for boosts and Champion drivers carry more speed through corners. All four karts use the same physics. The race ends when you cross the finish line. Drivers still racing are ranked by distance.

Choose **Practice** to explore the circuits or **Lane Dodge** for the short obstacle game.

| Circuit | Lap length | Driving tip |
| --- | --- | --- |
| Sunburst Keys | 3.02 km | Watch for roadblocks as you approach the coastal flyovers. |
| Kitsune Pass | 3.78 km | Brake early for the linked hairpins where the road narrows to 14 m. |
| Ember Canyon | 3.85 km | Hold the accelerator on the turquoise lanes, then brake for the downhill chicane after the twin bridges. |

For a multiplayer race, the host opens the circuit below the lobby player count. Choose one to five laps and press **Confirm circuit** to update every paired screen. Other players can still choose their own karts.

## Penalty Shootout

Open **Penalty Shootout** in the library to explore Aurora Park, choose a player or practise against the computer. Solo has three difficulty levels. Couch uses one screen and two phones. Hybrid uses paired phones across screens. In Online each player can use their laptop or a paired phone.

Players alternate shooting and saving. Both see the goal from the penalty spot. The room keeps both targets private until both choices are locked. Each side gets five kicks unless the other side clinches the match early. Tied matches continue in pairs of kicks until one player leads.

- **Phone** — Swipe from the ball or glove towards the target. A faster swipe adds power or reach. Bend the swipe for curl. For precise placement, tap the goal and confirm. The lobby tutorial lets you try both roles.
- **Keyboard** — Aim with the arrows, adjust power with W and S, and curl a shot with A and D. Press Space to lock in. Keep the target centred to guard the middle.
- **Playback** — Pause or skip the introduction and replay on your screen. The host advances to the next kick or starts a rematch. Reduced motion skips the introduction and automatic replay.

## Dodgeball

Choose **Solo match** to play with a CPU teammate against two opponents. For multiplayer, ready four people in Couch, Online or Hybrid. Up to two players can share each keyboard. Pair a phone for each additional seat. Hybrid keeps groups together when possible. For a group of three, use **Shuffle teams** to form two pairs.

Win two rounds. Rush the center stripe to pick up a ball. Release a throw within five seconds or concede possession. Catch a live throw to eliminate the thrower and return a teammate. Blocking drops both balls. A tied round goes to sudden death with no returns.

| Action | First keyboard player | Second keyboard player |
| --- | --- | --- |
| Move | WASD | Arrows |
| Charge and release | Space | / |
| Lead aim | Z and X | [ and ] |
| Catch or block | F | Period |
| Duck or dodge while moving | G | Comma |
| Cancel charge | R | M |
| Pass | Q | Semicolon |
| Change target | E | Apostrophe |
| Change throw | T | L |

**Practice** runs a score-free rally. On a phone, tap **Controls** before the match to practise timing a catch. During play, use the left stick to move and drag the throw pad up or down to lead the target. Drag left beyond the pad to cancel.

## Boxing

Open [the arena](https://grabarcade.vercel.app/boxing) on a laptop. **Test controls** starts untimed practice against a moving partner. Choose **Rookie**, **Pro**, or **Champion**, then press **Fight CPU** for a best-of-three bout. Higher levels react faster and anticipate repeated attacks. Damage and stamina costs stay the same.

| Action | Keyboard |
| --- | --- |
| Move | Arrow keys |
| Jab, cross, uppercut | J, K, L |
| Hold guard | F |
| Dodge | D with a direction to slip, or D alone to pull back |
| Kick, slam | U, I |

Land a jab, then press cross as the glove comes back. Follow a clean cross with an uppercut. A jab can also lead into a kick, and an uppercut into a slam. Block or slip an incoming hit and answer quickly for a counter bonus. A miss uses up that opening.

For multiplayer, choose **Boxing** in a room with two players. On a paired phone, **Controls** lets you check the stick and seven buttons locally. Press **Done** to return. If the host starts a bout, the live controller takes over automatically.

The host can skip both entrances. A second knockdown in one round ends that round after the count and replay. At the decision, vote on your phone or the laptop you used to play. A rematch starts when both fighters agree.

## Quick start

### Requirements

- Node.js 24
- pnpm 10.34.10

### Install and run

```bash
git clone https://github.com/gavin100305/arcade.git
cd arcade
pnpm install --frozen-lockfile
pnpm dev
```

Open [http://localhost:3000](http://localhost:3000). Visit `/games` for the game library. To try phone pairing locally, open Arcade on your laptop, then open the same local origin on a phone on the same network. For camera scanning, use HTTPS or localhost. On a LAN HTTP address, scan with the phone’s Camera app or paste the invite link.

The development server stores rooms in memory when no Redis credentials are configured. Rooms are cleared when the server restarts. See the [QR pairing guide](docs/pairing.md) for LAN setup, invite behavior, API details, and optional Vercel storage configuration.

## Pairing flow

1. On the laptop, open `/games`, select **Host room** and choose **Couch**, **Online** or **Hybrid**. Couch also offers solo and two-player keyboard racing.
2. For Online or Hybrid, choose **Share room link** next to the laptop code. Friends open the invitation and confirm **Connect laptop**, or enter the eight-digit code under **Join room**.
3. Each laptop automatically adds its player. Use **+** to add a local guest in Couch or Hybrid. Select your name to pick a game bot, wave or ready up.
4. Optionally choose **Pair phone**. Scan that screen’s QR or enter its phone code at `/join`, then choose the player to control.
5. For racing or boxing, ready all players and start the game from the host screen.

See the [pairing API guide](docs/pairing.md) for the route reference and implementation details.

## Built with

- [Next.js](https://nextjs.org/) App Router and [React](https://react.dev/)
- [TypeScript](https://www.typescriptlang.org/)
- [Three.js](https://threejs.org/) for interactive scenes
- [jsQR](https://github.com/cozmo/jsQR) for in-browser QR decoding

## Inspiration

Arcade’s phone-control concept was inspired by [SPIN Tennis](https://codex-24-tt.vercel.app/), where phones act as tennis rackets. Arcade explores that shared-screen, phone-controller idea across a library of original game concepts.

## Author

Created by **Gavin Soares**.

[@gavin100305 on GitHub](https://github.com/gavin100305)
