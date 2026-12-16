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
