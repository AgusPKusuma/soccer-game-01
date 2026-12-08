// Keyboard and mouse state, gathered in one place. The rest of the game reads a plain
// intent object each step: a movement vector, sprint, and edge-triggered action flags.
// Keys: WASD or arrows move, Shift sprints, X or J passes / tackles, Space or K shoots
// (hold to charge), Q or L switches the controlled player, Enter starts and restarts.
// Mouse: the pointer aims; left click shoots toward it, right click passes toward it.

const MOVE_KEYS = {
  KeyW: [0, -1], ArrowUp: [0, -1],
  KeyS: [0, 1], ArrowDown: [0, 1],
  KeyA: [-1, 0], ArrowLeft: [-1, 0],
  KeyD: [1, 0], ArrowRight: [1, 0],
};

export function createInput(canvas, toWorld) {
  const held = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, inside: false, down: false };
  let mouseShot = false;
  let mousePass = false;

  addEventListener('keydown', (event) => {
    if (MOVE_KEYS[event.code] || ['Space', 'ShiftLeft', 'ShiftRight'].includes(event.code)) event.preventDefault();
    if (!event.repeat) pressed.add(event.code);
    held.add(event.code);
  });
  addEventListener('keyup', (event) => held.delete(event.code));
  addEventListener('blur', () => { held.clear(); mouse.down = false; });

  canvas.addEventListener('pointermove', (event) => {
    const point = toWorld(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const point = toWorld(event.clientX, event.clientY);
    mouse.x = point.x;
    mouse.y = point.y;
    mouse.inside = true;
    if (event.button === 0) { mouse.down = true; mouseShot = true; }
    if (event.button === 2) mousePass = true;
  });
  addEventListener('pointerup', (event) => { if (event.button === 0) mouse.down = false; });
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  const isHeld = (...codes) => codes.some((code) => held.has(code));
  const wasPressed = (...codes) => codes.some((code) => pressed.has(code));

  return {
    mouse,
    /** The intent for one simulation step. Reading it consumes the edge-triggered flags. */
    intent() {
      let moveX = 0;
      let moveY = 0;
      for (const code of held) {
        const vector = MOVE_KEYS[code];
        if (vector) { moveX += vector[0]; moveY += vector[1]; }
      }
      const length = Math.hypot(moveX, moveY);
      if (length > 0) { moveX /= length; moveY /= length; }
      const intent = {
        moveX,
        moveY,
        sprint: isHeld('ShiftLeft', 'ShiftRight'),
        pass: wasPressed('KeyX', 'KeyJ') || mousePass,
        tackle: wasPressed('KeyX', 'KeyJ'),
        shootHeld: isHeld('Space', 'KeyK') || mouse.down,
        shootTap: wasPressed('Space', 'KeyK') || mouseShot,
        switchPlayer: wasPressed('KeyQ', 'KeyL'),
        confirm: wasPressed('Enter', 'Space') || mouseShot,
        aimX: mouse.inside ? mouse.x : null,
        aimY: mouse.inside ? mouse.y : null,
      };
      pressed.clear();
      mouseShot = false;
      mousePass = false;
      return intent;
    },
  };
}
