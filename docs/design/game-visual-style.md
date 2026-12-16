# Arcade game visual style

Arcade shares one cast of stylized athletes across five miniature sports venues. The visual signature is a big jersey number above a single dark stripe, repeated on uniforms, cars, scoreboards, and phones.

![A first-person view from Gavin's race car](./arcade-cockpit-style.png)

Race from inside the car. Show the steering wheel, the driver's gloves, and a clear view of the road ahead. Use a steady camera and keep the dashboard low so drivers can read the next turn. Other cars carry small number plates at bumper height.

The laptop gives each driver their own viewport. A two-driver race can use two stacked views. Plan a four-quadrant layout for four drivers. The phone remains a controller. The still shows one driver's view at full size to make the camera and equipment easy to judge. Validate visibility again at actual split-screen sizes.

Keep the [track overview](./arcade-racing-style.png) for the lobby or race intro. The cut-corner venue base, thick court markings, matte surfaces, and number plates carry across all five games. Both views use the same hand-modeled [Three.js scene](./racing-style-study.mjs) and [layout](./racing-style-study.html).

## Players and equipment

The [modular character design](./character-direction.md) is the current athlete reference. It shows the same 3D body wearing racing, boxing, and dodgeball equipment.

- Build from one shared robot body with rounded shells, a compact face display, and separate rigid limb groups. Reuse the same silhouette and pivots across the lineup.
- Keep each player's jersey number and stripe pattern recognizable when they switch games. Equipment changes with the sport. The driver's head shell carries their race color, the boxer wears oversized gloves, and the bowler carries a ball. A car carries its driver's number where the overhead camera can see it.
- Assign seats a number, a stripe pattern, and a color. Repeat these on the phone, on the shared screen, and on the results board. Pair team colors with a symbol or label so players can recognize their side by more than color.
- Favor strong poses that read across the room. Make a boxer's windup, a goalie's dive, and a dodgeball catch clear in silhouette. Keep critical gameplay readable when effects are reduced.

## Venues and materials

- Use a low, beveled base, cut-corner rails and posts, large equipment, and thick court markings. Choose a few large shapes for each venue so the play area reads at laptop size.
- Use matte surfaces, one shadow tone per material, and restrained highlights. Put a simple grounded shadow under each athlete and car. Let the sand-colored bowling lane and painted court markings carry the identity of their venues.
- Build on near-black `#111010` and near-white `#FAF9F7`. Use warm sand `#D9B99B` for surfaces and trim, lemon yellow `#FFE04B` for active controls and highlights, and signal red `#FF5154` for the opposing team, marks, or alerts. Use labels and shapes to distinguish red teams from red status cues. Keep blue, purple, and green out of the palette.
- Use a steady camera that shows the playable area and leaves room for scores. Let the sport decide the angle. Close-ups belong in intros, replays, and results where they cannot hide live play.

## First five games

| Game | Shared laptop view | Sport-specific equipment |
| --- | --- | --- |
| Car Racing | Split-screen first-person cockpit views during the race; overhead track preview before the start | Low, numbered cars, thick lane lines, helmets, and rubber barriers |
| Boxing | Side-on view that keeps both fighters and their windups visible | Padded corners, ropes, and oversized gloves |
| Penalty Shootout | Centered view with the full goal in frame and space for the score | Molded goal frame, net, boots, and keeper gloves |
| Bowling | View down parallel lanes so each player can see their own roll and the other scores | Warm wood-look lane inserts, round pins, and matte balls |
| Dodgeball | Elevated view of the full 2v2 court, with clear sightlines across the center line | Low side rails, team bibs, and soft rubber balls |

## Lobby, scoreboard, and phone

- Use Anybody for headings and Atkinson Hyperlegible Next for names, instructions, and scores. Give the room lobby, countdown, scoreboard, and results a shared layout.
- Keep each phone focused on the sport's controls. Reuse the same button shapes, pressed states, player number, and connection indicator. Show private choices on the phone when revealing them would affect play, such as where the keeper plans to dive.
- Carry the current near-white and near-black themes into the lobby and phone interface. Keep arena lighting steady across both modes so equipment, team markings, and court lines remain recognizable.

The first racing prototype establishes the reusable athlete, palette, venue materials, player identifiers, and scoreboard. Use the boxing ring to check that those choices hold up when the characters move from an overhead view to a close side view.
