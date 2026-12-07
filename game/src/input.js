// TIDE CURVE — input.js: keyboard and mouse, nothing else. WASD/arrows move,
// J or click passes, K or Space shoots, Shift sprints, P pauses, M mutes.
// The game reads this state once a frame; it never listens to the DOM itself.
export function makeInput(canvas) {
  const input = {
    up: false, down: false, left: false, right: false,
    sprint: false, pass: false, shoot: false,
    passPressed: false, shootPressed: false,
    mouseX: 0, mouseY: 0, mouseDown: false,
    pausePressed: false, mutePressed: false, anyKey: false,
  };
  const keys = {};
  const down = (e) => {
    keys[e.code] = true;
    input.anyKey = true;
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
    if (e.code === 'KeyJ' && !e.repeat) input.passPressed = true;
    if ((e.code === 'KeyK' || e.code === 'Space') && !e.repeat) input.shootPressed = true;
    if (e.code === 'KeyP' && !e.repeat) input.pausePressed = true;
    if (e.code === 'KeyM' && !e.repeat) input.mutePressed = true;
  };
  const up = (e) => { keys[e.code] = false; };
  window.addEventListener('keydown', down);
  window.addEventListener('keyup', up);
  canvas.addEventListener('pointermove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 800;
  });
  canvas.addEventListener('pointerdown', (e) => {
    input.mouseDown = true;
    const r = canvas.getBoundingClientRect();
    input.mouseX = ((e.clientX - r.left) / r.width) * 1280;
    input.mouseY = ((e.clientY - r.top) / r.height) * 800;
    input.shootPressed = true; // click shoots toward the pointer
  });
  window.addEventListener('pointerup', () => { input.mouseDown = false; });

  /** Refresh the held-key state. Call once per frame, before the game reads it. */
  input.poll = () => {
    input.up = !!(keys.KeyW || keys.ArrowUp);
    input.down = !!(keys.KeyS || keys.ArrowDown);
    input.left = !!(keys.KeyA || keys.ArrowLeft);
    input.right = !!(keys.KeyD || keys.ArrowRight);
    input.sprint = !!(keys.ShiftLeft || keys.ShiftRight);
    input.pass = !!keys.KeyJ;
    input.shoot = !!(keys.KeyK || keys.Space);
  };
  /** Clear edge-triggered presses after the game has read them. */
  input.clearEdges = () => {
    input.passPressed = false;
    input.shootPressed = false;
    input.pausePressed = false;
    input.mutePressed = false;
    input.anyKey = false;
  };
  return input;
}
