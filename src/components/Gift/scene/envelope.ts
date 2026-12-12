import {
  BoxGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  Vector3,
} from "three";
import { createCues, easeInCubic, easeInOutCubic, easeOutCubic, lerp, span } from "./anim";
import { groundShadow } from "./effects";
import type { Effects, GiftModel, GiftOptions } from "./model";
import { letterTexture, sealTexture, shade } from "./textures";

const W = 2.3;
const H = 1.5;
// How far down the front the flap's point reaches.
const FLAP = H * 0.58;
// Layers from back to front: back panel, letter, pocket, closed flap.
const LETTER_Z = 0.015;
const POCKET_Z = 0.03;
const FLAP_Z = 0.045;
const FLAP_SHADOW = 0.2;

const shapeOf = (points: [number, number][]) => {
  const shape = new Shape();
  points.forEach(([x, y], i) => (i ? shape.lineTo(x, y) : shape.moveTo(x, y)));
  return new ShapeGeometry(shape);
};

/**
 * A sealed envelope. Opened, the wax seal pops off, the flap lifts and the
 * letter slides out towards the reader, with a puff of sparkles and confetti.
 */
export function createEnvelope({ colors, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();
  const envelope = new Group();
  group.add(envelope, groundShadow(3.2, -H / 2 - 0.5));

  // Each layer of paper is a shade apart, so the folds read without outlines.
  const sheet = (amount: number) =>
    new MeshStandardMaterial({
      color: shade(colors.paper, amount),
      roughness: 0.8,
      side: DoubleSide,
    });
  const liner = new MeshStandardMaterial({ color: colors.cover, roughness: 0.7, side: DoubleSide });

  const back = new Mesh(new PlaneGeometry(W, H), sheet(-0.2));
  // The pocket is the front with a V cut from its top edge: two side flaps
  // with the bottom flap folded up over them.
  const notch = H / 2 - FLAP * 0.92;
  const pocket = new Mesh(
    shapeOf([
      [-W / 2, -H / 2],
      [W / 2, -H / 2],
      [W / 2, H / 2],
      [0, notch],
      [-W / 2, H / 2],
    ]),
    sheet(0)
  );
  pocket.position.z = POCKET_Z;
  const bottomFlap = new Mesh(
    shapeOf([
      [-W / 2, -H / 2],
      [W / 2, -H / 2],
      [0, notch],
    ]),
    sheet(-0.05)
  );
  bottomFlap.position.z = POCKET_Z + 0.003;

  // Transparent so it can fade into the note that takes its place.
  const letterPaper = new MeshStandardMaterial({
    map: letterTexture(),
    roughness: 0.9,
    transparent: true,
  });
  const letter = new Mesh(new BoxGeometry(W * 0.9, H * 0.9, 0.008), letterPaper);

  // The flap hinges on the back panel's top edge. Closed, it lies over the
  // pocket; turned over, the same offset puts it behind the letter.
  const hinge = new Group();
  hinge.position.y = H / 2;
  const triangle = shapeOf([
    [-W / 2, 0],
    [W / 2, 0],
    [0, -FLAP],
  ]);
  const flap = new Mesh(triangle, sheet(-0.11));
  flap.position.z = FLAP_Z;
  const lining = new Mesh(triangle, liner);
  lining.position.z = FLAP_Z - 0.003;
  // The closed flap's shadow on the pocket: the same triangle, a little lower.
  const flapShadow = new MeshBasicMaterial({
    color: "#000000",
    transparent: true,
    opacity: FLAP_SHADOW,
    depthWrite: false,
  });
  const shadow = new Mesh(triangle, flapShadow);
  shadow.position.set(0, -0.04, FLAP_Z - 0.008);
  hinge.add(flap, lining, shadow);

  const wax = new MeshPhysicalMaterial({ color: colors.wrap, roughness: 0.35, clearcoat: 0.8 });
  const seal = new Mesh(new CylinderGeometry(0.18, 0.2, 0.05, 32), [
    wax,
    new MeshPhysicalMaterial({ map: sealTexture(colors.wrap), roughness: 0.35, clearcoat: 0.8 }),
    wax,
  ]);
  // The cylinder's top cap, with the heart, faces the reader.
  seal.rotation.x = Math.PI / 2;
  const sealRest = new Vector3(0, H / 2 - FLAP + 0.06, FLAP_Z + 0.03);

  envelope.add(back, letter, pocket, bottomFlap, hinge, seal);

  const cue = createCues();
  const mouth = new Vector3(0, H / 2, 0.2);

  return {
    group,
    settled: 3,
    frame(opened) {
      // The letter rises above the envelope and then comes forward.
      const k = easeInOutCubic(span(opened, 0.5, 0.9));
      return { x: 0, y: lerp(0, 0.45, k), z: 0, radius: lerp(1.5, 1.95, k), lift: 0.16 };
    },
    update(time, opened) {
      if (opened < 0) {
        envelope.rotation.set(-0.12, calm ? 0.25 : Math.sin(time * 0.8) * 0.28, 0);
        envelope.position.y = calm ? 0 : Math.sin(time * 1.6) * 0.05;
        seal.position.copy(sealRest);
        letter.position.set(0, 0, LETTER_Z);
        return;
      }

      const face = easeOutCubic(span(opened, 0, 0.6));
      envelope.rotation.set(-0.12, lerp(envelope.rotation.y, 0, face), 0);
      envelope.position.y = 0;

      // The seal is flicked off towards the reader.
      const flight = Math.max(0, opened - 0.05);
      seal.position.set(
        sealRest.x - 1.6 * flight,
        sealRest.y + 3 * flight - 5 * flight ** 2,
        sealRest.z + 2.4 * flight
      );
      seal.rotation.set(Math.PI / 2 + 9 * flight, 0, 5 * flight);
      seal.visible = seal.position.y > -6;

      // Past flat, so the open flap leans back behind the letter.
      hinge.rotation.x = -3.3 * easeInOutCubic(span(opened, 0.25, 0.6));
      flapShadow.opacity = FLAP_SHADOW * (1 - span(opened, 0.25, 0.15));

      // Up out of the pocket, then forward and larger, to where the note appears.
      const slide = easeInOutCubic(span(opened, 0.75, 0.7));
      const approach = easeInCubic(span(opened, 1.45, 0.7));
      letter.position.set(0, H * 0.78 * slide - 0.3 * approach, LETTER_Z + 1.6 * approach);
      letter.rotation.x = 0.12 * approach;
      letter.scale.setScalar(1 + 0.25 * approach);
      letterPaper.opacity = 1 - span(opened, 2.05, 0.3);
      letter.visible = letterPaper.opacity > 0;

      cue(opened, 0.8, () => {
        fx.confetti.burst(mouth, { count: 110, speed: 5.5, spread: 0.4 });
        fx.sparkles.emit(mouth, {
          count: 50,
          scatter: 0.6,
          speed: 1.2,
          rise: 1.4,
          lifetime: 1.4,
          color: colors.accent,
        });
      });
    },
  };
}
