// Confetti and sparkles. Each is one draw call however many pieces fly, and
// both report how many are alive so the scene can stop drawing when none are.

import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  Color,
  DoubleSide,
  DynamicDrawUsage,
  Euler,
  InstancedMesh,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  Object3D,
  PlaneGeometry,
  Points,
  PointsMaterial,
  Vector3,
} from "three";
import { dotTexture, shadowTexture } from "./textures";

export const PARTY_COLORS = ["#ff5d8f", "#ffd23f", "#3bceac", "#5e8bff", "#ffffff", "#ff8c42"];

const MAX_CONFETTI = 280;
// Fireworks need the most: three shells and a rocket's trail at once.
const MAX_SPARKS = 700;
const GRAVITY = 5;
// Paper is slowed by the air until it flutters down at a steady speed.
const DRAG = 1.5;

const random = (from: number, to: number) => from + Math.random() * (to - from);
const randomDirection = (target: Vector3) =>
  target.set(random(-1, 1), random(-1, 1), random(-1, 1)).normalize();

interface Piece {
  position: Vector3;
  velocity: Vector3;
  rotation: Euler;
  spin: Vector3;
  color: Color;
  life: number;
}

export interface Burst {
  count: number;
  speed: number;
  /** 0 throws every piece straight up, 1 throws them in all directions. */
  spread: number;
  colors?: string[];
}

export function createConfetti() {
  const mesh = new InstancedMesh(
    new PlaneGeometry(0.1, 0.15),
    new MeshStandardMaterial({ side: DoubleSide, roughness: 0.7 }),
    MAX_CONFETTI
  );
  mesh.instanceMatrix.setUsage(DynamicDrawUsage);
  // Pieces move every frame, so the mesh's bounds would be stale.
  mesh.frustumCulled = false;
  mesh.count = 0;
  const pieces: Piece[] = [];
  const pose = new Object3D();
  const direction = new Vector3();

  return {
    mesh,
    get alive() {
      return pieces.length;
    },
    burst(origin: Vector3, { count, speed, spread, colors = PARTY_COLORS }: Burst) {
      for (let i = 0; i < count && pieces.length < MAX_CONFETTI; i++) {
        randomDirection(direction).multiplyScalar(spread);
        direction.y += 1 - spread;
        pieces.push({
          position: origin.clone().addScaledVector(direction, 0.1),
          velocity: direction.clone().normalize().multiplyScalar(speed * random(0.45, 1)),
          rotation: new Euler(random(0, 6), random(0, 6), random(0, 6)),
          spin: new Vector3(random(-9, 9), random(-9, 9), random(-9, 9)),
          color: new Color(colors[i % colors.length]),
          life: random(2.4, 3.8),
        });
      }
    },
    update(dt: number) {
      for (let i = pieces.length - 1; i >= 0; i--) {
        const piece = pieces[i];
        piece.life -= dt;
        if (piece.life <= 0) {
          pieces[i] = pieces[pieces.length - 1];
          pieces.pop();
          continue;
        }
        piece.velocity.y -= GRAVITY * dt;
        piece.velocity.multiplyScalar(Math.max(0, 1 - DRAG * dt));
        piece.position.addScaledVector(piece.velocity, dt);
        piece.rotation.x += piece.spin.x * dt;
        piece.rotation.y += piece.spin.y * dt;
        piece.rotation.z += piece.spin.z * dt;
      }
      pieces.forEach((piece, i) => {
        pose.position.copy(piece.position);
        pose.rotation.copy(piece.rotation);
        // Shrink away at the end instead of vanishing.
        pose.scale.setScalar(Math.min(1, piece.life / 0.4));
        pose.updateMatrix();
        mesh.setMatrixAt(i, pose.matrix);
        mesh.setColorAt(i, piece.color);
      });
      mesh.count = pieces.length;
      mesh.instanceMatrix.needsUpdate = true;
      if (mesh.instanceColor) mesh.instanceColor.needsUpdate = true;
    },
  };
}
export type Confetti = ReturnType<typeof createConfetti>;

interface Spark {
  position: Vector3;
  velocity: Vector3;
  color: Color;
  life: number;
  lifetime: number;
  gravity: number;
  drag: number;
}

export interface Emission {
  count: number;
  /** Sparks start within this distance of the origin. */
  scatter: number;
  /** Speed outwards, and extra speed upwards. */
  speed: number;
  rise: number;
  lifetime: number;
  color: string;
  /** Pull downwards; none by default, so sparks drift. */
  gravity?: number;
  /** How fast the air slows a spark, so a burst spreads and then hangs. */
  drag?: number;
  /** Every spark leaves at nearly full speed, so a burst is a hollow ball, as in fireworks. */
  shell?: boolean;
}

/** Sparks `size` across, in scene units. */
export function createSparkles(size = 0.2) {
  const positions = new BufferAttribute(new Float32Array(MAX_SPARKS * 3), 3);
  // Red, green, blue and alpha: a spark fades by its alpha.
  const colors = new BufferAttribute(new Float32Array(MAX_SPARKS * 4), 4);
  positions.setUsage(DynamicDrawUsage);
  colors.setUsage(DynamicDrawUsage);
  const geometry = new BufferGeometry();
  geometry.setAttribute("position", positions);
  geometry.setAttribute("color", colors);
  geometry.setDrawRange(0, 0);
  // Light adds up where sparks overlap.
  const points = new Points(
    geometry,
    new PointsMaterial({
      map: dotTexture(),
      size,
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
    })
  );
  points.frustumCulled = false;
  const sparks: Spark[] = [];
  const direction = new Vector3();

  return {
    points,
    get alive() {
      return sparks.length;
    },
    emit(origin: Vector3, emission: Emission) {
      const { count, scatter, speed, rise, lifetime, color, gravity = 0, drag = 0, shell } = emission;
      for (let i = 0; i < count && sparks.length < MAX_SPARKS; i++) {
        randomDirection(direction);
        const velocity = direction.clone().multiplyScalar(speed * random(shell ? 0.85 : 0.3, 1));
        velocity.y += rise * random(0.5, 1);
        const life = lifetime * random(0.6, 1);
        sparks.push({
          position: origin.clone().addScaledVector(direction, scatter * Math.random()),
          velocity,
          color: new Color(color),
          life,
          lifetime: life,
          gravity,
          drag,
        });
      }
    },
    update(dt: number) {
      for (let i = sparks.length - 1; i >= 0; i--) {
        const spark = sparks[i];
        spark.life -= dt;
        if (spark.life <= 0) {
          sparks[i] = sparks[sparks.length - 1];
          sparks.pop();
          continue;
        }
        spark.velocity.y -= spark.gravity * dt;
        spark.velocity.multiplyScalar(Math.max(0, 1 - spark.drag * dt));
        spark.position.addScaledVector(spark.velocity, dt);
      }
      sparks.forEach((spark, i) => {
        // Each spark swells and fades once over its life.
        const glow = Math.sin((spark.life / spark.lifetime) * Math.PI);
        positions.setXYZ(i, spark.position.x, spark.position.y, spark.position.z);
        colors.setXYZW(i, spark.color.r, spark.color.g, spark.color.b, glow);
      });
      geometry.setDrawRange(0, sparks.length);
      positions.needsUpdate = true;
      colors.needsUpdate = true;
    },
  };
}
export type Sparkles = ReturnType<typeof createSparkles>;

/** A soft shadow lying on the ground at height `y`, `size` across. */
export function groundShadow(size: number, y: number) {
  const shadow = new Mesh(
    new PlaneGeometry(size, size),
    new MeshBasicMaterial({ map: shadowTexture(), transparent: true, depthWrite: false })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = y;
  return shadow;
}
