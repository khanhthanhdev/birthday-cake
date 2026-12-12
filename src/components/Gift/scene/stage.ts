// The 3D scene behind the gift overlay: one wrapped gift, lit, with a camera
// that keeps it in view. This module pulls in three.js, so the overlay loads
// it on demand.

import {
  DirectionalLight,
  HemisphereLight,
  NeutralToneMapping,
  PerspectiveCamera,
  PMREMGenerator,
  Scene,
  Vector3,
  WebGLRenderer,
} from "three";
import type { Material, Object3D, Texture } from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createBalloon } from "./balloon";
import { createBox } from "./box";
import { createCard } from "./card";
import { createConfetti, createSparkles } from "./effects";
import { createEnvelope } from "./envelope";
import { createFireworks } from "./fireworks";
import type { GiftOptions } from "./model";
import { createMusicBox } from "./musicbox";

export type { GiftOptions, Wrapping } from "./model";

const MODELS = {
  box: createBox,
  card: createCard,
  envelope: createEnvelope,
  balloon: createBalloon,
  musicbox: createMusicBox,
  fireworks: createFireworks,
};

// Screens denser than this gain little and cost a lot to fill.
const MAX_PIXEL_RATIO = 2;

function dispose(root: Object3D) {
  root.traverse((object) => {
    const { geometry, material } = object as Object3D & {
      geometry?: { dispose(): void };
      material?: Material | Material[];
    };
    geometry?.dispose();
    for (const each of [material ?? []].flat()) {
      for (const value of Object.values(each)) {
        if ((value as Texture | null)?.isTexture) (value as Texture).dispose();
      }
      each.dispose();
    }
  });
}

export interface GiftScene {
  /** Starts the opening animation. */
  open(): void;
  /** Stops drawing and frees the canvas and everything on the GPU. */
  dispose(): void;
}

/** Draws the gift in a canvas that fills `container`. Throws where WebGL is unavailable. */
export function createGiftScene(container: HTMLElement, options: GiftOptions): GiftScene {
  // Without `alpha` the canvas would hide the backdrop behind it.
  const renderer = new WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, MAX_PIXEL_RATIO));
  renderer.toneMapping = NeutralToneMapping;
  container.append(renderer.domElement);

  const scene = new Scene();
  // A lit room to reflect: it is what makes ribbon and balloons look glossy.
  const pmrem = new PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  const environment = pmrem.fromScene(room, 0.04);
  scene.environment = environment.texture;
  scene.environmentIntensity = 0.5;
  pmrem.dispose();
  dispose(room);

  const key = new DirectionalLight("#fff3e0", 2);
  key.position.set(2.5, 4, 5);
  const rim = new DirectionalLight(options.colors.accent, 1.5);
  rim.position.set(-4, 2, -3);
  scene.add(new HemisphereLight("#ffffff", "#3b3550", 0.55), key, rim);

  const fx = { confetti: createConfetti(), sparkles: createSparkles() };
  const model = MODELS[options.gift](options, fx);
  scene.add(model.group, fx.confetti.mesh, fx.sparkles.points);

  const camera = new PerspectiveCamera(30, 1, 0.1, 80);
  const target = new Vector3();
  const goal = new Vector3();
  const spot = new Vector3();
  const view = new Vector3();
  let placed = false;
  // Moves the camera towards where it shows the model's frame, and reports
  // whether it still has some way to go.
  const follow = (opened: number, dt: number) => {
    const frame = model.frame(opened, camera.aspect);
    // Fit the frame's sphere into the narrower of the view's two angles.
    const half = (camera.fov * Math.PI) / 360;
    const narrow = Math.min(half, Math.atan(Math.tan(half) * camera.aspect));
    // Before it is opened the gift sits above centre, clear of its caption.
    const drop = opened < 0 ? frame.radius * 0.14 : 0;
    goal.set(frame.x, frame.y - drop, frame.z);
    const ease = placed ? 1 - Math.exp(-5 * dt) : 1;
    placed = true;
    target.lerp(goal, ease);
    // The camera stands in front of the frame, raised by its lift.
    view.set(0, frame.lift, 1).normalize();
    spot.copy(goal).addScaledVector(view, frame.radius / Math.sin(narrow));
    const moving = camera.position.distanceToSquared(spot) > 1e-6;
    camera.position.lerp(spot, ease);
    camera.lookAt(target);
    return moving;
  };

  // The container's size changed, so the next frame must be drawn.
  let stale = true;
  const resize = new ResizeObserver(() => {
    const { clientWidth: width, clientHeight: height } = container;
    if (!width || !height) return;
    renderer.setSize(width, height);
    camera.aspect = width / height;
    camera.updateProjectionMatrix();
    placed = false;
    stale = true;
  });
  resize.observe(container);

  let time = 0;
  let openedAt = -1;
  let last = 0;
  let sparks = 0;
  let moving = true;
  let frame = requestAnimationFrame(function tick(now) {
    frame = requestAnimationFrame(tick);
    // A background tab gets no frames; do not make up for them in one jump.
    const dt = last ? Math.min((now - last) / 1000, 0.05) : 0;
    last = now;
    time += dt;
    const opened = openedAt < 0 ? -1 : time - openedAt;

    // Once the gift is open and everything has landed, the picture no longer
    // changes, so stop drawing it.
    const still = opened > model.settled && !moving && !fx.confetti.alive && !fx.sparkles.alive;
    if (still && !stale) return;
    stale = false;

    model.update(time, opened, dt);
    // Glints drift around a gift that is waiting to be opened.
    if (opened < 0 && !options.calm) {
      const { x, y, z, radius } = model.frame(opened, camera.aspect);
      for (sparks += dt * 7; sparks >= 1; sparks--) {
        fx.sparkles.emit(view.set(x, y, z), {
          count: 1,
          scatter: radius * 0.85,
          speed: 0.15,
          rise: 0.25,
          lifetime: 1.6,
          color: options.colors.accent,
        });
      }
    }
    fx.confetti.update(dt);
    fx.sparkles.update(dt);
    moving = follow(opened, dt);
    renderer.render(scene, camera);
  });

  return {
    open() {
      if (openedAt < 0) openedAt = time;
    },
    dispose() {
      cancelAnimationFrame(frame);
      resize.disconnect();
      dispose(scene);
      environment.dispose();
      renderer.dispose();
      // Browsers allow only a few live WebGL contexts, so give this one back now.
      renderer.forceContextLoss();
      renderer.domElement.remove();
    },
  };
}
