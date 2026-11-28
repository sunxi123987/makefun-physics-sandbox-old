// Crash Yard — keyboard and mouse: where the pointer is in world pixels,
// which part or tool is picked, and what each click does in the yard.

import { FIELD, PALETTE, STEP, TOOLS } from './config.js';

export const ACTION_PAUSE = 1;
export const ACTION_RESTART = 2;
export const ACTION_WRECK = 4;
export const ACTION_CONFIRM = 8;

/** Parts placed by dragging a line: beam, steel, plank, spring. */
const DRAG_PARTS = new Set(['beam', 'steel', 'plank', 'spring']);

export function createInput(canvas, world, onSelect) {
  const input = {
    x: FIELD.width / 2,
    y: FIELD.height / 2,
    down: false,
    draggingPart: false,
    grabbing: false,
    placing: false,
  };
  let actions = 0;

  function toField(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * FIELD.width,
      y: ((event.clientY - rect.top) / rect.height) * FIELD.height,
    };
  }

  function selectPart(id) {
    world.selectedPart = id;
    world.selectedTool = 'grab';
    onSelect();
  }

  function selectTool(id) {
    world.selectedTool = id;
    onSelect();
  }

  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    canvas.setPointerCapture(event.pointerId);
    const pos = toField(event);
    input.x = pos.x;
    input.y = pos.y;
    input.down = true;
    const tool = world.selectedTool;
    if (tool === 'grab') {
      const grabbed = world.engine.grabAt(pos.x, pos.y, 42);
      if (grabbed) {
        input.grabbing = true;
        return;
      }
      // Grabbing empty air with a part picked falls through to placing.
    }
    if (DRAG_PARTS.has(world.selectedPart) && tool === 'grab') {
      world.beginDrag(pos.x, pos.y);
      input.draggingPart = true;
      return;
    }
    if (tool === 'grab') {
      // A click part (box, ball, wheel, bomb): place one now, repeat while held.
      world.placePart(world.selectedPart, pos.x, pos.y, 0);
      input.placing = true;
      world.placeCooldown = 0.16;
      return;
    }
    // Any other tool acts on the click itself.
    world.toolClick(pos.x, pos.y);
  });

  canvas.addEventListener('pointermove', (event) => {
    const pos = toField(event);
    input.x = pos.x;
    input.y = pos.y;
    if (input.grabbing) world.engine.setGrabTarget(pos.x, pos.y);
    if (input.draggingPart) world.moveDrag(pos.x, pos.y);
    if (input.placing && world.placeCooldown <= 0) {
      world.placePart(world.selectedPart, pos.x, pos.y, 0);
      world.placeCooldown = 0.16;
    }
  });

  function endPointer() {
    if (input.draggingPart) {
      world.endDrag(input.x, input.y);
      input.draggingPart = false;
    }
    if (input.grabbing) {
      world.engine.releaseGrab();
      input.grabbing = false;
    }
    input.placing = false;
    input.down = false;
  }
  canvas.addEventListener('pointerup', endPointer);
  canvas.addEventListener('pointercancel', endPointer);
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    const partIndex = Number.parseInt(key, 10) - 1;
    if (partIndex >= 0 && partIndex < PALETTE.length) {
      selectPart(PALETTE[partIndex].id);
      return;
    }
    if (key === 'g') selectTool('grab');
    else if (key === 'e') selectTool('erase');
    else if (key === 'f') selectTool('freeze');
    else if (key === 'b') actions |= ACTION_WRECK;
    else if (key === ' ') {
      actions |= ACTION_PAUSE;
      event.preventDefault();
    } else if (key === 'r') actions |= ACTION_RESTART;
    else if (key === 'enter') actions |= ACTION_CONFIRM;
  });

  input.takeActions = function takeActions() {
    const taken = actions;
    actions = 0;
    return taken;
  };

  input.selectPart = selectPart;
  input.selectTool = selectTool;
  input.toolList = TOOLS;
  input.palette = PALETTE;
  input.stepSeconds = STEP;
  return input;
}
