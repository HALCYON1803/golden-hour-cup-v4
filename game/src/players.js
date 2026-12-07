// TIDE CURVE — players.js: the eleven on the pitch. Positions and AI live
// here; drawing lives here too, because a player's look (kit, number, face,
// pose) is part of who they are. Chibi players: big heads, readable kits,
// long floodlit shadows, no standing statues — every pose leans into the play.
import { HOME, AWAY, HOME_PLAYERS, AWAY_PLAYERS } from './config.js';
import { clampToPitch, dist, project } from './world.js';

/** Build the two teams from config: each player is {team, num, name, pos, x, y, ...}. */
export function makeTeams() {
  const home = HOME_PLAYERS.map((p, i) => ({
    team: 0, ...p, vx: 0, vy: 0, skin: HOME.skin[i % HOME.skin.length],
    homeX: p.x, homeY: p.y, speed: p.hero ? 7.6 : 6.4, facing: 1, runPhase: Math.random() * 6,
    dive: 0, diveDir: 0, celebrate: 0, hasBall: false,
  }));
  const away = AWAY_PLAYERS.map((p, i) => ({
    team: 1, ...p, vx: 0, vy: 0, skin: AWAY.skin[(i + 2) % AWAY.skin.length],
    homeX: p.x, homeY: p.y, speed: p.pos === 'GK' ? 5.2 : 6.2, facing: -1, runPhase: Math.random() * 6,
    dive: 0, diveDir: 0, celebrate: 0, hasBall: false,
  }));
  return { home, away };
}

export function heroOf(teams) {
  return teams.home.find((p) => p.hero);
}

export function keeperOf(teams, team) {
  return (team === 0 ? teams.home : teams.away).find((p) => p.pos === 'GK');
}

export function allPlayers(teams) {
  return [...teams.home, ...teams.away];
}

/** Move a player toward (tx, ty) at most `speed` m/s. Returns true when arrived. */
export function moveToward(p, tx, ty, speed, dt) {
  const d = dist(p.x, p.y, tx, ty);
  if (d < 0.05) { p.vx = 0; p.vy = 0; return true; }
  const step = Math.min(d, speed * dt);
  p.vx = ((tx - p.x) / d) * speed;
  p.vy = ((ty - p.y) / d) * speed;
  p.x += ((tx - p.x) / d) * step;
  p.y += ((ty - p.y) / d) * step;
  p.facing = tx >= p.x ? 1 : -1;
  p.runPhase += dt * 9;
  return d - step < 0.05;
}

/** The ball carrier dribbles: the ball sits a step ahead of their feet. */
export function dribbleSpot(p) {
  return { x: p.x + p.facing * 0.55, y: p.y + 0.75 };
}

/**
 * Team shape: everyone drifts to a home spot that slides with the ball, so
 * the pitch is never empty and a pass always has a target. Attackers push up
 * when their team has the ball; defenders drop when they do not.
 */
export function shapeTarget(p, ballX, ballY, hasBall) {
  const dir = p.team === 0 ? 1 : -1; // home attacks +y, away attacks -y
  if (p.pos === 'GK') {
    return { x: Math.max(-3, Math.min(3, ballX * 0.25)), y: p.team === 0 ? 4 : 101 };
  }
  if (hasBall) {
    // Attacking shape: everyone runs AHEAD of the ball in a band, spread by
    // their home position, so a pass always has a lane forward — never a
    // wall of teammates standing behind the carrier.
    const off = Math.max(4, Math.min(14, Math.abs(p.homeY - 52) * 0.5));
    return {
      x: p.homeX * 1.1 + ballX * 0.25,
      y: ballY + dir * (10 + off),
    };
  }
  // Defending shape: drop toward our own goal and slide with the ball.
  const tx = p.homeX + ballX * 0.22;
  const ty = p.homeY - dir * 7 + (ballY - 52) * 0.28;
  return { x: tx, y: ty };
}

/** Nearest player of a team to a point. */
export function nearestTo(players, x, y) {
  let best = null; let bestD = Infinity;
  for (const p of players) {
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) { bestD = d; best = p; }
  }
  return { player: best, dist: bestD };
}

/** Reset everyone to kickoff spots after a goal. */
export function resetPositions(teams, kickoffTeam) {
  for (const p of allPlayers(teams)) {
    p.x = p.homeX; p.y = p.homeY; p.vx = 0; p.vy = 0;
    p.dive = 0; p.celebrate = 0; p.hasBall = false;
  }
  const taker = kickoffTeam === 0 ? heroOf(teams) : teams.away.find((p) => p.num === 9);
  taker.x = 0; taker.y = kickoffTeam === 0 ? 50 : 55;
}

/** A keeper dive: fling sideways, arms out, for `dur` seconds. */
export function startDive(keeper, dir, dur) {
  keeper.dive = dur; keeper.diveDir = dir;
}

// ---- drawing ----

/** Long floodlit shadow: light comes from the stands, so shadows stretch down-pitch. */
function drawShadow(ctx, sx, sy, w, h, alpha) {
  ctx.save();
  ctx.fillStyle = `rgba(6, 20, 12, ${alpha})`;
  ctx.beginPath();
  ctx.ellipse(sx + w * 0.35, sy + 2, w * 0.62, h * 0.16, 0.12, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/**
 * One chibi player. Big head (a third of the body), kit with number, face with
 * eyes and a mouth that changes with the moment (shout on a goal, grit on a
 * sprint, worry on a dive), legs mid-stride. Drawn from behind-ish for the
 * hero (we see his number 10), face-on for the keeper diving at us.
 */
export function drawPlayer(ctx, cam, p, opts = {}) {
  const pt = { x: 0, y: 0, s: 0, t: 0 };
  project(cam, p.x, p.y, pt);
  const H = Math.max(16, 1.78 * pt.s * 2.05 * (opts.scale || 1));
  const W = H * 0.52;
  const footY = pt.y;
  const topY = footY - H;
  const team = p.team === 0 ? HOME : AWAY;
  const diving = p.dive > 0;
  const celebrating = p.celebrate > 0;
  const running = Math.hypot(p.vx, p.vy) > 0.6;

  drawShadow(ctx, pt.x, footY, W, H, 0.34);
  ctx.save();
  ctx.translate(pt.x, footY);
  if (diving) {
    // Horizontal dive: body flat, arms stretched toward the ball.
    ctx.rotate(p.diveDir * 1.15);
    ctx.translate(0, -H * 0.32);
  } else if (celebrating) {
    ctx.rotate(Math.sin(p.celebrate * 9) * 0.06);
  } else if (running) {
    ctx.rotate(Math.sin(p.runPhase) * 0.05);
  }

  const legSwing = running ? Math.sin(p.runPhase) * H * 0.09 : 0;
  const skin = p.skin;
  // Legs: socks + boots, mid-stride.
  ctx.strokeStyle = team.socks; ctx.lineWidth = Math.max(2, H * 0.075); ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(-W * 0.1, -H * 0.34); ctx.lineTo(-W * 0.16 + legSwing, -H * 0.02); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(W * 0.1, -H * 0.34); ctx.lineTo(W * 0.16 - legSwing, -H * 0.02); ctx.stroke();
  ctx.fillStyle = '#111827';
  ctx.beginPath(); ctx.ellipse(-W * 0.16 + legSwing, -H * 0.015, W * 0.13, H * 0.035, 0, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.ellipse(W * 0.16 - legSwing, -H * 0.015, W * 0.13, H * 0.035, 0, 0, Math.PI * 2); ctx.fill();
  // Shorts.
  ctx.fillStyle = team.shorts;
  ctx.fillRect(-W * 0.24, -H * 0.48, W * 0.48, H * 0.16);
  // Shirt, with a darker side for depth and the number on the back.
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.moveTo(-W * 0.3, -H * 0.46); ctx.lineTo(W * 0.3, -H * 0.46);
  ctx.lineTo(W * 0.24, -H * 0.82); ctx.lineTo(-W * 0.24, -H * 0.82);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = team.shirtDark;
  ctx.fillRect(W * 0.08, -H * 0.82, W * 0.16, H * 0.36);
  ctx.fillStyle = team.trim;
  ctx.fillRect(-W * 0.3, -H * 0.5, W * 0.6, H * 0.03);
  // Arms: pumping when running, up when celebrating, stretched when diving.
  ctx.strokeStyle = team.shirt; ctx.lineWidth = Math.max(2, H * 0.06);
  const armSwing = running ? Math.sin(p.runPhase) * H * 0.12 : 0;
  if (celebrating) {
    ctx.beginPath(); ctx.moveTo(-W * 0.26, -H * 0.78); ctx.lineTo(-W * 0.42, -H * 1.02); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.26, -H * 0.78); ctx.lineTo(W * 0.42, -H * 1.02); ctx.stroke();
  } else if (diving) {
    ctx.beginPath(); ctx.moveTo(-W * 0.26, -H * 0.78); ctx.lineTo(-W * 0.62, -H * 0.86); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.26, -H * 0.78); ctx.lineTo(W * 0.62, -H * 0.86); ctx.stroke();
  } else {
    ctx.beginPath(); ctx.moveTo(-W * 0.26, -H * 0.78); ctx.lineTo(-W * 0.34 - armSwing, -H * 0.5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(W * 0.26, -H * 0.78); ctx.lineTo(W * 0.34 + armSwing, -H * 0.5); ctx.stroke();
  }
  // Head: big, skin, hair, headband for the hero, face with expression.
  const headR = H * 0.17;
  const headY = -H * 0.86;
  ctx.fillStyle = skin;
  ctx.beginPath(); ctx.arc(0, headY, headR, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = p.hero ? '#1f2937' : '#3f2d20';
  ctx.beginPath(); ctx.arc(0, headY - headR * 0.28, headR * 0.96, Math.PI * 1.02, Math.PI * 1.98); ctx.fill();
  if (p.hero) {
    ctx.fillStyle = HOME.trim;
    ctx.fillRect(-headR * 0.95, headY - headR * 0.42, headR * 1.9, headR * 0.3);
  }
  // Eyes + mouth: shout (goal), grit (sprint), wide (dive).
  ctx.fillStyle = '#111827';
  const eyeDX = headR * 0.36, eyeDY = headY - headR * 0.05;
  ctx.beginPath(); ctx.arc(-eyeDX, eyeDY, headR * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.beginPath(); ctx.arc(eyeDX, eyeDY, headR * 0.11, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#7c2d12'; ctx.lineWidth = Math.max(1.2, headR * 0.09); ctx.lineCap = 'round';
  ctx.beginPath();
  if (celebrating) ctx.arc(0, headY + headR * 0.28, headR * 0.32, 0.15 * Math.PI, 0.85 * Math.PI);
  else if (diving) { ctx.moveTo(-headR * 0.3, headY + headR * 0.5); ctx.lineTo(headR * 0.3, headY + headR * 0.5); }
  else ctx.arc(0, headY + headR * 0.42, headR * 0.3, 0.2 * Math.PI, 0.8 * Math.PI);
  ctx.stroke();
  // Number on the back, big and readable.
  if (H > 26) {
    ctx.fillStyle = '#ffffff';
    ctx.font = `900 ${Math.round(H * 0.2)}px Arial, sans-serif`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(String(p.num), 0, -H * 0.64);
  }
  ctx.restore();
  return { x: pt.x, y: topY, w: W, h: H };
}
