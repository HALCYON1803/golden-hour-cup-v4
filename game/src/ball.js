// TIDE CURVE — ball.js: the ball. Ground roll, a shot that rises on an arc,
// and the Tide Curve: a bending shot gets a sideways push that grows as it
// flies, so it curls around the keeper instead of straight at him. The trail
// is the ball's memory — a fast ball reads at speed.
import { project } from './world.js';
import { dribbleSpot } from './players.js';

export function makeBall() {
  return {
    x: 0, y: 52.5, z: 0, vx: 0, vy: 0, vz: 0,
    owner: null, // the player dribbling it, or null when loose
    curve: 0, // sideways acceleration while a curve shot flies
    curveAge: 0,
    trail: [], // screen-space crumbs, newest first
    spin: 0,
  };
}

/** Place the ball at a kickoff spot. */
export function placeBall(ball, x, y) {
  ball.x = x; ball.y = y; ball.z = 0;
  ball.vx = 0; ball.vy = 0; ball.vz = 0;
  ball.owner = null; ball.curve = 0; ball.curveAge = 0; ball.trail = [];
}

/**
 * Kick the ball toward (tx, ty) at `speed` m/s, rising to `height` metres.
 * `curve` bends it sideways (negative = left, positive = right) while it flies.
 */
export function kick(ball, tx, ty, speed, height, curve) {
  const dx = tx - ball.x; const dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  ball.vx = (dx / d) * speed;
  ball.vy = (dy / d) * speed;
  ball.vz = height > 0 ? 2.4 * Math.sqrt(height) : 0;
  ball.z = 0.05;
  ball.owner = null;
  ball.curve = curve || 0;
  ball.curveAge = 0;
}

/** Step the ball: roll, fly, fall, bend, slow down. `skid` is the rain twist:
 * on wet grass the ball keeps its pace instead of dying on the ground. */
export function stepBall(ball, dt, skid) {
  if (ball.owner) {
    const spot = dribbleSpot(ball.owner);
    ball.x = spot.x; ball.y = spot.y; ball.z = 0;
    ball.vx = 0; ball.vy = 0; ball.vz = 0;
    return;
  }
  if (ball.curve !== 0 && ball.curveAge < 1.4) {
    // Bend grows with flight: a banana, not a straight line. The total curl
    // is about a metre over a full flight — enough to go around the keeper,
    // never enough to bend out of the stadium.
    const side = ball.curveAge / 1.4;
    const px = -ball.vy; const py = ball.vx;
    const pl = Math.hypot(px, py) || 1;
    ball.vx += (px / pl) * ball.curve * side * dt * 1.5;
    ball.vy += (py / pl) * ball.curve * side * dt * 1.5;
    ball.curveAge += dt;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 9.8 * dt * 1.6; // gravity, arcade-steep so shots drop into the net
  if (ball.z <= 0) { ball.z = 0; if (ball.vz < 0) ball.vz = 0; }
  const drag = ball.z > 0 ? 0.12 : (skid ? 0.32 : 0.85); // ground friction bites harder; rain lets it skid
  ball.vx *= Math.max(0, 1 - drag * dt);
  ball.vy *= Math.max(0, 1 - drag * dt);
  if (Math.abs(ball.vx) < 0.05) ball.vx = 0;
  if (Math.abs(ball.vy) < 0.05) ball.vy = 0;
  ball.spin += dt * (Math.abs(ball.vx) + Math.abs(ball.vy)) * 0.6;
}

/** Ball speed in m/s. */
export function ballSpeed(ball) {
  return Math.hypot(ball.vx, ball.vy);
}

/** Draw the ball with its shadow and a dotted trail when it flies. */
export function drawBall(ctx, cam, ball, rain) {
  const pt = { x: 0, y: 0, s: 0, t: 0 };
  project(cam, ball.x, ball.y, pt);
  const liftPx = ball.z * pt.s * 1.4;
  const r = Math.max(3.5, 0.22 * pt.s * 2.05 * 0.9);
  const speed = ballSpeed(ball);

  // Trail: a fading ribbon behind a fast or curving ball, so the bend reads.
  if (speed > 6 && ball.trail.length > 1) {
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < ball.trail.length - 1; i += 1) {
      const a = ball.trail[i]; const b = ball.trail[i + 1];
      const fade = 1 - i / ball.trail.length;
      ctx.strokeStyle = `rgba(255,255,255,${(0.75 * fade).toFixed(2)})`;
      ctx.lineWidth = Math.max(1.5, r * 1.25 * fade);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }
    ctx.restore();
  }
  // Shadow on the grass (stays on the ground even when the ball flies).
  ctx.save();
  ctx.fillStyle = 'rgba(6, 20, 12, 0.4)';
  ctx.beginPath();
  ctx.ellipse(pt.x + r * 0.4, pt.y + 1, r * 1.15, r * 0.32, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
  // The ball: white with pentagon patches, spinning.
  const bx = pt.x; const by = pt.y - liftPx;
  ctx.save();
  ctx.fillStyle = '#f8fafc';
  ctx.beginPath(); ctx.arc(bx, by, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#1f2937'; ctx.lineWidth = Math.max(1, r * 0.12);
  ctx.stroke();
  ctx.fillStyle = '#1f2937';
  const rot = ball.spin;
  for (let i = 0; i < 5; i += 1) {
    const a = rot + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(bx + Math.cos(a) * r * 0.55, by + Math.sin(a) * r * 0.55, r * 0.22, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  // Remember this frame's spot for the trail.
  ball.trail.unshift({ x: bx, y: by });
  if (ball.trail.length > 14) ball.trail.pop();
  if (speed <= 6) ball.trail.length = 0;
}
