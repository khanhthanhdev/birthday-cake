import {
  AdditiveBlending,
  BoxGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  PlaneGeometry,
  PointLight,
  Sprite,
  SpriteMaterial,
  Vector3,
} from "three";
import type { Material } from "three";
import { createCues, easeInOutCubic, easeOutBack, easeOutCubic, lerp, span } from "./anim";
import { groundShadow, PARTY_COLORS } from "./effects";
import type { Effects, GiftModel, GiftOptions } from "./model";
import { dotTexture, musicNote, shade, tagTexture } from "./textures";

const W = 1.6;
const D = 1.1;
const H = 0.75;
const WALL = 0.06;
const LID = 0.12;
// How far the lid swings back: past upright, so it leans on its hinge.
const OPEN = -1.95;
// Where the cake's turntable rests inside, and how far it rises.
const REST = -H / 2 + WALL;
const RISE = 0.62;
const SPINDLE = 0.7;
const TURN = -0.45;
// Notes float out one after another, each for NOTE_LIFE seconds.
const NOTES = 12;
const NOTE_START = 0.7;
const NOTE_GAP = 0.28;
const NOTE_LIFE = 2.2;

/**
 * A lacquered music box with a crank. It sways while it waits, and now and
 * then its lid lifts a crack. Opened, the lid swings back on a mirror, a
 * little cake rises on a turntable and spins, and notes float out.
 */
export function createMusicBox({ colors, name, calm }: GiftOptions, fx: Effects): GiftModel {
  const group = new Group();
  const box = new Group();
  group.add(box, groundShadow(W * 1.9, -H / 2 - 0.07));

  const lacquer = new MeshPhysicalMaterial({
    color: colors.wrap,
    roughness: 0.3,
    clearcoat: 1,
    clearcoatRoughness: 0.15,
  });
  const velvet = new MeshStandardMaterial({ color: shade(colors.wrap, -0.45), roughness: 1 });
  const gold = new MeshPhysicalMaterial({ color: "#e0b04a", metalness: 1, roughness: 0.28 });
  // Lacquer outside, velvet on the face that looks into the box.
  const lined = (inner: number): Material[] =>
    Array.from({ length: 6 }, (_, i) => (i === inner ? velvet : lacquer));

  const front = new Mesh(new BoxGeometry(W, H, WALL), lined(5));
  front.position.z = D / 2 - WALL / 2;
  const back = new Mesh(new BoxGeometry(W, H, WALL), lined(4));
  back.position.z = -front.position.z;
  const side = new BoxGeometry(WALL, H, D - 2 * WALL);
  const left = new Mesh(side, lined(0));
  left.position.x = -(W / 2 - WALL / 2);
  const right = new Mesh(side, lined(1));
  right.position.x = -left.position.x;
  const floor = new Mesh(new BoxGeometry(W - 2 * WALL, WALL, D - 2 * WALL), lined(2));
  floor.position.y = -H / 2 + WALL / 2;
  const plinth = new Mesh(new BoxGeometry(W + 0.1, 0.06, D + 0.1), gold);
  plinth.position.y = -H / 2 - 0.03;
  box.add(front, back, left, right, floor, plinth);
  // Gold rims along the top of the walls.
  const rimLong = new BoxGeometry(W + 0.02, 0.03, WALL + 0.02);
  const rimShort = new BoxGeometry(WALL + 0.02, 0.03, D);
  for (const [geometry, x, z] of [
    [rimLong, 0, front.position.z],
    [rimLong, 0, back.position.z],
    [rimShort, left.position.x, 0],
    [rimShort, right.position.x, 0],
  ] as const) {
    const rim = new Mesh(geometry, gold);
    rim.position.set(x, H / 2, z);
    box.add(rim);
  }

  // The lid hinges along the back edge. Inside it is a mirror.
  const hinge = new Group();
  hinge.position.set(0, H / 2 + 0.015, -D / 2);
  const lidDepth = D + 0.04;
  const lid = new Mesh(
    new BoxGeometry(W + 0.04, LID, lidDepth).translate(0, LID / 2, lidDepth / 2 - 0.02),
    [lacquer, lacquer, lacquer, velvet, lacquer, lacquer]
  );
  const lidBand = new Mesh(
    new BoxGeometry(W + 0.06, 0.025, lidDepth + 0.02).translate(0, LID / 2, lidDepth / 2 - 0.02),
    gold
  );
  const mirror = new Mesh(
    new PlaneGeometry(W - 0.3, D - 0.3),
    new MeshPhysicalMaterial({ color: "#dfe6f0", metalness: 1, roughness: 0.06 })
  );
  // Faces down into the box while the lid is shut.
  mirror.rotation.x = Math.PI / 2;
  mirror.position.set(0, -0.002, D / 2);
  const plaque = new Mesh(
    new PlaneGeometry(0.8, 0.4),
    new MeshStandardMaterial({ map: tagTexture(name || "For you"), roughness: 0.6 })
  );
  plaque.rotation.x = -Math.PI / 2;
  plaque.position.set(0, LID + 0.003, D / 2);
  hinge.add(lid, lidBand, mirror, plaque);
  box.add(hinge);

  // The crank on the right, which turns the tune.
  const crank = new Group();
  crank.position.x = W / 2;
  crank.add(
    new Mesh(new CylinderGeometry(0.025, 0.025, 0.14, 12).rotateZ(Math.PI / 2).translate(0.07, 0, 0), gold),
    new Mesh(new BoxGeometry(0.03, 0.24, 0.05).translate(0.15, 0.1, 0), gold),
    new Mesh(new CylinderGeometry(0.035, 0.035, 0.1, 12).rotateZ(Math.PI / 2).translate(0.2, 0.2, 0), lacquer)
  );
  box.add(crank);

  // A little cake on a turntable, raised on a spindle from the floor.
  const dancer = new Group();
  dancer.position.y = REST;
  const sponge = new MeshStandardMaterial({ color: colors.cover, roughness: 0.8 });
  const icing = new MeshStandardMaterial({ color: colors.ribbon, roughness: 0.6 });
  const spindle = new Mesh(new CylinderGeometry(0.03, 0.03, SPINDLE, 12).translate(0, -SPINDLE / 2, 0), gold);
  spindle.scale.y = 0.001;
  const flame = new Sprite(
    new SpriteMaterial({
      map: dotTexture(),
      color: "#ffb347",
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })
  );
  flame.position.y = 0.5;
  dancer.add(
    spindle,
    new Mesh(new CylinderGeometry(0.3, 0.32, 0.05, 40).translate(0, 0.025, 0), gold),
    new Mesh(new CylinderGeometry(0.24, 0.24, 0.17, 40).translate(0, 0.135, 0), [sponge, icing, icing]),
    new Mesh(new CylinderGeometry(0.16, 0.16, 0.13, 40).translate(0, 0.285, 0), [sponge, icing, icing]),
    new Mesh(
      new CylinderGeometry(0.016, 0.016, 0.13, 12).translate(0, 0.415, 0),
      new MeshStandardMaterial({ color: shade(colors.wrap, 0.3), roughness: 0.5 })
    ),
    flame
  );
  box.add(dancer);

  // A warm light and a glow that come up out of the open box.
  const light = new PointLight("#ffd9a0", 0, 4);
  light.position.y = 0.2;
  const glowMaterial = new SpriteMaterial({
    map: dotTexture(),
    color: colors.accent,
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
  });
  const glow = new Sprite(glowMaterial);
  glow.scale.setScalar(2.2);
  glow.position.y = H / 2;
  box.add(light, glow);

  const noteShapes = [musicNote(false), musicNote(true)];
  const notes = Array.from({ length: NOTES }, (_, i) => {
    const material = new SpriteMaterial({
      map: noteShapes[i % 2],
      color: i % 3 === 0 ? colors.accent : PARTY_COLORS[i % PARTY_COLORS.length],
      transparent: true,
      opacity: 0,
      depthWrite: false,
    });
    const sprite = new Sprite(material);
    sprite.visible = false;
    group.add(sprite);
    return { sprite, material, side: i % 2 ? 1 : -1, phase: Math.random() * 6 };
  });

  const cue = createCues();
  const mouth = new Vector3(0, H / 2 + 0.1, 0);
  let openTurn: number | null = null;

  return {
    group,
    settled: NOTE_START + (NOTES - 1) * NOTE_GAP + NOTE_LIFE + 0.1,
    frame(opened) {
      // Rise and pull back to take in the cake and the notes above it.
      const k = easeInOutCubic(span(opened, 0.3, 1));
      return { x: 0, y: lerp(0, 0.7, k), z: 0, radius: lerp(1.25, 1.75, k), lift: 0.35 };
    },
    update(time, opened) {
      flame.scale.set(0.09, 0.15 * (1 + 0.15 * Math.sin(time * 23)), 1);
      if (opened < 0) {
        crank.rotation.x = calm ? 0 : time * 1.4;
        if (calm) {
          box.rotation.y = TURN;
          return;
        }
        box.rotation.y = TURN + Math.sin(time * 0.6) * 0.3;
        box.position.y = Math.sin(time * 1.5) * 0.04;
        // Every few seconds the lid lifts a crack, as if the tune wants out.
        const beat = (time % 4) / 1.2;
        hinge.rotation.x = beat < 1 ? -0.12 * Math.sin(beat * Math.PI) : 0;
        return;
      }

      openTurn ??= box.rotation.y;
      box.rotation.y = lerp(openTurn, TURN * 0.5, easeOutCubic(span(opened, 0, 0.7)));
      box.position.y = 0;
      hinge.rotation.x = OPEN * easeOutBack(span(opened, 0.1, 0.8), 1.2);
      // The crank turns faster as the tune plays.
      crank.rotation.x = time * 1.4 + opened * 4;

      const lift = RISE * easeInOutCubic(span(opened, 0.45, 0.8));
      dancer.position.y = REST + lift;
      spindle.scale.y = Math.max(lift, 0.001) / SPINDLE;
      dancer.rotation.y = opened * 1.2;

      const shine = easeOutCubic(span(opened, 0.2, 0.5));
      light.intensity = 3 * shine;
      glowMaterial.opacity = 0.35 * shine;

      cue(opened, 0.5, () => {
        fx.sparkles.emit(mouth, {
          count: 60,
          scatter: 0.5,
          speed: 0.6,
          rise: 1,
          lifetime: 1.6,
          color: colors.accent,
        });
        fx.confetti.burst(mouth, { count: 50, speed: 4, spread: 0.5 });
      });

      notes.forEach(({ sprite, material, side, phase }, i) => {
        const t = opened - NOTE_START - i * NOTE_GAP;
        sprite.visible = t > 0 && t < NOTE_LIFE;
        if (!sprite.visible) return;
        sprite.position.set(
          side * (0.15 + (0.5 * t) / NOTE_LIFE) + Math.sin(t * 3 + phase) * 0.12,
          H / 2 + 0.3 + t * 0.75,
          0.1 + Math.sin(t * 2 + phase) * 0.15
        );
        sprite.scale.setScalar(0.26 * easeOutBack(span(t, 0, 0.3)));
        material.rotation = Math.sin(t * 2 + phase) * 0.3;
        material.opacity = span(t, 0, 0.25) * (1 - span(t, NOTE_LIFE - 0.6, 0.6));
      });
    },
  };
}
