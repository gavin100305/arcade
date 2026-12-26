<div align="center">

# Arcade

**Your laptop is the console. Your phones are the controllers.**

[**Play Arcade**](https://grabarcade.vercel.app/games) · [Join on your phone](https://grabarcade.vercel.app/join) · [Run locally](#run-locally)

[![Play the 40-second Arcade Game Night trailer](docs/arcade-trailer.jpg)](https://grabarcade.vercel.app/arcade-game-night.mp4)

[Watch the trailer](https://grabarcade.vercel.app/arcade-game-night.mp4) · [Download MP4 (720p, 18 MB)](public/arcade-game-night.mp4?raw=true)

</div>

## Start a game night

1. **Host a room.** Open the [game library](https://grabarcade.vercel.app/games) on a laptop, select **Host room** and choose how you’ll play.
2. **Invite everyone.** Add players on your screen with **+**. Friends on other laptops can join using the room link or the eight-digit laptop code.
3. **Pair your phones.** Scan your player’s QR code or enter the code beneath it at [grabarcade.vercel.app/join](https://grabarcade.vercel.app/join). Everything runs in the browser.
4. **Ready up.** Pick a game, choose your characters and let the host start the match.

| Mode | Who’s playing |
| --- | --- |
| **Solo** | Play against the computer directly from the library. |
| **Couch** | Everyone shares one screen. |
| **Online** | Each player joins from their own laptop. |
| **Hybrid** | Groups on different laptops play together in one room. |

**Playable now** · Car Racing, Boxing, Dodgeball and Penalty Shootout. Bowling is available as a preview.

[Game rules and controls](docs/game-guide.md) · [Phone pairing and troubleshooting](docs/pairing.md)

## Run locally

Use Node.js 24 and pnpm 10.34.10.

```bash
git clone https://github.com/gavin100305/arcade.git
cd arcade
pnpm install --frozen-lockfile
pnpm dev
```

Open [localhost:3000](http://localhost:3000). To test with a phone, connect both devices to the same Wi-Fi and open the laptop’s **Network** URL on both. Over plain HTTP, use the phone’s Camera app or enter the pairing code.

Local rooms live in memory and reset when the server restarts. See the [pairing guide](docs/pairing.md) for persistent storage and deployment options.

---

Built by [Gavin Soares](https://github.com/gavin100305) with Next.js, React, TypeScript and Three.js. The phone controller idea was inspired by [SPIN Tennis](https://codex-24-tt.vercel.app/).
