import {
  BoxGeometry,
  DoubleSide,
  Group,
  Mesh,
  MeshBasicMaterial,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Vector3,
} from "three";
import type { Texture } from "three";
import { clamp01, createCues, easeInOutCubic, easeOutBack, lerp, span } from "./anim";
import { groundShadow } from "./effects";
import type { Effects, GiftModel, GiftOptions } from "./model";
import {
  balloonsCutout,
  cakeCutout,
  cardCover,
  cardInside,
  cardNote,
  presentsCutout,
  shade,
} from "./textures";

// One page. The card's origin is the middle of its spine.
const W = 1.5;
const H = 2.1;
const THICK = 0.018;
// How far the cover swings: not quite flat, so the pop-ups face the reader.
const OPEN = -2.62;

/**
 * A folded card that stands a little ajar. Opened, the cover swings round on
 * the spine, paper cut-outs spring off the inside of it, and on a narrow
 * screen the camera closes in on the page with the note.
 */
export function createCard({ colors, name, sender, letter, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();
  const card = new Group();
  group.add(card, groundShadow(3.4, -H / 2 - 0.25));

  const cake = { sponge: colors.cover, icing: colors.ribbon, candle: colors.wrap };
  const edge = new MeshStandardMaterial({ color: "#f3ead6", roughness: 0.9 });
  const sheet = (map: Texture) => new MeshStandardMaterial({ map, roughness: 0.85 });
  // A page is a thin box that grows from the spine. Its +z and -z faces are
  // the two sides of the paper.
  const page = new BoxGeometry(W, H, THICK).translate(W / 2, 0, 0);

  const back = new Mesh(page, [
    edge,
    edge,
    edge,
    edge,
    // Unlit, so the note reads in the ink it was drawn in whatever the light.
    new MeshBasicMaterial({ map: cardNote(name, letter, sender), toneMapped: false }),
    new MeshStandardMaterial({ color: shade(colors.cover, -0.2), roughness: 0.8 }),
  ]);
  const hinge = new Group();
  hinge.position.z = THICK + 0.002;
  const cover = new Mesh(page, [
    edge,
    edge,
    edge,
    edge,
    new MeshPhysicalMaterial({
      map: cardCover(colors.cover, colors.ribbon, name, cake),
      roughness: 0.55,
      clearcoat: 0.35,
      clearcoatRoughness: 0.3,
    }),
    sheet(cardInside()),
  ]);
  hinge.add(cover);
  card.add(back, hinge);

  // Cut-outs stand off the inside of the cover, the nearest last, and ride
  // round with it. They face away from the cover's -z side.
  const popups = [
    { map: balloonsCutout(), width: 1.25, height: 1.25, y: 0.42, lift: 0.2 },
    { map: cakeCutout(cake), width: 1.3, height: 1.3, y: -0.36, lift: 0.42 },
    { map: presentsCutout(), width: 1, height: 1, y: -0.55, lift: 0.62 },
  ].map(({ map, width, height, y, lift }) => {
    const mesh = new Mesh(
      new PlaneGeometry(width, height),
      new MeshStandardMaterial({ map, alphaTest: 0.5, side: DoubleSide, roughness: 0.9 })
    );
    mesh.rotation.y = Math.PI;
    mesh.position.set(W * 0.5, y, 0);
    mesh.visible = false;
    hinge.add(mesh);
    return { mesh, lift };
  });

  // A warm light in front of the open card, as if from the cake's candles.
  const light = new PointLight("#ffd9a0", 0, 6);
  light.position.set(-0.5, 0, 1.6);
  card.add(light);

  const cue = createCues();
  // Confetti goes up from above the pop-ups, so it neither hides them nor the note.
  const spine = new Vector3(-0.7, 0.7, 0.5);
  const popupSpot = new Vector3(-0.7, 0, 0.9);
  let sparks = 0;

  return {
    group,
    settled: 3.4,
    frame(opened, aspect) {
      if (opened < 0) return { x: 0, y: 0, z: 0, radius: 1.45, lift: 0.12 };
      // Open, the card is two pages wide. A narrow screen cannot show both
      // large enough to read, so it ends on the note.
      const spread = easeInOutCubic(span(opened, 0.1, 1));
      const read = aspect < 0.8 ? easeInOutCubic(span(opened, 1.9, 1.1)) : 0;
      // A wide screen has room to come closer to the two pages.
      const wide = lerp(1.8, 1.4, clamp01((aspect - 1) / 0.5));
      return {
        x: lerp(lerp(0, 0.1, spread), W / 2, read),
        y: 0,
        z: lerp(lerp(0, 0.3, spread), 0, read),
        radius: lerp(lerp(1.45, wide, spread), 0.9, read),
        lift: 0.12,
      };
    },
    update(time, opened, dt) {
      const ajar = calm ? -0.12 : -0.1 - (Math.sin(time * 1.8) * 0.5 + 0.5) * 0.1;
      if (opened < 0) {
        // Closed, the card is centred on its middle, not its spine, and sways.
        card.position.set(-W / 2, calm ? 0 : Math.sin(time * 1.5) * 0.04, 0);
        card.rotation.set(-0.05, 0.45 + (calm ? 0 : Math.sin(time * 0.9) * 0.12), 0);
        hinge.rotation.y = ajar;
        return;
      }

      const settle = easeInOutCubic(span(opened, 0, 0.9));
      card.position.set(lerp(-W / 2, 0, settle), 0, 0);
      card.rotation.set(lerp(-0.05, -0.1, settle), lerp(0.45, 0, settle), 0);
      // The cover swings open, then rocks once as it comes to rest.
      const swing = easeInOutCubic(span(opened, 0.15, 1.15));
      const rock = Math.sin(span(opened, 1.3, 0.7) * Math.PI) * 0.07;
      hinge.rotation.y = lerp(ajar, OPEN, swing) + rock;

      popups.forEach(({ mesh, lift }, i) => {
        const spring = easeOutBack(span(opened, 1 + i * 0.13, 0.55));
        mesh.visible = spring > 0;
        mesh.scale.setScalar(Math.max(spring, 0.001));
        mesh.position.z = -lift * spring;
      });
      light.intensity = 1.5 * span(opened, 0.9, 0.6);

      cue(opened, 1.05, () => fx.confetti.burst(spine, { count: 70, speed: 5, spread: 0.45 }));
      if (opened > 1 && opened < 2.5) {
        for (sparks += dt * 30; sparks >= 1; sparks--) {
          fx.sparkles.emit(popupSpot, {
            count: 1,
            scatter: 0.8,
            speed: 0.5,
            rise: 0.8,
            lifetime: 1.3,
            color: colors.accent,
          });
        }
      }
    },
  };
}
