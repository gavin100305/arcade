import * as T from "three";
import { renderScale } from "../../render-scale";
import { buildRobot } from "../../characters/robot";
import { defaults, pose } from "../../characters/pose";
import { teams, type Avatar } from "../../profile/guest";
import type { Slug } from "../catalogue";
import type { TrackId } from "@/lib/pairing/lobby";

function actor(scene: T.Scene, id: Avatar) {
  const bot = buildRobot(id);
  const root = bot.root;
  const settings = defaults(id);
  settings.face = "Focused";
  settings.motion = "Idle";
  const shadow = new T.Mesh(
    new T.CircleGeometry(1, 40),
    new T.MeshBasicMaterial({ color: 0x0c0719, transparent: true, opacity: 0.38, depthWrite: false }),
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.023;
  shadow.scale.set(bot.kart ? 1.18 : 0.74, bot.kart ? 1.67 : 0.49, 1);
  root.add(shadow);
  scene.add(root);
  return {
    id,
    root,
    bot,
    settings,
    dispose() {
      root.removeFromParent();
      root.remove(shadow);
      shadow.geometry.dispose();
      shadow.material.dispose();
      bot.dispose();
    },
  };
}
export type Shot = {
  camera: T.PerspectiveCamera;
  hero: ReturnType<typeof actor>;
  t: number;
  dt: number;
  venue: number;
  play: number;
  lesson: number;
  entry: number;
  pan: number;
  orbit: number;
  aerial: number;
};
export type Selection = { player: Avatar; view: number; aerial: boolean; paused: boolean };
async function prepare(slug: Slug) {
  if (slug === "racing") return (await import("./race-world")).race;
  if (slug === "football") {
    const { stadium } = await import("../../penalties/stadium");
    return (scene: T.Scene) => {
      const park = stadium(scene);
      park.board("ARCADE CUP");
      return {
        dispose: park.dispose,
        draw({ camera, hero, t, venue, play, lesson, entry, pan, orbit, aerial }: Shot) {
          const angle = orbit + pan * .45 + Math.sin(t * .48) * .23 + entry * .6;
          hero.root.position.set(0, .01, 11);
          hero.root.rotation.y = -.18 + play * 3;
          hero.settings.motion = lesson > .2 || play > .2 || t % 6.28 < 3.14 ? "Action" : "Idle";
          const radius = 4.3 + entry * 2 + play * 4;
          camera.position.set(Math.sin(angle) * radius, 1.6 + 2 * entry + play * 1.4, 11 + Math.cos(angle) * radius);
          const bowl = T.MathUtils.smoothstep(aerial, 0, .5);
          const gate = T.MathUtils.smoothstep(aerial, .5, 1);
          const eye = new T.Vector3(-4 + Math.sin(t * .35) * 2, 2, 19)
            .lerp(new T.Vector3(13, 29, 48), bowl)
            .lerp(new T.Vector3(-43, 32, -103), gate);
          eye.y += Math.sin(gate * Math.PI) * 25;
          camera.position.lerp(eye, venue);
          camera.lookAt(0, 1.36 + venue * (bowl * 2 + gate * 5), 11 - play * 5 - venue * (6 + gate * 21));
          park.update(t, camera, .55);
        },
      };
    };
  }
  if (slug === "boxing") {
    const { arena } = await import("../../boxing/arena");
    return (scene: T.Scene) => {
      const stadium = arena(scene);
      let rival = actor(scene, "bandit");
      return {
        dispose() {
          rival.dispose();
          stadium.dispose();
        },
        draw({ camera, hero, t, venue, play, lesson, entry, pan, orbit, aerial }: Shot) {
          if (hero.id === rival.id) {
            rival.dispose();
            rival = actor(scene, hero.id === "bandit" ? "lucky" : "bandit");
          }
          const wide = venue * (1 - aerial);
          const face = play + venue * T.MathUtils.smoothstep(aerial, 0, 0.5);
          const angle =
            0.27 +
            Math.sin(t * 0.6) * 0.18 +
            pan * 0.5 +
            orbit +
            entry * 0.65 +
            wide * (0.5 + Math.sin(t * 0.15) * 0.65);
          const radius = 3.56 + wide * 10 + (play + venue * aerial) * 2.55 + entry * 2;
          const x = 1.24 * face;
          hero.root.position.set(-x, 0.01, 0);
          hero.root.rotation.y = -0.24 + face * 1.8;
          hero.settings.motion = face > 0.3 || lesson > 0.4 || t % 6.28 < 2.7 ? "Action" : "Idle";
          rival.root.visible = face > 0.05;
          rival.root.position.set(1.24, 0.01, 0);
          rival.root.rotation.y = -Math.PI / 2;
          rival.root.scale.setScalar(T.MathUtils.smoothstep(face, 0.05, 0.65));
          rival.settings.motion = "Action";
          pose(rival.bot, rival.settings, t + 1.58);
          camera.position.set(
            Math.sin(angle) * radius,
            1.58 + wide * 7 + (play + venue * aerial) * 2.35 + entry * 2,
            Math.cos(angle) * radius,
          );
          camera.lookAt(0, 1.38, 0);
          stadium.update(t, camera, 0.6);
        },
      };
    };
  }
  const { buildVenue } = await import("../../dodgeball/venue");
  return (scene: T.Scene) => {
    const court = buildVenue(scene, 20);
    const squad = [actor(scene, "orbit"), actor(scene, "tank"), actor(scene, "dash")];
    return {
      dispose() {
        squad.forEach((a) => a.dispose());
      },
      draw({ camera, hero, t, venue, play, lesson, pan, orbit, entry, aerial }: Shot) {
        const duplicate = squad.findIndex((a) => a.id === hero.id);
        if (duplicate !== -1) {
          const substitute = teams.Dodgeball.find((id) => id !== hero.id && !squad.some((a) => a.id === id))!;
          squad[duplicate].dispose();
          squad[duplicate] = actor(scene, substitute);
        }
        const open = venue + play;

        const angle = 0.42 + Math.sin(t * 0.66) * 0.18 + pan * 0.52 + orbit + entry * 0.7;
        hero.root.position.set(-5 * open, 0.01, 1.85 * open);
        hero.root.rotation.y = -0.22 + 1.64 * open;
        hero.settings.motion = lesson > 0.2 || play > 0.2 || t % 6.28 < 3.14 ? "Action" : "Idle";

        squad.forEach((a, i) => {
          a.root.visible = open > 0.02;
          a.root.scale.setScalar(T.MathUtils.smoothstep(open, 0.02, 0.65));
          a.root.position.set((i ? 5 : -5) + 0.6 * Math.sin(t + i), 0.01, i === 1 ? 2 : -2);
          a.root.rotation.y = i ? -1.5 : 1.5;
          a.settings.motion = i === 1 ? "Action" : "Idle";
          a.settings.gear = i === 1 ? "dodgeball" : "none";
          pose(a.bot, a.settings, t + 1.5);
        });
        const radius = 4.05 + entry * 3;
        camera.position.set(Math.sin(angle) * radius, 1.6 + entry * 2, Math.cos(angle) * radius);
        const wide = new T.Vector3(1.5 * Math.sin(t * 0.25), 20, 13);
        const end = new T.Vector3(9.3, 3.2, 3.5 + Math.sin(t * 0.5));
        camera.position
          .multiplyScalar(1 - open)
          .addScaledVector(wide.lerp(end, aerial), venue)
          .addScaledVector(new T.Vector3(-8.6, 3.1, 3.8), play);
        camera.position.y += Math.sin(play * Math.PI) * 4;
        camera.position.applyAxisAngle(new T.Vector3(0, 1, 0), orbit * open);
        camera.lookAt(0, 1.38 - open * 0.88, 0);
        court.roof.visible = camera.position.y < 8;
      },
    };
  };
}
function disposeScene(scene: T.Scene) {
  const materials = new Set<T.Material>();
  scene.traverse((o) => {
    if (o instanceof T.Mesh || o instanceof T.Points || o instanceof T.Line || o instanceof T.Sprite) {
      o.geometry.dispose();
      if (o instanceof T.InstancedMesh) o.dispose();
      for (const m of Array.isArray(o.material) ? o.material : [o.material]) materials.add(m);
    }
  });
  for (const m of materials) {
    for (const value of Object.values(m)) if (value instanceof T.Texture) value.dispose();
    m.dispose();
  }
}
export async function mount(
  canvas: HTMLCanvasElement,
  slug: Slug,
  track: TrackId,
  read: () => Selection,
  signal: AbortSignal,
) {
  if (signal.aborted) return;
  const create = await prepare(slug);
  if (signal.aborted) return;
  const renderer = new T.WebGLRenderer({ canvas, antialias: true, alpha: false });
  const scene = new T.Scene(),
    camera = new T.PerspectiveCamera(46, 1, 0.06, 2500);
  let world: ReturnType<typeof create>;
  try {
    world = create(scene, track);
  } catch (error) {
    disposeScene(scene);
    renderer.dispose();
    throw error;
  }
  let id = read().player,
    hero = actor(scene, id);
  const feature = canvas.closest(".spotlight");
  const root = feature ?? canvas.closest(".game-hub")!;
  const sections = Array.from(root.querySelectorAll("main > section"));
  const motion = matchMedia("(prefers-reduced-motion: reduce)");
  let pan = 0,
    pointer = 0,
    t = 0,
    last = 0,
    raf = 0,
    entry = 1,
    aerial = 0,
    position = 0,
    goal = 0,
    dirty = true;
  const quality = renderScale();
  function invalidate() {
    dirty = true;
    if (!raf && !document.hidden && !signal.aborted) raf = requestAnimationFrame(loop);
  }
  function resize() {
    const w = canvas.clientWidth,
      h = canvas.clientHeight;
    if (!w || !h) return;
    renderer.setDrawingBufferSize(w, h, quality.ratio(w, h, Math.min(devicePixelRatio, 1.6), 1300000));
    camera.aspect = w / h;
    camera.fov =
      (2 *
        Math.atan(
          Math.tan(slug === "racing" ? 0.41 : 0.47) *
            Math.max(1, 1.15 / camera.aspect) *
            (innerWidth <= 820 ? 1.2 : 1),
        ) *
        180) /
      Math.PI;
    camera.updateProjectionMatrix();
    scroll();
  }
  function scroll() {
    if (feature) {
      const rect = feature.getBoundingClientRect();
      goal = motion.matches ? 0 : T.MathUtils.smoothstep(-rect.top, 0, rect.height);
      invalidate();
      return;
    }
    const mid = innerHeight * (innerWidth <= 820 ? 0.68 : 0.5);
    const centers = sections.map((el) => {
      const rect = el.getBoundingClientRect();
      return rect.top + rect.height / 2;
    });
    goal = 0;
    for (let i = 1; i < centers.length; i++) goal += T.MathUtils.smoothstep(mid, centers[i - 1], centers[i]);
    invalidate();
  }
  let orbit = 0,
    dragStart = 0;
  canvas.addEventListener(
    "pointerdown",
    (e) => {
      if (!e.isPrimary || e.button !== 0) return;
      canvas.setPointerCapture(e.pointerId);
      dragStart = e.clientX;
    },
    { signal },
  );
  canvas.addEventListener(
    "pointermove",
    (e) => {
      if (!canvas.hasPointerCapture(e.pointerId)) return;
      orbit += ((dragStart - e.clientX) * Math.PI * 2) / canvas.clientWidth;
      dragStart = e.clientX;
      invalidate();
    },
    { signal },
  );
  canvas.addEventListener(
    "keydown",
    (e) => {
      if (e.key === "ArrowLeft" || e.key === "ArrowRight" || e.key === "Home") {
        e.preventDefault();
        orbit = e.key === "Home" ? 0 : orbit + (e.key === "ArrowRight" ? 0.3 : -0.3);
        invalidate();
      }
    },
    { signal },
  );
  function move(e: PointerEvent) {
    pointer = (e.clientX / innerWidth) * 2 - 1;
  }
  let visible = true;
  const visibility = new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    if (visible) { last = 0; invalidate(); }
  });
  visibility.observe(canvas);
  const observer = new ResizeObserver(resize);
  observer.observe(canvas);
  const layoutObserver = new ResizeObserver(scroll);
  sections.forEach((s) => layoutObserver.observe(s));
  addEventListener("scroll", scroll, { signal, passive: true });
  addEventListener("pointermove", move, { signal, passive: true });
  document.addEventListener(
    "visibilitychange",
    () => {
      if (document.hidden) {
        cancelAnimationFrame(raf);
        raf = 0;
      } else {
        last = 0;
        invalidate();
      }
    },
    { signal },
  );
  canvas.addEventListener("previewchange", invalidate, { signal });
  resize();
  position = goal;
  let previous: Selection | undefined;
  motion.addEventListener(
    "change",
    () => {
      invalidate();
    },
    { signal },
  );
  function draw(now: number) {
    const state = read();
    const still = motion.matches || state.paused;
    if (!dirty && state === previous && still && entry === 0) return;
    if (!still && now - last < 1000 / 60 - 1 && !dirty) return;
    if (previous && (previous.view !== state.view || previous.player !== state.player)) orbit = 0;
    previous = state;
    const elapsed = last ? (now - last) / 1000 : 0;
    if (!still && quality.sample(elapsed)) resize();
    const delta = Math.min(elapsed, 0.07);
    last = now;
    dirty = false;
    if (state.player !== id) {
      hero.dispose();
      id = state.player;
      hero = actor(scene, id);
      entry = 1;
    }
    const dt = still ? 0 : delta;
    t += dt;
    // Let the library camera follow the expanding cartridge. The shorter
    // entrance in each guide still responds immediately to a player swap.
    entry = still ? 0 : Math.max(0, entry - dt * (feature ? .67 : 1.15));
    if (!still) pan = T.MathUtils.damp(pan, pointer, 6, dt);
    position = still ? goal : T.MathUtils.damp(position, goal, 12, dt);
    const target = slug === "racing" ? Number(state.aerial) : state.view / 2;
    aerial = still ? target : T.MathUtils.damp(aerial, target, 6, dt);
    const venue = feature ? 0 : Math.max(0, 1 - Math.abs(position - 1)),
      play = Math.max(0, 1 - Math.abs(position - 2)),
      lesson = Math.max(0, position - 2);
    world.draw({ camera, hero, t, dt, venue, play, lesson, pan, orbit: orbit + (feature ? position * .85 : 0), entry: feature ? T.MathUtils.smoothstep(entry, 0, 1) : entry ** 3, aerial });
    if (!hero.bot.kart) pose(hero.bot, hero.settings, t);
    renderer.render(scene, camera);
    if (!canvas.dataset.ready) canvas.dataset.ready = "true";
  }
  function loop(now: number) {
    raf = 0;
    if (!visible || document.hidden || signal.aborted) return;
    draw(now);
    if (!raf && !motion.matches && !read().paused) raf = requestAnimationFrame(loop);
  }
  signal.addEventListener(
    "abort",
    () => {
      visibility.disconnect();
      observer.disconnect();
      layoutObserver.disconnect();
      cancelAnimationFrame(raf);
      world.dispose();
      hero.dispose();
      disposeScene(scene);
      renderer.dispose();
    },
    { once: true },
  );
  invalidate();
}
