// Crash Yard — the challenge setups: what each challenge puts in the yard
// before the player starts building.

import { FIELD, GAP } from './config.js';
import { makeBox, makeCart, makeEgg, makeStar, makeTower } from './parts.js';

/** The flag the cart must reach, on the far side of the canyon. */
export const FLAG_X = GAP.x1 + 130;

/** Build the starting scene for a challenge. Returns its special bodies. */
export function setupChallenge(engine, id) {
  if (id === 'bridge') {
    const cart = makeCart(engine, GAP.x0 - 190, FIELD.groundY - 16);
    // A couple of crates to get started with, parked by the canyon edge.
    const starter = [
      makeBox(engine, GAP.x0 - 260, FIELD.groundY - 28, 52, 'wood'),
      makeBox(engine, GAP.x0 - 320, FIELD.groundY - 28, 52, 'wood'),
    ];
    return { cart, starter, flagX: FLAG_X };
  }
  if (id === 'tower') {
    const towerX = FIELD.width * 0.62;
    const tower = makeTower(engine, towerX, FIELD.groundY);
    const star = makeStar(engine, towerX, FIELD.groundY - 4 * 60 - 18);
    return { tower, star, towerX };
  }
  if (id === 'egg') {
    const eggX = FIELD.width * 0.62;
    const pedestal = makeBox(engine, eggX, FIELD.groundY - 28, 56, 'wood');
    const egg = makeEgg(engine, eggX, FIELD.groundY - 56 - 18);
    return { egg, pedestal, eggX };
  }
  return {};
}
