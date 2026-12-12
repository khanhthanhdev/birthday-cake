import {
  AdditiveBlending,
  CatmullRomCurve3,
  ConeGeometry,
  CylinderGeometry,
  ExtrudeGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  Shape,
  Sprite,
  SpriteMaterial,
  TubeGeometry,
  Vector3,
} from "three";
import { createCues, easeInOutCubic, easeOutCubic, lerp, span } from "./anim";
import { createSparkles, groundShadow } from "./effects";
import type { Effects, GiftModel, GiftOptions } from "./model";
import { dotTexture, rocketPaper } from "./textures";

const BODY = 1;
const R = 0.16;
// The rocket's bottom, standing on its fins above the pad.
const BASE_Y = -0.55;
const PAD_TOP = BASE_Y - 0.08;
// The fuse burns down, then the rocket flies up PEAK and bursts.
const LAUNCH = 0.75;
const FLIGHT = 0.7;
const BURST = LAUNCH + FLIGHT;
const PEAK = 4.2;
const SKY = BASE_Y + PEAK + 0.5;
const FUSE_SEGMENTS = 32;
const FUSE_RADIAL = 6;

/**
 * A striped rocket on a launch pad. Opened, its fuse fizzes down, the rocket
 * shoots up on a trail of sparks and bursts into fireworks, two more after it.
 */
export function createFireworks({ colors, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();

  const paper = rocketPaper(colors.wrap, colors.ribbon);
  paper.repeat.set(2, 2);
  const gold = new MeshPhysicalMaterial({ color: "#e0b04a", metalness: 1, roughness: 0.3 });
  const finMaterial = new MeshPhysicalMaterial({ color: colors.ribbon, roughness: 0.4, clearcoat: 0.6 });

  const rocket = new Group();
  rocket.position.y = BASE_Y;
  rocket.add(
    new Mesh(
      new CylinderGeometry(R, R, BODY, 32).translate(0, BODY / 2, 0),
      new MeshPhysicalMaterial({ map: paper, roughness: 0.45, clearcoat: 0.6 })
    ),
    new Mesh(new ConeGeometry(R * 1.05, 0.38, 32).translate(0, BODY + 0.19, 0), gold),
    new Mesh(
      new CylinderGeometry(R * 0.7, R * 0.55, 0.08, 20).translate(0, -0.04, 0),
      new MeshStandardMaterial({ color: "#3a3440", metalness: 0.6, roughness: 0.4 })
    )
  );
  for (const y of [0.08, BODY * 0.78]) {
    rocket.add(new Mesh(new CylinderGeometry(R + 0.008, R + 0.008, 0.05, 32).translate(0, y, 0), gold));
  }
  // Three swept fins, which are also its legs.
  const finShape = new Shape();
  finShape.moveTo(R - 0.01, 0.42);
  finShape.lineTo(R + 0.2, 0.02);
  finShape.lineTo(R + 0.2, -0.08);
  finShape.lineTo(R - 0.01, 0.04);
  const fin = new ExtrudeGeometry(finShape, { depth: 0.02, bevelEnabled: false }).translate(0, 0, -0.01);
  for (let i = 0; i < 3; i++) {
    const mesh = new Mesh(fin, finMaterial);
    mesh.rotation.y = (i * Math.PI * 2) / 3 + Math.PI / 6;
    rocket.add(mesh);
  }

  const pad = new Mesh(
    new CylinderGeometry(0.55, 0.6, 0.08, 40),
    new MeshStandardMaterial({ color: "#8a5a3c", roughness: 0.75 })
  );
  pad.position.y = PAD_TOP - 0.04;

  // The fuse runs from under the rocket to the front of the pad. It burns
  // from its tip, so the drawn part shrinks back towards the rocket.
  const curve = new CatmullRomCurve3([
    new Vector3(0, BASE_Y, 0),
    new Vector3(0.12, PAD_TOP + 0.03, 0.1),
    new Vector3(0.3, PAD_TOP + 0.02, 0.3),
    new Vector3(0.42, PAD_TOP + 0.07, 0.42),
  ]);
  const fuseShape = new TubeGeometry(curve, FUSE_SEGMENTS, 0.012, FUSE_RADIAL);
  const fuse = new Mesh(fuseShape, new MeshStandardMaterial({ color: "#3b2b20", roughness: 0.9 }));

  // The shells' stars are seen from far off, so they are larger than the
  // scene's sparkles. They live in the model, which is turned, as the shells are.
  const stars = createSparkles(0.42);
  group.add(stars.points);

  // Where each shell bursts, in what colours, and a flash of light with it.
  const bursts = [
    { at: BURST, position: new Vector3(0, SKY, 0), colors: [colors.accent, "#ff5d8f"], count: 200, speed: 2.9 },
    { at: BURST + 0.35, position: new Vector3(-1.35, SKY - 0.9, -0.4), colors: ["#5e8bff", "#ffffff"], count: 130, speed: 2.2 },
    { at: BURST + 0.65, position: new Vector3(1.35, SKY - 0.6, -0.3), colors: ["#3bceac", "#ffd23f"], count: 130, speed: 2.3 },
  ].map((burst) => {
    const material = new SpriteMaterial({
      map: dotTexture(),
      color: burst.colors[0],
      transparent: true,
      opacity: 0,
      blending: AdditiveBlending,
      depthWrite: false,
    });
    const flash = new Sprite(material);
    flash.position.copy(burst.position);
    flash.scale.setScalar(3);
    flash.visible = false;
    group.add(flash);
    return { ...burst, flash, material };
  });

  group.add(rocket, pad, fuse, groundShadow(2, PAD_TOP - 0.09));

  const cue = createCues();
  const spot = new Vector3();
  const nozzle = new Vector3();
  let openTurn: number | null = null;
  let fizz = 0;
  let trail = 0;

  return {
    group,
    settled: BURST + 0.65 + 2.2,
    frame(opened) {
      // Follow the rocket up and pull back to take in all three bursts.
      const k = easeInOutCubic(span(opened, LAUNCH - 0.35, 0.8));
      return {
        x: 0,
        y: lerp(0.1, SKY - 0.6, k),
        z: 0,
        radius: lerp(0.95, 2.7, k),
        lift: lerp(0.15, 0.02, k),
      };
    },
    update(time, opened, dt) {
      if (opened < 0) {
        if (calm) {
          group.rotation.y = 0.4;
          return;
        }
        group.rotation.y = 0.4 + Math.sin(time * 0.5) * 0.3;
        rocket.rotation.z = Math.sin(time * 1.2) * 0.03;
        return;
      }

      openTurn ??= group.rotation.y;
      group.rotation.y = lerp(openTurn, 0.4, easeOutCubic(span(opened, 0, 0.5)));
      group.updateMatrixWorld();

      // The fuse burns down to the rocket, spitting sparks.
      const burnt = span(opened, 0, LAUNCH);
      fuseShape.setDrawRange(0, Math.floor(FUSE_SEGMENTS * (1 - burnt)) * FUSE_RADIAL * 6);
      if (burnt < 1) {
        fuse.localToWorld(spot.copy(curve.getPointAt(1 - burnt)));
        for (fizz += dt * 60; fizz >= 1; fizz--) {
          fx.sparkles.emit(spot, {
            count: 1,
            scatter: 0.02,
            speed: 0.8,
            rise: 0.6,
            lifetime: 0.4,
            color: "#ffcf6b",
            gravity: 3,
          });
        }
      }

      // It trembles, then goes.
      const flight = span(opened, LAUNCH, FLIGHT);
      const tremble = opened > LAUNCH - 0.25 && opened < LAUNCH ? Math.sin(opened * 90) * 0.015 : 0;
      rocket.position.set(tremble, BASE_Y + PEAK * (1 - (1 - flight) ** 2), 0);
      rocket.rotation.z = flight > 0 ? Math.sin(flight * 8) * 0.04 : 0;
      rocket.visible = opened < BURST;

      cue(opened, LAUNCH, () => {
        fx.sparkles.emit(spot.set(0, PAD_TOP, 0), {
          count: 40,
          scatter: 0.1,
          speed: 1.5,
          rise: 0.3,
          lifetime: 0.6,
          color: "#ffd27a",
          gravity: 2,
        });
      });
      if (opened > LAUNCH && opened < BURST) {
        rocket.getWorldPosition(nozzle);
        for (trail += dt * 140; trail >= 1; trail--) {
          fx.sparkles.emit(nozzle, {
            count: 1,
            scatter: 0.05,
            speed: 0.35,
            rise: -1.2,
            lifetime: 0.7,
            color: trail % 2 < 1 ? "#ffd27a" : "#ff9a4d",
            gravity: 1.5,
          });
        }
      }

      for (const burst of bursts) {
        cue(opened, burst.at, () => {
          for (const color of burst.colors) {
            stars.emit(burst.position, {
              count: burst.count / burst.colors.length,
              scatter: 0.05,
              speed: burst.speed,
              rise: 0,
              lifetime: 1.9,
              color,
              gravity: 0.6,
              drag: 2.2,
              shell: true,
            });
          }
          // A pale glitter in the middle of each shell.
          stars.emit(burst.position, {
            count: 30,
            scatter: 0.05,
            speed: burst.speed * 0.45,
            rise: 0,
            lifetime: 1.2,
            color: "#fff4d6",
            gravity: 0.6,
            drag: 2.2,
          });
        });
        const fade = opened >= burst.at ? 1 - span(opened, burst.at, 0.6) : 0;
        burst.material.opacity = 0.8 * fade;
        burst.flash.visible = fade > 0;
      }
      stars.update(dt);
    },
  };
}
