// Pocket Cup Soccer — input: keyboard state plus the menu buttons' clicks.
// The game reads this, never the DOM events directly.

const KEYS = {
  up: ['ArrowUp', 'KeyW'],
  down: ['ArrowDown', 'KeyS'],
  left: ['ArrowLeft', 'KeyA'],
  right: ['ArrowRight', 'KeyD'],
  shoot: ['Space'],
  pass: ['KeyX', 'KeyJ'],
  sprint: ['ShiftLeft', 'ShiftRight'],
  switchPlayer: ['KeyQ', 'KeyE', 'Tab'],
  confirm: ['Enter'],
};

const held = new Set();
const pressed = new Set(); // keys pressed since the last frame was read

function keyName(e) {
  return e.code;
}

export function installInput(canvas) {
  window.addEventListener('keydown', (e) => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) {
      e.preventDefault();
    }
    if (!e.repeat) pressed.add(keyName(e));
    held.add(keyName(e));
  });
  window.addEventListener('keyup', (e) => held.delete(keyName(e)));
  window.addEventListener('blur', () => {
    held.clear();
    pressed.clear();
  });
  // Mouse: clicking the canvas counts as confirm (start / restart).
  canvas.addEventListener('mousedown', () => pressed.add('MouseClick'));
}

/** True while any key of the named action is held down. */
export function actionHeld(action) {
  return KEYS[action].some((k) => held.has(k));
}

/** True if any key of the named action was pressed since the last endFrame(). */
export function actionPressed(action) {
  return KEYS[action].some((k) => pressed.has(k));
}

/** The movement vector from the held direction keys, normalised. */
export function moveVector() {
  let x = 0;
  let y = 0;
  if (actionHeld('left')) x -= 1;
  if (actionHeld('right')) x += 1;
  if (actionHeld('up')) y -= 1;
  if (actionHeld('down')) y += 1;
  if (x !== 0 && y !== 0) {
    const inv = 1 / Math.hypot(x, y);
    x *= inv;
    y *= inv;
  }
  return { x, y };
}

/** Call once per frame, after the game has read the presses. */
export function endFrame() {
  pressed.clear();
}
