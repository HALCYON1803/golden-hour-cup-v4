// TIDE CURVE — world.js: the pitch in metres and the low camera behind the
// hero that turns it into a screen. World: x -34..34 across, y 0..105 from
// our goal line to theirs. The camera sits a few metres behind the hero and
// looks up the pitch, so the far goal, the stands and the floodlights all
// converge on one horizon — the Floodlit look, never a flat top-down disc.
import { PITCH } from './config.js';

export const VIEW = { width: 1280, height: 800, horizon: 218 };

/**
 * A camera that follows the hero. camY is the world y of the camera plane;
 * camX drifts toward the hero so the hero stays near the middle of the frame.
 */
export function makeCamera() {
  return { x: 0, y: 34, lookAhead: 12 };
}

/** Keep the camera a fixed distance behind the hero, eased, never off the pitch. */
export function followCamera(cam, heroX, heroY, dt) {
  const targetY = Math.max(2, Math.min(88, heroY - 20));
  const targetX = Math.max(-14, Math.min(14, heroX * 0.55));
  const k = 1 - Math.pow(0.02, dt);
  cam.y += (targetY - cam.y) * k;
  cam.x += (targetX - cam.x) * k;
}

/**
 * Project world (x, y) to screen. dy is metres ahead of the camera; t is how
 * far up the pitch it is (0 at the camera, 1 at the visible far edge). The
 * vertical squash (pow 0.55) and the scale falloff give real perspective:
 * near things are big and low, far things small and near the horizon.
 */
export function project(cam, x, y, out) {
  const dy = y - cam.y;
  const t = Math.max(0, Math.min(1, dy / 78));
  const lift = Math.pow(t, 0.55);
  const sy = VIEW.height * 0.985 - (VIEW.height * 0.985 - VIEW.horizon) * lift;
  const scale = 30 * Math.pow(1 - t, 1.15) + 3.2;
  const sx = VIEW.width / 2 + (x - cam.x) * scale;
  out.x = sx; out.y = sy; out.s = scale; out.t = t;
  return out;
}

/** Screen height in px of a standing player at world (x, y). Chibi players read big. */
export function playerHeightPx(cam, y) {
  const tmp = { x: 0, y: 0, s: 0, t: 0 };
  project(cam, 0, y, tmp);
  return Math.max(14, 1.78 * tmp.s * 2.05);
}

/** True when world (x, y) is inside the pitch (with a small margin). */
export function inPitch(x, y) {
  return x >= -PITCH.width / 2 - 2 && x <= PITCH.width / 2 + 2 && y >= -2 && y <= PITCH.length + 2;
}

/** Clamp a point to the pitch. */
export function clampToPitch(p) {
  p.x = Math.max(-PITCH.width / 2 + 1, Math.min(PITCH.width / 2 - 1, p.x));
  p.y = Math.max(1, Math.min(PITCH.length - 1, p.y));
  return p;
}

/** Distance in metres between two world points. */
export function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}
