import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PointLight,
  SphereGeometry,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  Vector3,
} from "three";
import { createCues, easeInOutCubic, easeOutBack, easeOutCubic, lerp, span } from "./anim";
import { groundShadow, PARTY_COLORS } from "./effects";
import type { Effects, GiftModel, GiftOptions } from "./model";
import { beamTexture, dotTexture, shade, wrappingPaper } from "./textures";

const SIZE = 1.5;
const WALL = 0.03;
const BAND = 0.27;
const LID = SIZE + 0.14;
const SKIRT = 0.36;
// Where the lid rests: its skirt hangs over the top of the walls.
const LID_REST = SIZE / 2 + 0.01;
// The box faces a little to the side, to show three of its faces.
const TURN = -0.6;

/**
 * A wrapped box with a bow. It rattles while it waits. Opened, the lid is
 * thrown off, the walls fall open, and light, sparkles, confetti and balloons
 * come out.
 */
export function createBox({ colors, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();
  const paper = new MeshPhysicalMaterial({
    map: wrappingPaper(colors.wrap),
    roughness: 0.5,
    clearcoat: 0.5,
    clearcoatRoughness: 0.4,
  });
  // The lid is a shade lighter, so it reads as a separate piece.
  const lidPaper = new MeshPhysicalMaterial({
    map: wrappingPaper(shade(colors.wrap, 0.1)),
    roughness: 0.5,
    clearcoat: 0.5,
    clearcoatRoughness: 0.4,
  });
  const lining = new MeshStandardMaterial({ color: shade(colors.wrap, -0.3), roughness: 0.9 });
  const ribbon = new MeshPhysicalMaterial({
    color: colors.ribbon,
    roughness: 0.32,
    metalness: 0.1,
    clearcoat: 0.6,
  });

  // Each wall hangs on a hinge along the floor's edge, so it can fall outwards.
  const body = new Group();
  const wall = new BoxGeometry(SIZE, SIZE, WALL).translate(0, SIZE / 2, 0);
  const wallBand = new BoxGeometry(BAND, SIZE, 0.012).translate(0, SIZE / 2, WALL / 2 + 0.004);
  const hinges = [0, 1, 2, 3].map((i) => {
    const side = new Group();
    side.rotation.y = (i * Math.PI) / 2;
    const hinge = new Group();
    hinge.position.set(0, -SIZE / 2, SIZE / 2);
    hinge.add(
      new Mesh(wall, [paper, paper, paper, paper, paper, lining]),
      new Mesh(wallBand, ribbon)
    );
    side.add(hinge);
    body.add(side);
    return hinge;
  });
  const floor = new Mesh(new BoxGeometry(SIZE, WALL, SIZE), lining);
  floor.position.y = -SIZE / 2 + WALL / 2;
  body.add(floor);

  // The lid's origin is the underside of its top.
  const lid = new Group();
  lid.position.y = LID_REST;
  // Like the walls, the lid is plain card on the inside: its top's underside
  // and the inner face of each skirt.
  const top = new Mesh(new BoxGeometry(LID, 0.05, LID), [
    lidPaper,
    lidPaper,
    lidPaper,
    lining,
    lidPaper,
    lidPaper,
  ]);
  top.position.y = 0.025;
  const bandAlong = new Mesh(new BoxGeometry(BAND, 0.012, LID + 0.01), ribbon);
  const bandAcross = new Mesh(new BoxGeometry(LID + 0.01, 0.012, BAND), ribbon);
  bandAlong.position.y = bandAcross.position.y = 0.054;
  lid.add(top, bandAlong, bandAcross);
  const skirt = new BoxGeometry(LID, SKIRT, WALL).translate(0, -SKIRT / 2, LID / 2 - WALL / 2);
  // The skirt is a strip of the paper, not all of it squeezed in.
  const skirtUv = skirt.attributes.uv;
  for (let i = 0; i < skirtUv.count; i++) skirtUv.setY(i, (skirtUv.getY(i) * SKIRT) / LID);
  const skirtBand = new BoxGeometry(BAND, SKIRT, 0.012).translate(0, -SKIRT / 2, LID / 2 + 0.004);
  for (let i = 0; i < 4; i++) {
    const side = new Group();
    side.rotation.y = (i * Math.PI) / 2;
    side.add(
      new Mesh(skirt, [lidPaper, lidPaper, lidPaper, lidPaper, lidPaper, lining]),
      new Mesh(skirtBand, ribbon)
    );
    lid.add(side);
  }

  // The bow: four loops of ribbon around a knot. A loop is a ring stretched
  // along its axis into a band.
  const bow = new Group();
  bow.position.y = 0.06;
  const loop = new TorusGeometry(0.2, 0.02, 10, 40);
  for (const [turn, size] of [[0, 1], [Math.PI, 1], [Math.PI / 2, 0.8], [-Math.PI / 2, 0.8]]) {
    const arm = new Group();
    arm.rotation.y = turn;
    const ring = new Mesh(loop, ribbon);
    ring.scale.set(1.3 * size, 0.8 * size, 7 * size);
    ring.position.set(0.24 * size, 0.15 * size, 0);
    ring.rotation.z = 0.35;
    arm.add(ring);
    bow.add(arm);
  }
  const knot = new Mesh(new SphereGeometry(0.08, 16, 12), ribbon);
  knot.scale.set(1.1, 0.8, 1.1);
  knot.position.y = 0.05;
  bow.add(knot);
  lid.add(bow);

  // What comes out: a light inside, a beam and a glow that add to the scene,
  // and three balloons.
  const light = new PointLight("#ffd9a0", 0, 8);
  const beamMaterial = new MeshBasicMaterial({
    map: beamTexture(),
    color: colors.accent,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    side: DoubleSide,
  });
  // Three cones, one inside the next, so the beam is brightest in the middle
  // and has no hard edge.
  const cone = new CylinderGeometry(1.15, 0.45, 4.5, 32, 1, true).translate(0, 2.25, 0);
  const beam = new Group();
  for (const width of [0.5, 0.75, 1]) {
    const shaft = new Mesh(cone, beamMaterial);
    shaft.scale.set(width, 1, width);
    beam.add(shaft);
  }
  beam.position.y = -SIZE / 2 + 0.05;
  beam.visible = false;
  const glowMaterial = new SpriteMaterial({
    map: dotTexture(),
    color: colors.accent,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const glow = new Sprite(glowMaterial);
  glow.scale.setScalar(3.6);

  const balloonShape = new SphereGeometry(0.3, 24, 16).scale(1, 1.2, 1);
  const stringShape = new CylinderGeometry(0.005, 0.005, 0.8).translate(0, -0.76, 0);
  const stringMaterial = new MeshBasicMaterial({ color: "#f4f0e8" });
  const balloons = [-0.38, 0.1, 0.42].map((x, i) => {
    const balloon = new Group();
    balloon.add(
      new Mesh(
        balloonShape,
        new MeshPhysicalMaterial({ color: PARTY_COLORS[i * 2 + 1], roughness: 0.2, clearcoat: 1 })
      ),
      new Mesh(stringShape, stringMaterial)
    );
    balloon.visible = false;
    return { balloon, x, z: (i - 1) * 0.3 };
  });

  group.add(body, lid, light, beam, glow, ...balloons.map((b) => b.balloon));
  group.add(groundShadow(SIZE * 2.6, -SIZE / 2 - 0.02));

  const cue = createCues();
  const mouth = new Vector3(0, 0.3, 0);
  let openTurn: number | null = null;
  let sparks = 0;

  return {
    group,
    settled: 5.5,
    frame(opened) {
      // Pull back as the box opens, to take in the beam and the balloons.
      const k = easeInOutCubic(span(opened, 0.2, 0.9));
      // From above, to see the bow and, once open, into the box.
      return { x: 0, y: lerp(0.15, 0.8, k), z: 0, radius: lerp(1.75, 2.45, k), lift: 0.4 };
    },
    update(time, opened, dt) {
      if (opened < 0) {
        if (calm) {
          group.rotation.y = TURN;
          return;
        }
        // Turn a little either way, bob, and every few seconds rattle as if
        // something inside wants out.
        group.rotation.y = TURN + Math.sin(time * 0.6) * 0.35;
        group.position.y = Math.sin(time * 1.7) * 0.05;
        const beat = (time % 3.4) / 0.7;
        const rattle = beat < 1 ? Math.sin(beat * Math.PI * 6) * (1 - beat) : 0;
        group.rotation.z = rattle * 0.045;
        lid.position.y = LID_REST + Math.abs(rattle) * 0.07;
        lid.rotation.z = rattle * 0.06;
        return;
      }

      openTurn ??= group.rotation.y;
      group.rotation.set(0, lerp(openTurn, TURN, easeOutCubic(span(opened, 0, 0.6))), 0);
      group.position.y = 0;
      // Squash before springing open.
      const squash = Math.sin(span(opened, 0, 0.34) * Math.PI);
      body.scale.set(1 + 0.06 * squash, 1 - 0.1 * squash, 1 + 0.06 * squash);

      // The lid is thrown up and back, and falls away behind the box.
      const flight = Math.max(0, opened - 0.22);
      lid.position.set(0.9 * flight, LID_REST + 7.5 * flight - 5.2 * flight ** 2, -1.7 * flight);
      lid.rotation.set(-3 * flight, 0, 1.4 * flight);
      lid.visible = lid.position.y > -7;

      const fall = 0.32 * easeOutBack(span(opened, 0.32, 0.75));
      for (const hinge of hinges) hinge.rotation.x = fall;

      const shine = easeOutCubic(span(opened, 0.26, 0.35)) * (1 - span(opened, 2.6, 1.6));
      light.intensity = 2.5 * shine;
      glowMaterial.opacity = 0.3 * shine;
      beamMaterial.opacity = 0.22 * shine;
      beam.visible = shine > 0;
      const rise = easeOutBack(span(opened, 0.28, 0.6));
      beam.scale.set(rise, lerp(0.3, 1, rise), rise);

      cue(opened, 0.3, () => fx.confetti.burst(mouth, { count: 170, speed: 8, spread: 0.3 }));
      if (opened > 0.3 && opened < 2.8) {
        for (sparks += dt * 45; sparks >= 1; sparks--) {
          fx.sparkles.emit(mouth, {
            count: 1,
            scatter: 0.5,
            speed: 0.9,
            rise: 2.6,
            lifetime: 1.5,
            color: colors.accent,
          });
        }
      }

      balloons.forEach(({ balloon, x, z }, i) => {
        const float = opened - 0.5 - i * 0.18;
        balloon.visible = float > 0 && float < 5;
        if (!balloon.visible) return;
        balloon.scale.setScalar(easeOutBack(span(float, 0, 0.5)));
        balloon.position.set(x + Math.sin(float * 2 + i) * 0.12, -0.1 + float * 1.35, z);
        balloon.rotation.z = Math.sin(float * 2.4 + i) * 0.12;
      });
    },
  };
}
