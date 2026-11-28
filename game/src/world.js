// Crash Yard — the world: the bodies in the yard, the tools, the scoring and
// the challenge rules. The engine moves the points; this file decides what
// the points mean.

import { FIELD, GAP, STEP } from './config.js';
import { createEngine } from './physics.js';
import { setupChallenge, FLAG_X } from './challenges.js';
import { makeBall, makeBeam, makeBomb, makeBox, makePlank, makeSpring, makeWheel, makeWreckingBall } from './parts.js';

const EGG_SURVIVE_SECONDS = 12;
const EGG_CRACK_SPEED = 480;
const BOMB_TRIGGER_SPEED = 600;
const BOMB_BLAST_RADIUS = 190;
const BOMB_BLAST_POWER = 26;
const WRECKS_PER_TOWER = 3;

export function createWorld(random) {
  const world = {
    engine: createEngine(),
    bodies: [],
    dust: [],
    score: 0,
    shake: 0,
    time: 0,
    challenge: 'free',
    fixture: {},
    wrecksLeft: WRECKS_PER_TOWER,
    message: '',
    won: null,
    lost: null,
    soundEvents: [],
    preview: null,
    anchor: null,
    placeCooldown: 0,
    selectedPart: 'beam',
    selectedTool: 'grab',
  };

  function addBody(body, built) {
    body.built = built;
    world.bodies.push(body);
    return body;
  }

  function burst(x, y, count, color, speed) {
    for (let i = 0; i < count; i += 1) {
      const angle = random.next() * Math.PI * 2;
      const v = random.range(speed * 0.3, speed);
      world.dust.push({
        x, y,
        vx: Math.cos(angle) * v,
        vy: Math.sin(angle) * v - speed * 0.3,
        life: random.range(0.4, 0.9),
        maxLife: 0.9,
        color,
        size: random.range(2, 5),
      });
    }
    if (world.dust.length > 400) world.dust.splice(0, world.dust.length - 400);
  }

  function explodeBomb(body) {
    const p = body.particles[0];
    world.engine.blast(p.x, p.y, BOMB_BLAST_RADIUS, BOMB_BLAST_POWER);
    burst(p.x, p.y, 42, '#ff9a3c', 420);
    burst(p.x, p.y, 24, '#3a3a3a', 260);
    world.shake = Math.max(world.shake, 14);
    world.soundEvents.push({ type: 'boom', volume: 1 });
    world.score += 5;
    removeBody(body);
  }

  function removeBody(body) {
    world.engine.removeBody(body);
    const index = world.bodies.indexOf(body);
    if (index !== -1) world.bodies.splice(index, 1);
  }

  function bodyAt(x, y, radius) {
    let best = null;
    let bestDist = radius;
    for (const body of world.bodies) {
      for (const p of body.particles) {
        const d = Math.hypot(p.x - x, p.y - y) + p.radius;
        if (d < bestDist) {
          bestDist = d;
          best = body;
        }
      }
    }
    return best;
  }

  /** Add a body the player (or a staged scene) built. */
  world.addBuiltBody = function addBuiltBody(body) {
    return addBody(body, true);
  };

  /** Start (or restart) a challenge: a fresh yard with its set pieces. */
  world.reset = function reset(challengeId) {
    world.engine = createEngine();
    world.bodies = [];
    world.dust = [];
    world.score = 0;
    world.shake = 0;
    world.time = 0;
    world.challenge = challengeId;
    world.wrecksLeft = WRECKS_PER_TOWER;
    world.won = null;
    world.lost = null;
    world.preview = null;
    world.anchor = null;
    world.fixture = setupChallenge(world.engine, challengeId);
    for (const body of world.engine.particles.map((p) => p.body).filter((b, i, a) => b && a.indexOf(b) === i)) {
      if (!world.bodies.includes(body)) world.bodies.push(body);
    }
    world.message = {
      bridge: 'Span the canyon — drag a beam across, then push the cart over.',
      tower: 'Knock the golden star off the tower. You have 3 wrecking balls.',
      egg: 'Build a shelter over the egg before the wrecking ball swings in.',
      free: 'Build anything. Then break it.',
    }[challengeId];
  };

  /** Drop a wrecking ball from the crane at the top of the yard. */
  world.spawnWreckingBall = function spawnWreckingBall() {
    if (world.challenge === 'tower' && world.wrecksLeft <= 0) return false;
    if (world.challenge === 'tower') world.wrecksLeft -= 1;
    const targetX = world.challenge === 'tower'
      ? world.fixture.towerX ?? FIELD.width * 0.62
      : world.fixture.eggX ?? FIELD.width * 0.62;
    const ball = makeWreckingBall(world.engine, targetX - 420, 90);
    addBody(ball, true);
    // A running start toward the target.
    ball.particles[0].ox = ball.particles[0].x - 9;
    world.soundEvents.push({ type: 'click', volume: 0.5 });
    return true;
  };

  /** Place one part at (x, y). Beams are dragged: see beginDrag/endDrag. */
  world.placePart = function placePart(id, x, y, angle) {
    if (world.engine.particleCount() > 850) return null;
    let body = null;
    if (id === 'beam') body = makeBeam(world.engine, x, y, angle, 120, 'wood');
    else if (id === 'steel') body = makeBeam(world.engine, x, y, angle, 120, 'steel');
    else if (id === 'plank') body = makePlank(world.engine, x, y, angle);
    else if (id === 'box') body = makeBox(world.engine, x, y, 52, 'wood');
    else if (id === 'ball') body = makeBall(world.engine, x, y, 18, 'rubber');
    else if (id === 'wheel') body = makeWheel(world.engine, x, y, 24);
    else if (id === 'spring') body = makeSpring(world.engine, x, y, angle, 110);
    else if (id === 'bomb') body = makeBomb(world.engine, x, y);
    if (!body) return null;
    addBody(body, true);
    world.score += 1;
    world.soundEvents.push({ type: 'click', volume: 0.4 });
    return body;
  };

  world.beginDrag = function beginDrag(x, y) {
    world.anchor = { x, y };
    world.preview = { x1: x, y1: y, x2: x, y2: y };
  };

  world.moveDrag = function moveDrag(x, y) {
    if (!world.anchor) return;
    world.preview = { x1: world.anchor.x, y1: world.anchor.y, x2: x, y2: y };
  };

  /** Finish a drag: a beam (or spring) from the anchor to the release point. */
  world.endDrag = function endDrag(x, y) {
    if (!world.anchor) return null;
    const ax = world.anchor.x;
    const ay = world.anchor.y;
    const dx = x - ax;
    const dy = y - ay;
    const length = Math.hypot(dx, dy);
    world.anchor = null;
    world.preview = null;
    if (length < 24) return null;
    const clamped = Math.min(length, 240);
    const angle = Math.atan2(dy, dx);
    // The beam runs from the anchor along the drag line, at most 240 long.
    const midX = ax + (dx / length) * (clamped / 2);
    const midY = ay + (dy / length) * (clamped / 2);
    let body = null;
    if (world.selectedPart === 'spring') body = makeSpring(world.engine, midX, midY, angle, clamped);
    else if (world.selectedPart === 'plank') body = makePlank(world.engine, midX, midY, angle);
    else body = makeBeam(world.engine, midX, midY, angle, clamped, world.selectedPart === 'steel' ? 'steel' : 'wood');
    addBody(body, true);
    world.score += 1;
    world.soundEvents.push({ type: 'click', volume: 0.4 });
    return body;
  };

  /** A click with the active tool on the yard. */
  world.toolClick = function toolClick(x, y) {
    const tool = world.selectedTool;
    if (tool === 'erase') {
      const body = bodyAt(x, y, 30);
      if (body && body.built) {
        burst(body.particles[0].x, body.particles[0].y, 8, '#cccccc', 120);
        removeBody(body);
        world.soundEvents.push({ type: 'click', volume: 0.5 });
      }
    } else if (tool === 'freeze') {
      const body = bodyAt(x, y, 30);
      if (body) {
        body.frozen = !body.frozen;
        for (const p of body.particles) {
          if (body.frozen) {
            p.savedInvMass = p.invMass;
            p.fixed = true;
            p.invMass = 0;
          } else {
            p.fixed = false;
            p.invMass = p.savedInvMass ?? 0.5;
          }
        }
        world.soundEvents.push({ type: 'click', volume: 0.5 });
      }
    } else if (tool === 'wind') {
      const direction = x < FIELD.width / 2 ? 1 : -1;
      world.engine.gust(direction, 6);
      for (let i = 0; i < 26; i += 1) {
        world.dust.push({
          x: random.range(0, FIELD.width),
          y: random.range(40, FIELD.height - 120),
          vx: direction * random.range(300, 520),
          vy: random.range(-20, 20),
          life: random.range(0.3, 0.7),
          maxLife: 0.7,
          color: '#ffffff',
          size: 2,
        });
      }
      world.soundEvents.push({ type: 'whoosh', volume: 0.6 });
    } else if (tool === 'quake') {
      world.engine.quake(26, random);
      world.shake = Math.max(world.shake, 12);
      world.soundEvents.push({ type: 'rumble', volume: 0.8 });
    } else if (tool === 'clear') {
      for (const body of [...world.bodies]) {
        if (body.built) removeBody(body);
      }
      world.soundEvents.push({ type: 'click', volume: 0.5 });
    }
  };

  world.step = function step(dt) {
    world.time += dt;
    world.placeCooldown = Math.max(0, world.placeCooldown - dt);
    world.shake = Math.max(0, world.shake - dt * 26);

    // The egg challenge: a wrecking ball swings in at 2 seconds.
    if (world.challenge === 'egg' && !world.won && !world.lost) {
      if (world.time >= 2 && !world.fixture.wreckSent) {
        world.fixture.wreckSent = true;
        world.spawnWreckingBall();
        world.message = 'The wrecking ball is coming — hold the shelter!';
      }
      if (world.time >= EGG_SURVIVE_SECONDS && world.fixture.egg && !world.fixture.egg.cracked) {
        world.won = { title: 'Egg Saved!', blurb: 'Your shelter held. The egg is safe.' };
        world.score += 500;
        world.soundEvents.push({ type: 'win', volume: 1 });
      }
    }

    // Bomb fuses tick down.
    for (const body of [...world.bodies]) {
      if (body.kind === 'bomb') {
        body.fuse -= dt;
        if (body.fuse <= 0) explodeBomb(body);
      }
    }

    world.engine.step(dt);

    // What the engine reports: snapped sticks, hard hits, landings.
    for (const broken of world.engine.events.broken) {
      burst(broken.x, broken.y, 10, '#b07a3f', 160);
      world.score += 10;
      world.soundEvents.push({ type: 'snap', volume: 0.7 });
      if (broken.strain > 0.5) world.shake = Math.max(world.shake, 5);
    }
    for (const impact of world.engine.events.impacts) {
      const speed = impact.speed * 60;
      if (speed > 260) burst(impact.x, impact.y, 4, '#d8cbb2', 120);
      if (speed > 420) world.soundEvents.push({ type: 'thud', volume: Math.min(1, speed / 900) });
      if (speed > 900) world.shake = Math.max(world.shake, 4);
    }
    for (const landed of world.engine.events.landed) {
      const speed = landed.speed * 60;
      if (speed > 300) burst(landed.x, landed.y, 3, '#d8cbb2', 90);
    }

    // A bomb that takes a hard hit goes off at once.
    for (const impact of world.engine.events.impacts) {
      const speed = impact.speed * 60;
      if (speed < BOMB_TRIGGER_SPEED) continue;
      for (const body of [...world.bodies]) {
        if (body.kind !== 'bomb') continue;
        const p = body.particles[0];
        if (Math.hypot(p.x - impact.x, p.y - impact.y) < 46) explodeBomb(body);
      }
    }

    // The egg cracks on a hard knock.
    if (world.fixture.egg && !world.fixture.egg.cracked) {
      const egg = world.fixture.egg;
      for (const impact of world.engine.events.impacts) {
        const p = egg.particles[0];
        if (Math.hypot(p.x - impact.x, p.y - impact.y) < 40 && impact.speed * 60 > EGG_CRACK_SPEED) {
          egg.cracked = true;
          world.lost = { title: 'The Egg Cracked', blurb: 'Build a sturdier shelter and try again.' };
          burst(p.x, p.y, 16, '#fff6d8', 200);
          world.soundEvents.push({ type: 'crack', volume: 1 });
          break;
        }
      }
      if (!egg.cracked && egg.particles[0].y > FIELD.groundY + 40) {
        egg.cracked = true;
        world.lost = { title: 'The Egg Fell', blurb: 'It rolled into the canyon. Guard the edges.' };
      }
    }

    // The bridge challenge: the cart reaching the flag wins.
    if (world.challenge === 'bridge' && world.fixture.cart && !world.won) {
      const cart = world.fixture.cart;
      const cx = (cart.frame[0].x + cart.frame[1].x) / 2;
      if (cx > FLAG_X) {
        world.won = { title: 'Bridge Crossed!', blurb: 'The cart rolled over your bridge to the flag.' };
        world.score += 500;
        world.soundEvents.push({ type: 'win', volume: 1 });
      }
    }

    // The tower challenge: the star reaching the ground wins.
    if (world.challenge === 'tower' && world.fixture.star && !world.won) {
      const star = world.fixture.star;
      if (star.particles[0].y > FIELD.groundY - 30) {
        world.won = { title: 'Tower Toppled!', blurb: 'The golden star is on the ground.' };
        world.score += 500;
        world.soundEvents.push({ type: 'win', volume: 1 });
      }
    }

    // Dust drifts and fades.
    for (const d of world.dust) {
      d.life -= dt;
      d.x += d.vx * dt;
      d.y += d.vy * dt;
      d.vy += 300 * dt;
      d.vx *= 0.98;
    }
    world.dust = world.dust.filter((d) => d.life > 0);

    // Wheels spin with their roll; carts roll on.
    for (const body of world.bodies) {
      if (body.kind === 'wheel' || body.kind === 'cart') {
        const p = body.kind === 'cart' ? body.wheels[0] : body.particles[0];
        const vx = (p.x - p.ox) / STEP;
        body.angle += (vx / (body.radius || 14)) * STEP;
      }
    }
  };

  world.reset('free');
  return world;
}
