// Crash Yard — constants, the part palette and the challenge list.
// One place for every number the rest of the game shares, so tuning the feel
// of the yard means editing this file and no other.

export const STEP = 1 / 60;
export const BEST_KEY = 'crash-yard-best';
export const LIVES = 3;

// The play field, in world pixels. The canvas scales to fit the window.
export const FIELD = { width: 1280, height: 720, groundY: 640 };
export const GRAVITY = 1500;
export const AIR_DRAG = 0.999;
export const CONSTRAINT_ITERATIONS = 4;
export const MAX_PARTICLES = 900;

// A beam snaps when its stretch passes this strain (fraction of rest length).
export const BREAK_STRAIN = 0.18;
export const STEEL_BREAK_STRAIN = 0.30;

// How hard a hit must be to make dust, a sound and a shake.
export const IMPACT_DUST = 260;
export const IMPACT_SOUND = 420;
export const IMPACT_SHAKE = 900;

// The gap in the ground the bridge challenge must span (world x range).
export const GAP = { x0: 560, x1: 760 };

// The part palette the toolbar offers. `kind` is the part factory in parts.js;
// `cost` is only a score flavour shown in the toolbar; everything is free.
export const PALETTE = [
  { id: 'beam', label: 'Wood Beam', kind: 'beam', material: 'wood', cost: 0 },
  { id: 'steel', label: 'Steel Beam', kind: 'beam', material: 'steel', cost: 0 },
  { id: 'plank', label: 'Plank', kind: 'plank', material: 'wood', cost: 0 },
  { id: 'box', label: 'Crate', kind: 'box', material: 'wood', cost: 0 },
  { id: 'ball', label: 'Ball', kind: 'ball', material: 'rubber', cost: 0 },
  { id: 'wheel', label: 'Wheel', kind: 'wheel', material: 'rubber', cost: 0 },
  { id: 'spring', label: 'Spring', kind: 'spring', material: 'steel', cost: 0 },
  { id: 'bomb', label: 'Bomb', kind: 'bomb', material: 'iron', cost: 0 },
];

// The tools beside the parts: grab, erase, freeze, wind, quake, clear.
export const TOOLS = [
  { id: 'grab', label: 'Grab', hint: 'Drag parts, fling them' },
  { id: 'erase', label: 'Erase', hint: 'Click a part to remove it' },
  { id: 'freeze', label: 'Freeze', hint: 'Click a part to pin it in the air' },
  { id: 'wind', label: 'Wind', hint: 'Click to blow a gust' },
  { id: 'quake', label: 'Quake', hint: 'Shake the whole yard' },
  { id: 'clear', label: 'Clear', hint: 'Wipe everything you built' },
];

// The three challenges and free play. Each challenge names its setup in
// challenges.js and its win check in world.js.
export const CHALLENGES = [
  {
    id: 'bridge',
    name: 'Bridge the Gap',
    blurb: 'Span the canyon with beams so the cart rolls across to the flag.',
  },
  {
    id: 'tower',
    name: 'Tower Topple',
    blurb: 'Knock the golden star off the tower with 3 wrecking balls.',
  },
  {
    id: 'egg',
    name: 'Egg Guard',
    blurb: 'Build a shelter: keep the egg safe when the wrecking ball swings.',
  },
  {
    id: 'free',
    name: 'Free Play',
    blurb: 'An open yard. Build anything, then break it.',
  },
];
