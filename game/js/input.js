// Keyboard and mouse. Arrow keys or WASD walk (the most recent held direction wins, so turning a
// corner feels instant); other keys are actions. Mouse positions are mapped into the game's own
// 1280 x 800 canvas space whatever size the window is.

const DIRECTIONS = {
  ArrowUp: { x: 0, y: -1 },
  KeyW: { x: 0, y: -1 },
  ArrowDown: { x: 0, y: 1 },
  KeyS: { x: 0, y: 1 },
  ArrowLeft: { x: -1, y: 0 },
  KeyA: { x: -1, y: 0 },
  ArrowRight: { x: 1, y: 0 },
  KeyD: { x: 1, y: 0 },
};

export function directionFor(code) {
  return DIRECTIONS[code] ?? null;
}

export function createInput(canvas, size, handlers) {
  const held = [];

  const toCanvas = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * size.width,
      y: ((event.clientY - rect.top) / rect.height) * size.height,
    };
  };

  window.addEventListener('keydown', (event) => {
    const dir = directionFor(event.code);
    if (dir) {
      event.preventDefault();
      if (!held.includes(event.code)) held.push(event.code);
      if (!event.repeat) handlers.onDirection(dir);
      return;
    }
    if (['Space', 'Tab', 'Enter'].includes(event.code)) event.preventDefault();
    if (!event.repeat) handlers.onKey(event.code, event);
  });

  window.addEventListener('keyup', (event) => {
    const at = held.indexOf(event.code);
    if (at !== -1) held.splice(at, 1);
  });

  window.addEventListener('blur', () => {
    held.length = 0;
  });

  canvas.addEventListener('mousedown', (event) => {
    event.preventDefault();
    handlers.onClick({ ...toCanvas(event), button: event.button });
  });

  canvas.addEventListener('mousemove', (event) => handlers.onHover(toCanvas(event)));
  canvas.addEventListener('mouseleave', () => handlers.onHover(null));
  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  return {
    /** The direction of the most recently pressed key still held, or null. */
    heldDirection() {
      for (let i = held.length - 1; i >= 0; i -= 1) {
        const dir = DIRECTIONS[held[i]];
        if (dir) return dir;
      }
      return null;
    },
  };
}
