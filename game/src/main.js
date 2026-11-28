// Crash Yard — boot and the one loop: input is read every frame, the world
// advances in fixed 1/60 s steps, and the renderer paints what is there.
// Screens: title, play, paused. Winning or losing a challenge is an overlay
// on top of play.
//
// ?seed=N fixes the random pattern. ?shot=build|collapse|vehicle|play stages
// that scene instead of running the loop, paints it twice and sets
// window.__shotReady for a screenshot.
import { BEST_KEY, CHALLENGES, PALETTE, STEP, TOOLS } from './config.js';
import { createRandom } from './random.js';
import { createWorld } from './world.js';
import { ACTION_CONFIRM, ACTION_PAUSE, ACTION_RESTART, ACTION_WRECK, createInput } from './input.js';
import { createRenderer } from './render.js';
import { createAudio } from './audio.js';
import { stageShot } from './shots.js';

const MAX_FRAME = 0.25;

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : Math.floor(Math.random() * 4294967296);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const toolbar = document.getElementById('toolbar');
const challengesEl = document.getElementById('challenges');
const messageEl = document.getElementById('message');
const scoreEl = document.getElementById('score');
const overlay = document.getElementById('overlay');
const overlayCard = document.getElementById('overlayCard');
const wreckBtn = document.getElementById('wreckBtn');
const soundBtn = document.getElementById('soundBtn');

const world = createWorld(createRandom(seed));
const renderer = createRenderer(canvas);
const audio = createAudio();

function readBest() {
  try {
    return Number.parseInt(window.localStorage.getItem(BEST_KEY) ?? '0', 10) || 0;
  } catch {
    return 0;
  }
}

function saveBest(value) {
  try {
    window.localStorage.setItem(BEST_KEY, String(value));
  } catch {
    // Storage can be off (private windows): the best then lasts this visit only.
  }
}

let best = readBest();
let screen = 'title';
let time = 0;
let endShown = false;

/** Rebuild the toolbar buttons and the challenge row, marking what is picked. */
function buildUi() {
  toolbar.innerHTML = '';
  const partsTitle = document.createElement('h2');
  partsTitle.textContent = 'Parts — drag to place';
  toolbar.appendChild(partsTitle);
  PALETTE.forEach((part, index) => {
    const button = document.createElement('button');
    button.textContent = part.label;
    const key = document.createElement('span');
    key.className = 'key';
    key.textContent = String(index + 1);
    button.appendChild(key);
    button.dataset.part = part.id;
    button.addEventListener('click', () => {
      audio.unlock();
      input.selectPart(part.id);
    });
    toolbar.appendChild(button);
  });
  const toolsTitle = document.createElement('h2');
  toolsTitle.textContent = 'Tools';
  toolbar.appendChild(toolsTitle);
  for (const tool of TOOLS) {
    const button = document.createElement('button');
    button.textContent = tool.label;
    button.dataset.tool = tool.id;
    button.title = tool.hint;
    button.addEventListener('click', () => {
      audio.unlock();
      if (tool.id === 'clear' || tool.id === 'quake') {
        world.toolClick(0, 0);
        refreshUi();
        return;
      }
      input.selectTool(tool.id);
    });
    toolbar.appendChild(button);
  }

  challengesEl.innerHTML = '';
  for (const challenge of CHALLENGES) {
    const button = document.createElement('button');
    button.textContent = challenge.name;
    button.dataset.challenge = challenge.id;
    button.title = challenge.blurb;
    button.addEventListener('click', () => {
      audio.unlock();
      startChallenge(challenge.id);
    });
    challengesEl.appendChild(button);
  }
}

function refreshUi() {
  for (const button of toolbar.querySelectorAll('button[data-part]')) {
    button.classList.toggle('active', button.dataset.part === world.selectedPart && world.selectedTool === 'grab');
  }
  for (const button of toolbar.querySelectorAll('button[data-tool]')) {
    button.classList.toggle('active', button.dataset.tool === world.selectedTool);
  }
  for (const button of challengesEl.querySelectorAll('button')) {
    button.classList.toggle('active', button.dataset.challenge === world.challenge);
  }
  scoreEl.innerHTML = `Score ${world.score} <small>· Best ${best}</small>`;
  messageEl.textContent = world.message;
  const wrecks = world.challenge === 'tower' ? world.wrecksLeft : '∞';
  wreckBtn.textContent = `Wrecking Ball (${wrecks})`;
  wreckBtn.disabled = world.challenge === 'tower' && world.wrecksLeft <= 0;
}

function announce(message) {
  status.textContent = message;
}

function showOverlay(html) {
  overlayCard.innerHTML = html;
  overlay.classList.remove('hidden');
}

function hideOverlay() {
  overlay.classList.add('hidden');
}

function showTitle() {
  screen = 'title';
  showOverlay(`
    <h1>CRASH <span>YARD</span></h1>
    <p>Build it. Break it. A physics sandbox where beams snap, towers topple
    and wrecking balls fly.</p>
    <p>Drag a beam across the canyon, stack a tower, guard the egg — or just
    make a mess in free play.</p>
    <div class="row"><button id="playBtn">Play</button></div>`);
  document.getElementById('playBtn').addEventListener('click', () => {
    audio.unlock();
    startChallenge(world.challenge);
  });
  announce('Crash Yard. Press Enter or click Play to start.');
}

function showEnd(result) {
  showOverlay(`
    <h1>${result.title}</h1>
    <p>${result.blurb}</p>
    <p>Score ${world.score} · Best ${best}</p>
    <div class="row">
      <button id="againBtn">Play again</button>
      <button id="freeBtn" class="ghost">Free play</button>
    </div>`);
  document.getElementById('againBtn').addEventListener('click', () => {
    audio.unlock();
    startChallenge(world.challenge);
  });
  document.getElementById('freeBtn').addEventListener('click', () => {
    audio.unlock();
    startChallenge('free');
  });
  announce(`${result.title} ${result.blurb}`);
}

function startChallenge(id) {
  world.reset(id);
  screen = 'play';
  endShown = false;
  hideOverlay();
  refreshUi();
  announce(`Playing: ${CHALLENGES.find((c) => c.id === id).name}.`);
}

const input = createInput(canvas, world, refreshUi);
buildUi();
refreshUi();

wreckBtn.addEventListener('click', () => {
  audio.unlock();
  if (world.spawnWreckingBall()) refreshUi();
});
soundBtn.addEventListener('click', () => {
  const on = audio.toggle();
  soundBtn.textContent = on ? 'Sound: on' : 'Sound: off';
});

function runShot(name) {
  hideOverlay();
  const scene = stageShot(name, world);
  screen = scene.screen;
  refreshUi();
  let painted = 0;
  function paint() {
    renderer.draw(world, screen, input, time);
    painted += 1;
    if (painted < 2) requestAnimationFrame(paint);
    else window.__shotReady = true;
  }
  requestAnimationFrame(paint);
}

function runGame() {
  // The title screen shows the yard mid-build behind the card.
  stageShot('build', world);
  showTitle();
  refreshUi();
  let accumulator = 0;
  let last = performance.now();

  function handleActions() {
    const actions = input.takeActions();
    if (actions & ACTION_WRECK) {
      if (world.spawnWreckingBall()) refreshUi();
    }
    if (actions & ACTION_RESTART && screen !== 'title') startChallenge(world.challenge);
    if (actions & ACTION_CONFIRM && screen === 'title') startChallenge(world.challenge);
    if (actions & ACTION_PAUSE && screen === 'play') {
      screen = 'paused';
      showOverlay(`
        <h1>Paused</h1>
        <p>Score ${world.score} · Best ${best}</p>
        <div class="row"><button id="resumeBtn">Resume</button></div>`);
      document.getElementById('resumeBtn').addEventListener('click', () => {
        screen = 'play';
        hideOverlay();
      });
      announce('Paused.');
    } else if (actions & ACTION_PAUSE && screen === 'paused') {
      screen = 'play';
      hideOverlay();
      announce('Playing.');
    }
  }

  function frame(now) {
    requestAnimationFrame(frame);
    time = now / 1000;
    accumulator += Math.min((now - last) / 1000, MAX_FRAME);
    last = now;
    handleActions();
    if (screen === 'play' || screen === 'title') {
      while (accumulator >= STEP) {
        world.step(STEP);
        accumulator -= STEP;
      }
    } else {
      accumulator = 0;
    }
    // Sounds the world queued this frame.
    for (const event of world.soundEvents) audio.play(event.type, event.volume);
    world.soundEvents.length = 0;
    // A finished challenge shows its card once, and the best score is kept.
    if (screen === 'play' && (world.won || world.lost) && !endShown) {
      endShown = true;
      if (world.score > best) {
        best = world.score;
        saveBest(best);
      }
      showEnd(world.won ?? world.lost);
    }
    if (screen === 'play' || screen === 'title' || screen === 'paused') {
      renderer.draw(world, screen, input, time);
      refreshUi();
    }
  }

  // Leaving the tab pauses a running game.
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && screen === 'play') {
      screen = 'paused';
      showOverlay(`
        <h1>Paused</h1>
        <p>Score ${world.score} · Best ${best}</p>
        <div class="row"><button id="resumeBtn">Resume</button></div>`);
      document.getElementById('resumeBtn').addEventListener('click', () => {
        screen = 'play';
        hideOverlay();
      });
    }
  });

  requestAnimationFrame(frame);
}

if (shot) runShot(shot);
else runGame();
