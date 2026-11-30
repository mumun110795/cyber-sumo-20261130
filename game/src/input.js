// Keyboard state for both players plus menu keys. Tracks held keys and one-frame
// "pressed" edges; the main loop clears the edges at the end of every frame.

const GAME_CODES = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH',
  'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'KeyK', 'KeyL', 'KeyM',
  'Enter', 'Escape', 'Tab', 'Digit1', 'Digit2', 'Space',
]);

export function nowSec() {
  return performance.now() / 1000;
}

export function createInput() {
  const held = new Set();
  const edges = new Set();

  window.addEventListener('keydown', (e) => {
    if (GAME_CODES.has(e.code)) e.preventDefault();
    if (!e.repeat) edges.add(e.code);
    held.add(e.code);
  });
  window.addEventListener('keyup', (e) => {
    held.delete(e.code);
  });
  window.addEventListener('blur', () => {
    held.clear();
  });

  const down = (code) => held.has(code);
  const hit = (code) => edges.has(code);
  const axis = (neg, pos) => (down(pos) ? 1 : 0) - (down(neg) ? 1 : 0);

  return {
    down,
    hit,
    // Class-select / menu keys.
    menuLeft: (p) => hit(p === 0 ? 'KeyA' : 'ArrowLeft'),
    menuRight: (p) => hit(p === 0 ? 'KeyD' : 'ArrowRight'),
    menuConfirm: (p) => hit(p === 0 ? 'KeyF' : 'KeyK'),
    startPressed: () => hit('Enter'),
    backPressed: () => hit('Escape'),
    // Per-player fight controls as camera axes: x = screen right, f = away from camera.
    axes: (p) => (p === 0
      ? { x: axis('KeyA', 'KeyD'), f: axis('KeyS', 'KeyW') }
      : { x: axis('ArrowLeft', 'ArrowRight'), f: axis('ArrowDown', 'ArrowUp') }),
    jabPressed: (p) => hit(p === 0 ? 'KeyF' : 'KeyK'),
    slamPressed: (p) => hit(p === 0 ? 'KeyG' : 'KeyL'),
    shieldHeld: (p) => down(p === 0 ? 'KeyH' : 'KeyM'),
    endFrame: () => edges.clear(),
  };
}
