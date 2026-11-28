// Crash Yard — the parts: every thing a player can place, and the set pieces
// the challenges start with. Each factory builds a body (particles joined by
// sticks) and registers it with the engine.

import { BREAK_STRAIN, STEEL_BREAK_STRAIN } from './config.js';
import { createConstraint, createParticle } from './physics.js';

function register(engine, body, particles, constraints) {
  body.particles = particles;
  body.constraints = constraints;
  body.dead = false;
  body.frozen = false;
  body.angle = 0;
  for (const p of particles) {
    p.body = body;
    engine.addParticle(p);
  }
  for (const c of constraints) {
    c.body = body;
    engine.addConstraint(c);
  }
  return body;
}

function endpoints(x, y, angle, length) {
  const dx = (Math.cos(angle) * length) / 2;
  const dy = (Math.sin(angle) * length) / 2;
  return [x - dx, y - dy, x + dx, y + dy];
}

/** A beam: two points, one stick that snaps when over-strained. */
export function makeBeam(engine, x, y, angle, length, material) {
  const [x1, y1, x2, y2] = endpoints(x, y, angle, length);
  const a = createParticle(x1, y1, 7, 2, false);
  const b = createParticle(x2, y2, 7, 2, false);
  const stick = createConstraint(a, b, 1, material === 'steel' ? STEEL_BREAK_STRAIN : BREAK_STRAIN);
  stick.thickness = 7;
  return register(engine, { kind: 'beam', material, length }, [a, b], [stick]);
}

/** A plank: a short, light beam that snaps easily. */
export function makePlank(engine, x, y, angle) {
  const body = makeBeam(engine, x, y, angle, 84, 'wood');
  body.kind = 'plank';
  body.constraints[0].breakStrain = 0.12;
  return body;
}

/** A crate: four corners, edges and diagonals, so it keeps its shape. */
export function makeBox(engine, x, y, size, material) {
  const h = size / 2;
  const corners = [
    createParticle(x - h, y - h, 2, 1.5, false),
    createParticle(x + h, y - h, 2, 1.5, false),
    createParticle(x + h, y + h, 2, 1.5, false),
    createParticle(x - h, y + h, 2, 1.5, false),
  ];
  for (const p of corners) p.isBoxCorner = true;
  const sticks = [];
  const link = (i, j, stiff, edge) => {
    const stick = createConstraint(corners[i], corners[j], stiff, null);
    stick.thickness = 1;
    if (edge) stick.extend = 6;
    sticks.push(stick);
  };
  link(0, 1, 1, true);
  link(1, 2, 1, true);
  link(2, 3, 1, true);
  link(3, 0, 1, true);
  link(0, 2, 1, false);
  link(1, 3, 1, false);
  return register(engine, { kind: 'box', material, size }, corners, sticks);
}

/** A bouncy ball. */
export function makeBall(engine, x, y, radius, material) {
  const p = createParticle(x, y, radius, 2.5, false);
  return register(engine, { kind: 'ball', material, radius }, [p], []);
}

/** A wheel: a ball that rolls, drawn with spokes so the spin reads. */
export function makeWheel(engine, x, y, radius) {
  const p = createParticle(x, y, radius, 3, false);
  return register(engine, { kind: 'wheel', material: 'rubber', radius }, [p], []);
}

/** A spring: two points on a soft stick that never snaps, only stretches. */
export function makeSpring(engine, x, y, angle, length) {
  const [x1, y1, x2, y2] = endpoints(x, y, angle, length);
  const a = createParticle(x1, y1, 6, 1, false);
  const b = createParticle(x2, y2, 6, 1, false);
  const coil = createConstraint(a, b, 0.08, null);
  coil.kind = 'spring';
  return register(engine, { kind: 'spring', material: 'steel', length }, [a, b], [coil]);
}

/** A bomb: a heavy ball with a fuse. It blows on a hard hit or when the fuse runs out. */
export function makeBomb(engine, x, y) {
  const p = createParticle(x, y, 15, 4, false);
  const body = register(engine, { kind: 'bomb', material: 'iron', radius: 15 }, [p], []);
  body.fuse = 2.5;
  return body;
}

/** The egg: one fragile ball. A hard knock cracks it. */
export function makeEgg(engine, x, y) {
  const p = createParticle(x, y, 16, 1.5, false);
  const body = register(engine, { kind: 'egg', material: 'shell', radius: 16 }, [p], []);
  body.cracked = false;
  return body;
}

/** A wrecking ball: a heavy steel sphere on a chain, swung in from a crane. */
export function makeWreckingBall(engine, x, y) {
  const p = createParticle(x, y, 30, 14, false);
  return register(engine, { kind: 'wreck', material: 'steel', radius: 30 }, [p], []);
}

/** The golden star that crowns the tower challenge. */
export function makeStar(engine, x, y) {
  const p = createParticle(x, y, 18, 2, false);
  return register(engine, { kind: 'star', material: 'gold', radius: 18 }, [p], []);
}

/**
 * A little cart: two wheels under a plank chassis, held by sticks. It rolls
 * on its own once it has a slope or a push, and it is what the bridge
 * challenge has to get across the canyon.
 */
export function makeCart(engine, x, y) {
  const wheels = [createParticle(x - 26, y, 14, 2, false), createParticle(x + 26, y, 14, 2, false)];
  const frame = [createParticle(x - 30, y - 20, 5, 1.5, false), createParticle(x + 30, y - 20, 5, 1.5, false)];
  const sticks = [
    createConstraint(frame[0], frame[1], 1, null),
    createConstraint(frame[0], wheels[0], 0.9, null),
    createConstraint(frame[1], wheels[1], 0.9, null),
    createConstraint(frame[0], wheels[1], 0.9, null),
    createConstraint(frame[1], wheels[0], 0.9, null),
  ];
  sticks[0].thickness = 6;
  const body = register(engine, { kind: 'cart', material: 'wood' }, [...frame, ...wheels], sticks);
  body.wheels = wheels;
  body.frame = frame;
  return body;
}

/** A tower of crates, ready to be knocked down. Its bottom row is pinned to
 * the ground like a foundation, so the tower stands until something hits it. */
export function makeTower(engine, x, groundY) {
  const bodies = [];
  const size = 56;
  const pitch = size + 4;
  for (let row = 0; row < 4; row += 1) {
    const y = groundY - size / 2 - row * pitch;
    const count = row === 3 ? 1 : 2;
    for (let i = 0; i < count; i += 1) {
      const body = makeBox(engine, x + (i - (count - 1) / 2) * (size + 2), y, size, 'wood');
      if (row === 0) {
        for (const p of body.particles) {
          p.fixed = true;
          p.invMass = 0;
        }
        body.frozen = true;
      }
      bodies.push(body);
    }
  }
  return bodies;
}
