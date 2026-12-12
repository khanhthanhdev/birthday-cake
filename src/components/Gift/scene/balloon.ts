import {
  AdditiveBlending,
  CatmullRomCurve3,
  ConeGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  RingGeometry,
  SphereGeometry,
  TubeGeometry,
  Vector3,
} from "three";
import { createCues, easeInCubic, easeOutCubic, span } from "./anim";
import type { Effects, GiftModel, GiftOptions } from "./model";
import { shade, tagTexture } from "./textures";

// The balloon floats above the model's origin, with its string hanging below.
const HEIGHT = 0.75;
// Seconds of swelling before it bursts.
const POP = 0.34;

// A sphere pulled into a balloon: taller, and narrowing towards the knot.
function balloonShape() {
  const geometry = new SphereGeometry(1, 48, 32);
  const position = geometry.attributes.position;
  for (let i = 0; i < position.count; i++) {
    const y = position.getY(i);
    const taper = y < 0 ? 1 - 0.3 * y * y : 1;
    position.setXYZ(i, position.getX(i) * taper, y * 1.18, position.getZ(i) * taper);
  }
  geometry.computeVertexNormals();
  return geometry;
}

/**
 * A glossy balloon with a name tag on its string. Opened, it swells and
 * bursts into shreds, confetti and a ring of light, and the string drops.
 */
export function createBalloon({ colors, name, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();
  const float = new Group();
  float.position.y = HEIGHT;
  group.add(float);

  const rubber = new MeshPhysicalMaterial({
    color: colors.wrap,
    roughness: 0.18,
    clearcoat: 1,
    clearcoatRoughness: 0.1,
  });
  const balloon = new Mesh(balloonShape(), rubber);
  const knot = new Mesh(new ConeGeometry(0.1, 0.16, 16), rubber);
  knot.position.y = -1.22;
  balloon.add(knot);

  // The string and its tag hang from the knot, and fall together.
  const tail = new Group();
  tail.position.y = -1.28;
  const curve = new CatmullRomCurve3([
    new Vector3(0, 0, 0),
    new Vector3(0.06, -0.4, 0.02),
    new Vector3(-0.05, -0.8, -0.02),
    new Vector3(0.03, -1.2, 0),
  ]);
  const string = new Mesh(
    new TubeGeometry(curve, 24, 0.008, 6),
    new MeshBasicMaterial({ color: "#f4f0e8" })
  );
  const tag = new Mesh(
    new PlaneGeometry(0.78, 0.39),
    new MeshStandardMaterial({ map: tagTexture(name || "Pop me!"), roughness: 0.9, side: DoubleSide })
  );
  tag.position.set(0.03, -1.36, 0);
  tag.rotation.z = -0.1;
  tail.add(string, tag);

  // A ring of light that spreads from the burst.
  const ringMaterial = new MeshBasicMaterial({
    color: "#ffffff",
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  const ring = new Mesh(new RingGeometry(0.92, 1, 64), ringMaterial);
  ring.visible = false;

  float.add(balloon, tail, ring);

  const cue = createCues();
  const centre = new Vector3(0, HEIGHT, 0);
  // Shreds of the balloon itself fly furthest.
  const shreds = [colors.wrap, shade(colors.wrap, 0.25), shade(colors.wrap, -0.2)];

  return {
    group,
    settled: 2.6,
    frame: () => ({ x: 0, y: 0, z: 0, radius: 2.15, lift: 0.08 }),
    update(time, opened) {
      if (opened < 0) {
        if (calm) return;
        float.position.y = HEIGHT + Math.sin(time * 1.4) * 0.08;
        float.rotation.z = Math.sin(time * 0.9) * 0.07;
        balloon.rotation.y = time * 0.3;
        tail.rotation.z = Math.sin(time * 1.3 + 1) * 0.08;
        return;
      }

      // Swell, trembling, then burst.
      const swell = 1 + 0.24 * easeInCubic(span(opened, 0, POP)) + Math.sin(opened * 70) * 0.012;
      balloon.scale.setScalar(swell);
      balloon.visible = opened < POP;

      cue(opened, POP, () => {
        fx.confetti.burst(centre, { count: 60, speed: 9, spread: 1, colors: shreds });
        fx.confetti.burst(centre, { count: 180, speed: 6, spread: 0.85 });
        fx.sparkles.emit(centre, {
          count: 90,
          scatter: 0.4,
          speed: 3.2,
          rise: 0.4,
          lifetime: 1.2,
          color: colors.accent,
        });
      });

      const wave = span(opened, POP, 0.5);
      ring.visible = opened >= POP && wave < 1;
      ring.scale.setScalar(1 + 2.6 * easeOutCubic(wave));
      ringMaterial.opacity = 0.8 * (1 - wave);

      // Let go, the string and tag drop out of sight.
      const drop = Math.max(0, opened - POP);
      tail.position.y = -1.28 - 4.5 * drop ** 2;
      tail.rotation.z = 0.5 * drop;
      tail.visible = tail.position.y > -8;
    },
  };
}
