// Crash Yard — the physics engine: verlet point masses joined by stick
// constraints. A beam is two points and one stick; a crate is four points
// with edges and diagonals; a ball is one point with a radius. Sticks snap
// when strained past their limit, so towers really do collapse.

import { AIR_DRAG, CONSTRAINT_ITERATIONS, FIELD, GAP, GRAVITY } from './config.js';

/** A point mass: (x, y) now, (ox, oy) a step ago; velocity is the difference. */
export function createParticle(x, y, radius, mass, fixed) {
  return {
    x, y, ox: x, oy: y, radius,
    invMass: fixed || mass <= 0 ? 0 : 1 / mass,
    fixed: Boolean(fixed),
    body: null,
    dead: false,
  };
}

/** A stick between two points. `breakStrain` null means it never snaps. */
export function createConstraint(a, b, stiffness, breakStrain) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  return {
    a, b,
    rest: Math.hypot(dx, dy),
    stiffness,
    breakStrain: breakStrain ?? null,
    body: null,
    kind: 'stick',
    dead: false,
  };
}

export function createEngine() {
  const particles = [];
  const constraints = [];
  // A scratch point the mouse drags parts with: it never collides, it only
  // pulls through a stiff temporary stick.
  const grabPoint = createParticle(0, 0, 0, 0, true);
  let grabLink = null;
  let grabbed = null;

  const engine = {
    particles,
    constraints,
    events: { broken: [], impacts: [], landed: [] },

    addParticle(particle) {
      particles.push(particle);
      return particle;
    },
    addConstraint(constraint) {
      constraints.push(constraint);
      return constraint;
    },

    removeBody(body) {
      for (const p of body.particles) p.dead = true;
      for (const c of body.constraints) c.dead = true;
      if (grabbed && grabbed.body === body) engine.releaseGrab();
    },
    particleCount() {
      return particles.filter((p) => !p.dead).length;
    },

    /** The nearest live point within `radius` of (x, y), or null. */
    grabAt(x, y, radius) {
      let best = null;
      let bestDist = radius;
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        const d = Math.hypot(p.x - x, p.y - y);
        if (d < bestDist) {
          bestDist = d;
          best = p;
        }
      }
      if (!best) return null;
      grabbed = best;
      grabPoint.x = x;
      grabPoint.y = y;
      grabPoint.ox = x;
      grabPoint.oy = y;
      grabLink = createConstraint(grabPoint, grabbed, 0.6, null);
      grabLink.kind = 'grab';
      return grabbed;
    },
    setGrabTarget(x, y) {
      grabPoint.x = x;
      grabPoint.y = y;
    },
    releaseGrab() {
      grabbed = null;
      grabLink = null;
    },
    get grabbedBody() {
      return grabbed ? grabbed.body : null;
    },

    /** A blast shoves every point near (x, y) away from it. */
    blast(x, y, radius, power) {
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        const dx = p.x - x;
        const dy = p.y - y;
        const d = Math.hypot(dx, dy);
        if (d > radius || d < 1) continue;
        const force = power * (1 - d / radius) * p.invMass;
        p.ox -= (dx / d) * force;
        p.oy -= (dy / d) * force;
      }
    },

    /** A sideways gust: every loose point gets a push toward +x or -x. */
    gust(direction, power) {
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        p.ox -= direction * power * p.invMass;
      }
    },

    /** Shake the ground: every point gets a random sideways jolt. */
    quake(power, random) {
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        p.ox -= (random.next() - 0.5) * power * p.invMass;
        p.oy -= random.next() * power * 0.3 * p.invMass;
      }
    },

    step(dt) {
      engine.events.broken.length = 0;
      engine.events.impacts.length = 0;
      engine.events.landed.length = 0;
      const gravityStep = GRAVITY * dt * dt;

      // Verlet integration: the new position is where the point was headed,
      // plus gravity. Velocity lives in (x - ox).
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        const nx = p.x + (p.x - p.ox) * AIR_DRAG;
        const ny = p.y + (p.y - p.oy) * AIR_DRAG + gravityStep;
        p.ox = p.x;
        p.oy = p.y;
        p.x = nx;
        p.y = ny;
      }

      // Sticks, solved several times a step so structures hold their shape.
      const links = grabLink ? [...constraints, grabLink] : constraints;
      for (let pass = 0; pass < CONSTRAINT_ITERATIONS; pass += 1) {
        for (const c of links) {
          if (c.dead) continue;
          const { a, b } = c;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const dist = Math.hypot(dx, dy) || 0.0001;
          const diff = (dist - c.rest) / dist;
          const totalInv = a.invMass + b.invMass;
          if (totalInv === 0) continue;
          const pull = diff * c.stiffness;
          const ax = (dx * pull * a.invMass) / totalInv;
          const ay = (dy * pull * a.invMass) / totalInv;
          const bx = (dx * pull * b.invMass) / totalInv;
          const by = (dy * pull * b.invMass) / totalInv;
          a.x += ax;
          a.y += ay;
          b.x -= bx;
          b.y -= by;
        }
      }

      // Sticks that stretched too far snap, with a report of where.
      for (const c of constraints) {
        if (c.dead || c.breakStrain === null) continue;
        const dist = Math.hypot(c.b.x - c.a.x, c.b.y - c.a.y);
        const strain = Math.abs(dist - c.rest) / c.rest;
        if (strain > c.breakStrain) {
          c.dead = true;
          engine.events.broken.push({
            x: (c.a.x + c.b.x) / 2,
            y: (c.a.y + c.b.y) / 2,
            body: c.body,
            strain,
          });
        }
      }

      // Points bounce off each other (never within one body: its sticks
      // already hold those points apart).
      for (let i = 0; i < particles.length; i += 1) {
        const a = particles[i];
        if (a.dead) continue;
        for (let j = i + 1; j < particles.length; j += 1) {
          const b = particles[j];
          if (b.dead || (a.body && a.body === b.body)) continue;
          // Two crate corners never push each other as points: crates meet
          // edge to edge, and the flat edge is the contact that holds them.
          if (a.isBoxCorner && b.isBoxCorner) continue;
          const dx = b.x - a.x;
          const dy = b.y - a.y;
          const min = a.radius + b.radius;
          const distSq = dx * dx + dy * dy;
          if (distSq >= min * min) continue;
          // The push is capped per step: two points placed on top of each
          // other (a crate stacked exactly on another) separate gently over
          // a few steps instead of exploding apart in one.
          let dist = Math.sqrt(distSq);
          let nx;
          let ny;
          if (dist < 0.01) {
            nx = 0;
            ny = -1;
            dist = 0.01;
          } else {
            nx = dx / dist;
            ny = dy / dist;
          }
          const overlap = min - dist;
          const totalInv = a.invMass + b.invMass;
          if (totalInv === 0) continue;
          // Closing speed along the line between them, before the push.
          const closing = ((b.x - b.ox) - (a.x - a.ox)) * nx
            + ((b.y - b.oy) - (a.y - a.oy)) * ny;
          // The push is capped per step, but the cap grows with the closing
          // speed: a fast wrecking ball must be thrown clear of what it hits
          // in one step, or it tunnels straight through a thin beam.
          const push = Math.min(overlap, Math.max(2.5, closing)) * 0.8;
          a.x -= nx * push * (a.invMass / totalInv);
          a.y -= ny * push * (a.invMass / totalInv);
          b.x += nx * push * (b.invMass / totalInv);
          b.y += ny * push * (b.invMass / totalInv);
          // Rubbing: the points grip each other sideways, so stacked crates
          // hold still instead of sliding off each other.
          const tx = -ny;
          const ty = nx;
          const rvx = (b.x - b.ox) - (a.x - a.ox);
          const rvy = (b.y - b.oy) - (a.y - a.oy);
          const slide = (rvx * tx + rvy * ty) * 0.5;
          a.ox -= tx * slide * (a.invMass / totalInv);
          a.oy -= ty * slide * (a.invMass / totalInv);
          b.ox += tx * slide * (b.invMass / totalInv);
          b.oy += ty * slide * (b.invMass / totalInv);
          if (closing > 4 && engine.events.impacts.length < 24) {
            engine.events.impacts.push({
              x: (a.x + b.x) / 2,
              y: (a.y + b.y) / 2,
              speed: closing,
            });
          }
        }
      }

      // Points rest on sticks, too: a wheel rolls along a beam, a crate sits
      // on another crate's top edge. Without this a beam is only solid at
      // its two ends and a cart falls through its middle.
      for (const c of constraints) {
        if (c.dead || c.kind !== 'stick') continue;
        const { a, b } = c;
        const abx = b.x - a.x;
        const aby = b.y - a.y;
        const lenSq = abx * abx + aby * aby;
        if (lenSq === 0) continue;
        const thickness = c.thickness ?? 7;
        const extend = c.extend ?? 0;
        // The collision surface can run past the stick's ends (a crate's top
        // edge is flat past its corners), so a crate stacked on another rests
        // on a flat line instead of balancing on a point.
        const segLen = Math.sqrt(lenSq);
        const ex = (abx / segLen) * extend;
        const ey = (aby / segLen) * extend;
        const eAx = a.x - ex;
        const eAy = a.y - ey;
        const eBx = b.x + ex;
        const eBy = b.y + ey;
        const eAbx = eBx - eAx;
        const eAby = eBy - eAy;
        const eLenSq = eAbx * eAbx + eAby * eAby;
        for (const p of particles) {
          if (p.dead || p.invMass === 0 || p.body === c.body) continue;
          let t = ((p.x - eAx) * eAbx + (p.y - eAy) * eAby) / eLenSq;
          t = Math.max(0, Math.min(1, t));
          const cx = eAx + eAbx * t;
          const cy = eAy + eAby * t;
          const dx = p.x - cx;
          const dy = p.y - cy;
          const min = p.radius + thickness;
          const distSq = dx * dx + dy * dy;
          if (distSq >= min * min || distSq === 0) continue;
          const dist = Math.sqrt(distSq);
          const nx = dx / dist;
          const ny = dy / dist;
          // A real hit, not a resting contact: the point's approach speed
          // along the stick's normal, measured before the push moves it.
          const approach = -((p.x - p.ox) * nx + (p.y - p.oy) * ny);
          // A push capped per step, and smaller still when the two points
          // start on top of each other, so stacked crates settle instead of
          // launching apart — but the cap grows with the approach speed, so
          // a fast wrecking ball is thrown clear of a thin beam instead of
          // tunnelling through it.
          const push = Math.min(min - dist, dist < 0.5 ? 0.5 : Math.max(2.5, approach)) * 0.8;
          p.x += nx * push;
          p.y += ny * push;
          // Grip: the point's slide along the stick is damped against the
          // stick's own motion, and a point barely sliding stops dead. A
          // crate resting on a beam or another crate then stays put instead
          // of creeping off its edge.
          const tOrig = extend === 0 ? t : Math.max(0, Math.min(1, (t * (segLen + 2 * extend) - extend) / segLen));
          const pvx = p.x - p.ox;
          const pvy = p.y - p.oy;
          const svx = (a.x - a.ox) * (1 - tOrig) + (b.x - b.ox) * tOrig;
          const svy = (a.y - a.oy) * (1 - tOrig) + (b.y - b.oy) * tOrig;
          const tangentX = -ny;
          const tangentY = nx;
          const slideSpeed = (pvx - svx) * tangentX + (pvy - svy) * tangentY;
          // A resting point grips hard and stays put; a point sliding fast
          // (a wheel rolling along a beam) barely grips at all, so it keeps
          // rolling instead of sticking to the surface.
          const grip = Math.abs(slideSpeed) < 0.3 ? 1 : Math.abs(slideSpeed) < 4 ? 0.5 : 0.1;
          const slide = slideSpeed * grip;
          p.ox += tangentX * slide;
          p.oy += tangentY * slide;
          // The stick's ends take a share of the shove back as an impulse
          // (their previous positions move, not their places), so a heavy
          // cart on a light beam sags it instead of floating on it, without
          // the positional kick that made tall stacks jitter apart.
          const share = push * 0.25;
          const wA = (1 - tOrig) * share;
          const wB = tOrig * share;
          if (a.invMass > 0) {
            a.ox += nx * wA;
            a.oy += ny * wA;
          }
          if (b.invMass > 0) {
            b.ox += nx * wB;
            b.oy += ny * wB;
          }
          if (approach > 4 && engine.events.impacts.length < 24) {
            engine.events.impacts.push({ x: p.x, y: p.y, speed: approach });
          }
        }
      }

      // The ground (with the canyon gap), the walls and the ceiling.
      for (const p of particles) {
        if (p.dead || p.invMass === 0) continue;
        const overGap = p.x > GAP.x0 && p.x < GAP.x1;
        if (!overGap && p.y + p.radius > FIELD.groundY) {
          const impact = p.y - p.oy;
          p.y = FIELD.groundY - p.radius;
          // Ground friction is light, so wheels keep rolling; a hard landing
          // bounces a little instead of sticking dead. A point barely moving
          // grips the ground and stays put, so a bridge deck does not slide
          // away under the cart.
          const vx = p.x - p.ox;
          p.ox = Math.abs(vx) < 1.5 ? p.x : p.x - vx * 0.985;
          p.oy = impact > 4 ? p.y + impact * 0.35 : p.y;
          if (impact > 6 && engine.events.landed.length < 24) {
            engine.events.landed.push({ x: p.x, y: FIELD.groundY, speed: impact });
          }
        }
        if (p.y + p.radius > FIELD.height) {
          // Fell into the canyon: caught by the canyon floor, far below.
          const impact = p.y - p.oy;
          p.y = FIELD.height - p.radius;
          const vx = p.x - p.ox;
          p.ox = Math.abs(vx) < 1.5 ? p.x : p.x - vx * 0.985;
          p.oy = impact > 4 ? p.y + impact * 0.35 : p.y;
        }
        if (p.x - p.radius < 0) p.x = p.radius;
        if (p.x + p.radius > FIELD.width) p.x = FIELD.width - p.radius;
        if (p.y - p.radius < 0) p.y = p.radius;
      }

      // Sweep out the dead so the arrays stay short.
      if (particles.some((p) => p.dead) || constraints.some((c) => c.dead)) {
        for (let i = particles.length - 1; i >= 0; i -= 1) {
          if (particles[i].dead) particles.splice(i, 1);
        }
        for (let i = constraints.length - 1; i >= 0; i -= 1) {
          if (constraints[i].dead) constraints.splice(i, 1);
        }
      }
    },
  };
  return engine;
}
