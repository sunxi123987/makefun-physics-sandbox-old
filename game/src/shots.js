// Crash Yard — the screenshot scenes behind ?shot=build|collapse|vehicle|play.
// Each one plays the real rules forward from a fresh world for a fixed
// number of steps, so the frame is what a short game really looks like and
// the same seed always gives the same frame.

import { FIELD, GAP, STEP } from './config.js';
import { makeBall, makeBeam, makeBomb, makeBox, makePlank, makeWheel } from './parts.js';

const SAMPLE = STEP;

/** Roll a body forward: give every point the same running start. */
function shove(body, vxPerStep) {
  for (const p of body.particles) p.ox = p.x - vxPerStep;
}

/** A little tower of crates and beams, the way a player leaves one. Its bottom
 * row is pinned, as if built on a foundation, so it stands for the picture. */
function buildTower(world, x) {
  const size = 56;
  const pitch = size + 4;
  const bodies = [];
  for (let row = 0; row < 3; row += 1) {
    const y = FIELD.groundY - size / 2 - row * pitch;
    const count = row === 2 ? 1 : 2;
    for (let i = 0; i < count; i += 1) {
      const body = makeBox(world.engine, x + (i - (count - 1) / 2) * (size + 2), y, size, 'wood');
      if (row === 0) {
        for (const p of body.particles) {
          p.fixed = true;
          p.invMass = 0;
        }
        body.frozen = true;
      }
      bodies.push(world.addBuiltBody(body));
    }
  }
  bodies.push(world.addBuiltBody(makeBeam(world.engine, x, FIELD.groundY - 3 * pitch - 10, 0, 50, 'wood')));
  return bodies;
}

/**
 * Stage the named scene and return the screen to draw over it. The world is
 * reset first; every scene is built from the same parts the player uses.
 */
export function stageShot(name, world) {
  if (name === 'collapse') {
    world.reset('tower');
    // The wrecking ball is already swinging at the tower.
    world.spawnWreckingBall();
    for (let i = 0; i < 95; i += 1) world.step(SAMPLE);
    return { screen: 'play' };
  }
  if (name === 'vehicle') {
    world.reset('bridge');
    // A deck of steel beams across the canyon, its ends pinned to the canyon
    // walls the way a frozen beam is pinned, with ramps up onto it — the
    // cart rolls up the ramp and over the deck.
    const deck1 = world.addBuiltBody(makeBeam(world.engine, 650, 628, 0, 240, 'steel'));
    const deck2 = world.addBuiltBody(makeBeam(world.engine, 650, 640, 0, 240, 'steel'));
    const rampL = world.addBuiltBody(makeBeam(world.engine, 510, 634, -0.29, 44, 'steel'));
    const rampR = world.addBuiltBody(makeBeam(world.engine, 790, 634, 0.29, 44, 'steel'));
    for (const deck of [deck1, deck2, rampL, rampR]) {
      for (const p of deck.particles) {
        p.fixed = true;
        p.invMass = 0;
      }
      deck.frozen = true;
    }
    // The cart gets a running start at the bridge, and the staging keeps its
    // speed up (as if pushed) so the shot catches it mid-crossing.
    const cart = world.fixture.cart;
    shove(cart, 9);
    // Step until the cart is over the canyon, hold it a few frames more,
    // then freeze the moment mid-crossing.
    let held = 0;
    for (let i = 0; i < 240; i += 1) {
      for (const p of cart.particles) {
        if (p.x - p.ox < 6) p.ox = p.x - 6;
      }
      world.step(SAMPLE);
      const cx = (cart.frame[0].x + cart.frame[1].x) / 2;
      if (cx > GAP.x0 + 60) {
        held += 1;
        if (held >= 6) break;
      }
    }
    return { screen: 'play' };
  }
  if (name === 'play') {
    world.reset('free');
    buildTower(world, 800);
    world.addBuiltBody(makePlank(world.engine, 620, 560, 0.3));
    world.addBuiltBody(makePlank(world.engine, 660, 500, -0.4));
    const bomb = world.addBuiltBody(makeBomb(world.engine, 950, 300));
    bomb.fuse = 2.2;
    for (let i = 0; i < 6; i += 1) {
      world.addBuiltBody(makeBall(world.engine, 700 + i * 40, 200 - i * 30, 16 + (i % 2) * 4, 'rubber'));
    }
    world.addBuiltBody(makeWheel(world.engine, 1050, 560, 24));
    world.addBuiltBody(makeWheel(world.engine, 1120, 500, 24));
    for (let i = 0; i < 150; i += 1) world.step(SAMPLE);
    return { screen: 'play' };
  }
  // Default: build. A tower half-built, a beam being dragged into place,
  // balls rolling in — the yard mid-construction.
  world.reset('free');
  buildTower(world, 900);
  world.addBuiltBody(makeBox(world.engine, 1080, FIELD.groundY - 28, 52, 'wood'));
  world.addBuiltBody(makeBox(world.engine, 1080, FIELD.groundY - 88, 52, 'wood'));
  world.addBuiltBody(makeBall(world.engine, 990, 420, 18, 'rubber'));
  world.addBuiltBody(makeBall(world.engine, 1050, 300, 20, 'rubber'));
  world.addBuiltBody(makeWheel(world.engine, 1180, FIELD.groundY - 24, 24));
  // A beam being dragged from the top of the tower toward the crates.
  world.selectedPart = 'beam';
  world.beginDrag(900, FIELD.groundY - 3 * 60 - 30);
  world.moveDrag(1080, FIELD.groundY - 170);
  for (let i = 0; i < 50; i += 1) world.step(SAMPLE);
  return { screen: 'play' };
}
