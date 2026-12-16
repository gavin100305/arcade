# Arcade character direction

![One 3D athlete body with racing, boxing, and dodgeball equipment](./arcade-modular-athletes.png)

Arcade uses purpose-built robot athletes. The shallow display, circular side caps, and numbered chest plate give the same character a recognizable silhouette in all five games. The plates and equipment carry player colors.

The image is a render of the actual geometry in the [Three.js source](./modular-athlete-study.mjs), with the [reference layout](./modular-athlete-study.html). The three poses share one body builder. The robot's shoulders, elbows, wrists, hips, knees, ankles, waist, and head are separate pivot groups.

## Build from these parts

- Reuse the same rounded shells, joint caps, and flat chest plate across the roster. Choose a panel color and number to identify a player. Keep the single chest stripe and compact face display.
- Put sport-specific gear on the wrist or body groups. Racing uses the forearms and gloves in the cockpit. Boxing uses wider gloves. Dodgeball attaches the ball to the wrist while it is held. Bowling can reuse that attachment with a different ball, and Penalty Shootout can use the same boots.
- Start motion with rigid rotations at the existing joints. The first animation pass needs a handful of poses, with small changes in the display for reactions. Keep shoulders and waist clear of the shell during those poses before adding any joints or detail.
- Render player portraits from the same geometry for the lobby, phone, and results. Reuse the number for the car plate and split-screen HUD.

This study establishes the body, proportions, materials, and attachment points. The reference is posed geometry. Movement, hit reactions, and game controls still need implementation.

## Approved landing page portraits

Use the [preserved portrait renderer](./portrait-reference.mjs) as the visual reference for gameplay. The earlier study above has different head proportions, eye sizes, materials and lighting. Keep this renderer separate from the game so changes can be compared against a stable reference.

The following procedure reproduced all six files in [public/players](../../public/players) byte for byte on the original machine. Chrome, GPU and system font differences may change pixels on another machine.

1. Bundle the module with Three.js 0.180.0 (tested with esbuild 0.25.12). Load the bundle in Chrome with a `<div id="stage"></div>` present. The original capture used Playwright Core 1.66.0 and SwiftShader.
2. Call `window.draw(mode)` once per pose. Decode the returned PNG data URL. With sharp 0.35.6, use `.trim({threshold: 2}).resize({height: 1000}).webp({quality: 94})`. Compare against the corresponding WebP in a separate output folder.
3. Retain the 30° perspective camera, lighting, ACES filmic tone mapping and exposure 1.04 for comparisons. Use the [Three.js colour management guide](https://threejs.org/manual/pages/color-management.html) when adapting materials to the game. Colours below are material inputs. Highlights and shadows change the rendered appearance.

| Pose | Number | Shell | Meshes | Triangles |
| --- | --- | --- | ---: | ---: |
| wave | 07 | #FFB800 | 47 | 21,146 |
| racing | 07 | #FFB800 | 47 | 22,238 |
| boxing | 12 | #FF302E | 49 | 22,322 |
| football | 10 | #FFF8EE | 104 | 22,070 |
| bowling | 03 | #FFA85A | 47 | 30,698 |
| dodgeball | 24 | #D6AD89 | 44 | 21,770 |

These are geometry counts from traversing each posed model, including props. They do not measure frame time. The football draws a patch per triangle corner, repeating the same 12 positions five times. Deduplicate those patches before profiling the game.

## First playable model

Start with 07. Keep the head at 1.18× the study scale and its local height at 0.80. Both unlit #FFF9ED eyes measure 0.064 × 0.118 × 0.036 before head scaling. Keep the #1B1716 screen, #211C1B joints, #FFF9F1 shells and #BA7955 knee caps. Plastic roughness is 0.42 and metalness is 0.06.

- Build a neutral stance with both soles grounded. Give each side its own named shoulder, elbow, wrist, hip, knee and ankle. Keep the waist and head independent. Use [parented rigid parts](https://threejs.org/manual/pages/scenegraph.html) so a joint rotation leaves the shells intact.
- Check front, side, back and three-quarter views, then match the wave portrait. Test blinks, weight shifts, a step and a wave with [animation clips](https://threejs.org/manual/pages/animation-system.html). Check feet for sliding and elbows for clipping.
- Keep player number and colour independent of sport. Add equipment mounts and test the steering wheel first. The portrait wheel is attached to the torso. In the cockpit, drive both hand targets from the wheel and test their contact at full lock in each direction.
- Profile four players in a shared scene and split-screen on a laptop. Share geometry and materials where possible. Keep the static portraits for phones and the landing page. Export a [GLB](https://threejs.org/docs/pages/GLTFExporter.html) if a separate viewer or Blender needs the model.
