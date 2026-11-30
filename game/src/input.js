// Embervale input: keyboard movement + mouse aim, click and build keys.
// One place owns every key and pointer so the loop never reads the DOM.
export function createInput(canvas) {
  const keys = new Set();
  const mouse = { x: 640, y: 360, worldX: 0, worldY: 0, clicked: false, down: false };
  const pressed = new Set(); // edge-triggered keys, consumed by the loop

  const keyMap = {
    KeyW: 'up', ArrowUp: 'up',
    KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
  };

  window.addEventListener('keydown', (e) => {
    if (e.repeat) return;
    const action = keyMap[e.code];
    if (action) keys.add(action);
    pressed.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => {
    const action = keyMap[e.code];
    if (action) keys.delete(action);
  });
  canvas.addEventListener('pointermove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('pointerdown', (e) => {
    mouse.down = true;
    mouse.clicked = true;
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  window.addEventListener('pointerup', () => { mouse.down = false; });

  return {
    keys,
    mouse,
    moveX() { return (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0); },
    moveY() { return (keys.has('down') ? 1 : 0) - (keys.has('up') ? 1 : 0); },
    consumeClick() { const c = mouse.clicked; mouse.clicked = false; return c; },
    consumeKey(code) { const hit = pressed.has(code); if (hit) pressed.delete(code); return hit; },
    clearPressed() { pressed.clear(); },
  };
}
