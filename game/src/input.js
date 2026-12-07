// Keyboard + mouse input for Sunday League Strikers.
// Keeps one flat state object: which keys are down, where the pointer is,
// and single-frame "pressed" edges for actions (pass, shoot, tackle, pause).

export const ACTION_PASS = 'pass';
export const ACTION_SHOOT = 'shoot';
export const ACTION_TACKLE = 'tackle';
export const ACTION_PAUSE = 'pause';
export const ACTION_MUTE = 'mute';
export const ACTION_RESTART = 'restart';
export const ACTION_CONFIRM = 'confirm';

const MOVE_KEYS = {
  KeyW: 'up', ArrowUp: 'up',
  KeyS: 'down', ArrowDown: 'down',
  KeyA: 'left', ArrowLeft: 'left',
  KeyD: 'right', ArrowRight: 'right',
};

const ACTION_KEYS = {
  KeyJ: ACTION_PASS, KeyZ: ACTION_PASS,
  KeyK: ACTION_SHOOT, KeyX: ACTION_SHOOT,
  Space: ACTION_TACKLE,
  KeyP: ACTION_PAUSE, Escape: ACTION_PAUSE,
  KeyM: ACTION_MUTE,
  KeyR: ACTION_RESTART,
  Enter: ACTION_CONFIRM,
};

const SPRINT_KEYS = new Set(['ShiftLeft', 'ShiftRight', 'KeyL']);

/** Attach listeners to `element` (the canvas) and return the live input state. */
export function createInput(element) {
  const state = {
    move: { up: false, down: false, left: false, right: false },
    sprint: false,
    shootHeld: false,
    pointer: { x: 0, y: 0, down: false, clicked: false, clickX: 0, clickY: 0 },
    pressed: new Set(), // action edges, consumed once per frame by the loop
  };

  function canvasPoint(event) {
    const rect = element.getBoundingClientRect();
    const scaleX = element.width / rect.width;
    const scaleY = element.height / rect.height;
    return {
      x: (event.clientX - rect.left) * scaleX,
      y: (event.clientY - rect.top) * scaleY,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const dir = MOVE_KEYS[event.code];
    if (dir) {
      state.move[dir] = true;
      event.preventDefault();
    }
    if (SPRINT_KEYS.has(event.code)) state.sprint = true;
    const action = ACTION_KEYS[event.code];
    if (action) {
      state.pressed.add(action);
      if (action === ACTION_SHOOT) state.shootHeld = true;
      if (action === ACTION_TACKLE) event.preventDefault();
    }
  });

  window.addEventListener('keyup', (event) => {
    const dir = MOVE_KEYS[event.code];
    if (dir) state.move[dir] = false;
    if (SPRINT_KEYS.has(event.code)) state.sprint = false;
    if (ACTION_KEYS[event.code] === ACTION_SHOOT) state.shootHeld = false;
  });

  window.addEventListener('blur', () => {
    state.move.up = state.move.down = state.move.left = state.move.right = false;
    state.sprint = false;
    state.shootHeld = false;
  });

  element.addEventListener('pointermove', (event) => {
    const p = canvasPoint(event);
    state.pointer.x = p.x;
    state.pointer.y = p.y;
  });

  element.addEventListener('pointerdown', (event) => {
    const p = canvasPoint(event);
    state.pointer.down = true;
    state.pointer.clicked = true;
    state.pointer.clickX = p.x;
    state.pointer.clickY = p.y;
  });

  window.addEventListener('pointerup', () => {
    state.pointer.down = false;
  });

  return state;
}

/** True if the action was pressed since the last frame; consumes the edge. */
export function wasPressed(input, action) {
  if (!input.pressed.has(action)) return false;
  input.pressed.delete(action);
  return true;
}

/** Drop every pending edge (used when the screen changes). */
export function clearPressed(input) {
  input.pressed.clear();
}

/** The current movement direction, normalised, or null when no key is down. */
export function moveDirection(input) {
  let x = 0;
  let y = 0;
  if (input.move.left) x -= 1;
  if (input.move.right) x += 1;
  if (input.move.up) y -= 1;
  if (input.move.down) y += 1;
  if (x === 0 && y === 0) return null;
  const len = Math.hypot(x, y);
  return { x: x / len, y: y / len };
}
