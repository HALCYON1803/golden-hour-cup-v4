// TIDE CURVE — render.js (1/2): the world the camera sees. Sky, floodlights,
// stands full of people, haze, the striped pitch with mud and chalk, the
// goal with a real net, rain. Three depth layers everywhere: the crowd and
// lights behind, the pitch in the middle, the players in front.
import { VIEW, project } from './world.js';
import {
  GAME_TITLE, GAME_SUBTITLE, LEAGUE, MATCHDAY, STADIUM, AD_BOARDS,
  HOME, AWAY, RULE_LINE, PITCH,
} from './config.js';
import { mulberry32, pick } from './random.js';
import { drawPlayer } from './players.js';
import { drawBall } from './ball.js';
import {
  clockText, halfText, possession, heroRating,
  PHASE_TITLE, PHASE_FULLTIME, PHASE_GOAL,
} from './match.js';

const CROWD_COLORS = ['#f87171', '#fbbf24', '#34d399', '#60a5fa', '#f472b6', '#e2e8f0', '#fb923c', '#a78bfa', '#facc15', '#2dd4bf'];
const SKIN_DOTS = ['#f2c89b', '#e8b07e', '#c98d5f', '#8d5a3b'];

/** Seeded crowd: the same faces in the same seats on every run. */
function makeCrowd(seed) {
  const rng = mulberry32(seed);
  const dots = [];
  // Far stand: rows behind the goal.
  for (let i = 0; i < 1500; i += 1) {
    const row = Math.floor(rng() * 9);
    dots.push({
      x: 40 + rng() * 1200,
      y: 58 + row * 16 + rng() * 8,
      r: 2.4 + rng() * 2.2,
      c: pick(rng, CROWD_COLORS),
      skin: pick(rng, SKIN_DOTS),
    });
  }
  // Side stands: dots left and right of the pitch edges, in rows that follow
  // the stand's slope, so they read as tiers of people, not confetti.
  for (let row = 0; row < 22; row += 1) {
    const y = 252 + row * 25;
    const edge = 490 - 1.753 * (y - 230); // left pitch edge at this height
    const rightEdge = 790 + 1.753 * (y - 230);
    const n = 16 + Math.floor(rng() * 8);
    for (let i = 0; i < n; i += 1) {
      const left = rng() < 0.5;
      const span = left ? Math.max(12, edge - 18) : Math.max(12, 1280 - rightEdge - 18);
      const x = left ? 8 + rng() * span : rightEdge + 18 + rng() * span;
      dots.push({ x, y: y + rng() * 8, r: 2.6 + rng() * 2.2, c: pick(rng, CROWD_COLORS), skin: pick(rng, SKIN_DOTS) });
    }
  }
  return dots;
}

let crowdCache = null;
function crowd(seed) {
  if (!crowdCache) crowdCache = makeCrowd(seed);
  return crowdCache;
}

/** Seeded mud: worn grass near the centre and the goalmouths. */
function makeMud(seed) {
  const rng = mulberry32(seed + 99);
  const spots = [];
  for (let i = 0; i < 150; i += 1) {
    const zone = rng();
    let x; let y;
    if (zone < 0.45) { x = (rng() - 0.5) * 22; y = 46 + rng() * 13; } // centre wear
    else if (zone < 0.75) { x = (rng() - 0.5) * 16; y = 96 + rng() * 9; } // far goalmouth
    else { x = (rng() - 0.5) * 60; y = 8 + rng() * 90; } // scattered studs
    spots.push({ x, y, r: 0.3 + rng() * 0.7, a: 0.07 + rng() * 0.11 });
  }
  return spots;
}
let mudCache = null;
function mud(seed) {
  if (!mudCache) mudCache = makeMud(seed);
  return mudCache;
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/** Dusk sky, stars, and the sea-glow on the horizon. */
function drawSky(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 0, 260);
  g.addColorStop(0, '#0b1026');
  g.addColorStop(0.55, '#1b2a52');
  g.addColorStop(0.85, '#7c4a2d');
  g.addColorStop(1, '#c97e4a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW.width, 260);
  // Stars, brighter higher up.
  const rng = mulberry32(42);
  for (let i = 0; i < 90; i += 1) {
    const x = rng() * VIEW.width; const y = rng() * 150;
    const a = 0.25 + rng() * 0.6;
    ctx.fillStyle = `rgba(255,255,255,${a.toFixed(2)})`;
    ctx.fillRect(x, y, 1.6, 1.6);
  }
  // Low sun glow over the sea, behind the far stand.
  const glow = ctx.createRadialGradient(640, 235, 10, 640, 235, 320);
  glow.addColorStop(0, 'rgba(251,191,36,0.5)');
  glow.addColorStop(1, 'rgba(251,191,36,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(280, 0, 720, 260);
}

/** Floodlight towers: masts, lamp heads, glow, and cones of light + haze. */
function drawFloodlights(ctx) {
  const towers = [
    { x: 96, y: 44, w: 150 }, { x: 1184, y: 44, w: 150 },
    { x: 210, y: 120, w: 110 }, { x: 1070, y: 120, w: 110 },
  ];
  for (const t of towers) {
    const glow = ctx.createRadialGradient(t.x, t.y, 4, t.x, t.y, 130);
    glow.addColorStop(0, 'rgba(255,244,200,0.85)');
    glow.addColorStop(0.25, 'rgba(255,244,200,0.28)');
    glow.addColorStop(1, 'rgba(255,244,200,0)');
    ctx.fillStyle = glow;
    ctx.fillRect(t.x - 130, t.y - 130, 260, 260);
    // Light cone down to the pitch.
    ctx.fillStyle = 'rgba(255,246,210,0.07)';
    ctx.beginPath();
    ctx.moveTo(t.x - t.w / 2, t.y + 8);
    ctx.lineTo(t.x + t.w / 2, t.y + 8);
    ctx.lineTo(t.x + 260, 560);
    ctx.lineTo(t.x - 260, 560);
    ctx.closePath();
    ctx.fill();
    // Mast + lamp head.
    ctx.fillStyle = '#1f2937';
    ctx.fillRect(t.x - 3, t.y + 6, 6, 120);
    ctx.fillStyle = '#111827';
    ctx.fillRect(t.x - t.w / 2, t.y - 12, t.w, 18);
    ctx.fillStyle = '#fef9c3';
    for (let i = 0; i < 6; i += 1) {
      ctx.fillRect(t.x - t.w / 2 + 8 + i * ((t.w - 16) / 6), t.y - 8, (t.w - 16) / 6 - 6, 10);
    }
  }
  // Haze hanging over the stands.
  const haze = ctx.createLinearGradient(0, 180, 0, 300);
  haze.addColorStop(0, 'rgba(226,232,240,0.10)');
  haze.addColorStop(1, 'rgba(226,232,240,0)');
  ctx.fillStyle = haze;
  ctx.fillRect(0, 180, VIEW.width, 120);
}

/** The far stand (behind the goal) and the two side stands, full of people. */
function drawStands(ctx, seed) {
  // Far stand body.
  const g = ctx.createLinearGradient(0, 40, 0, 232);
  g.addColorStop(0, '#1e293b');
  g.addColorStop(1, '#334155');
  ctx.fillStyle = g;
  ctx.fillRect(0, 40, VIEW.width, 192);
  // Roof line + stand tiers.
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 40, VIEW.width, 10);
  ctx.fillStyle = 'rgba(255,255,255,0.08)';
  for (let r = 0; r < 9; r += 1) ctx.fillRect(0, 56 + r * 16 + 12, VIEW.width, 2);
  // Side stands: dark wedges left and right of the pitch.
  ctx.fillStyle = '#1c2b45';
  ctx.beginPath();
  ctx.moveTo(0, 150); ctx.lineTo(496, 226); ctx.lineTo(-420, 800); ctx.lineTo(0, 800);
  ctx.closePath(); ctx.fill();
  ctx.beginPath();
  ctx.moveTo(1280, 150); ctx.lineTo(784, 226); ctx.lineTo(1700, 800); ctx.lineTo(1280, 800);
  ctx.closePath(); ctx.fill();
  // The crowd itself.
  for (const d of crowd(seed)) {
    ctx.fillStyle = d.c;
    ctx.beginPath(); ctx.arc(d.x, d.y, d.r, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = d.skin;
    ctx.beginPath(); ctx.arc(d.x, d.y - d.r * 0.9, d.r * 0.62, 0, Math.PI * 2); ctx.fill();
  }
  // Ad boards under the far stand.
  const brands = AD_BOARDS;
  const bw = VIEW.width / brands.length;
  const boardColors = ['#0f766e', '#b3352b', '#1e3a5f', '#7c2d12', '#065f46', '#92400e'];
  for (let i = 0; i < brands.length; i += 1) {
    ctx.fillStyle = boardColors[i % boardColors.length];
    ctx.fillRect(i * bw, 214, bw - 2, 22);
    ctx.fillStyle = '#ffffff';
    ctx.font = '900 13px Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillText(brands[i], i * bw + bw / 2, 225);
  }
}

/** The striped pitch in perspective, with chalk, mud, wear and wet shine. */
function drawPitch(ctx, cam, rain, seed) {
  const pt = { x: 0, y: 0, s: 0, t: 0 };
  const corner = (x, y) => { project(cam, x, y, pt); return { x: pt.x, y: pt.y }; };
  // Mow stripes: horizontal bands across the pitch, alternating greens.
  const stripe = 7;
  for (let y = -4; y < PITCH.length; y += stripe) {
    const y0 = Math.max(-4, y); const y1 = Math.min(PITCH.length, y + stripe);
    const a = corner(-PITCH.width / 2, y0); const b = corner(PITCH.width / 2, y0);
    const c = corner(PITCH.width / 2, y1); const d = corner(-PITCH.width / 2, y1);
    ctx.fillStyle = (Math.floor(y / stripe) % 2 === 0) ? '#35a047' : '#2c8f3e';
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
  // Chalk lines.
  ctx.strokeStyle = 'rgba(255,255,255,0.92)';
  ctx.lineWidth = 2;
  const line = (pts) => {
    ctx.beginPath();
    pts.forEach(([x, y], i) => {
      project(cam, x, y, pt);
      if (i === 0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    });
    ctx.stroke();
  };
  const arc = (cx, cy, r, a0, a1) => {
    ctx.beginPath();
    for (let a = a0; a <= a1; a += 0.12) {
      // True world circle: the projection alone supplies the perspective
      // squash, so the centre circle reads as a circle on grass, not a wire.
      project(cam, cx + Math.cos(a) * r, cy + Math.sin(a) * r, pt);
      if (a === a0) ctx.moveTo(pt.x, pt.y); else ctx.lineTo(pt.x, pt.y);
    }
    ctx.stroke();
  };
  // Touchlines + goal lines.
  line([[-34, 0], [34, 0]]);
  line([[-34, 105], [34, 105]]);
  line([[-34, 0], [-34, 105]]);
  line([[34, 0], [34, 105]]);
  // Halfway line + centre circle + spot.
  line([[-34, 52.5], [34, 52.5]]);
  arc(0, 52.5, 9.15, 0, Math.PI * 2);
  project(cam, 0, 52.5, pt);
  ctx.fillStyle = '#ffffff';
  ctx.beginPath(); ctx.arc(pt.x, pt.y, 3, 0, Math.PI * 2); ctx.fill();
  // Penalty boxes (far + near), six-yard boxes, spots, arcs.
  for (const dir of [1, -1]) {
    const gy = dir === 1 ? 105 : 0;
    const inY = dir === 1 ? -1 : 1;
    line([[-20.16, gy], [20.16, gy]]);
    line([[-20.16, gy], [-20.16, gy + inY * 16.5]]);
    line([[20.16, gy], [20.16, gy + inY * 16.5]]);
    line([[-20.16, gy + inY * 16.5], [20.16, gy + inY * 16.5]]);
    line([[-9.16, gy], [9.16, gy]]);
    line([[-9.16, gy], [-9.16, gy + inY * 5.5]]);
    line([[9.16, gy], [9.16, gy + inY * 5.5]]);
    line([[-9.16, gy + inY * 5.5], [9.16, gy + inY * 5.5]]);
    project(cam, 0, gy + inY * 11, pt);
    ctx.fillStyle = '#ffffff';
    ctx.beginPath(); ctx.arc(pt.x, pt.y, 2.5, 0, Math.PI * 2); ctx.fill();
    arc(0, gy + inY * 11, 9.15, dir === 1 ? Math.PI * 1.15 : Math.PI * 0.15, dir === 1 ? Math.PI * 1.85 : Math.PI * 0.85);
  }
  // Mud + stud wear.
  for (const s of mud(seed)) {
    project(cam, s.x, s.y, pt);
    ctx.fillStyle = `rgba(101, 67, 33, ${s.a.toFixed(2)})`;
    ctx.beginPath(); ctx.ellipse(pt.x, pt.y, s.r * pt.s * 0.5, s.r * pt.s * 0.22, 0, 0, Math.PI * 2); ctx.fill();
  }
  // Wet shine after the rain comes.
  if (rain) {
    const g = ctx.createLinearGradient(0, 220, 0, 800);
    g.addColorStop(0, 'rgba(190,220,255,0.10)');
    g.addColorStop(1, 'rgba(190,220,255,0.02)');
    ctx.fillStyle = g;
    const a = corner(-34, 0); const b = corner(34, 0);
    const c = corner(34, 105); const d = corner(-34, 105);
    ctx.beginPath();
    ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.lineTo(c.x, c.y); ctx.lineTo(d.x, d.y);
    ctx.closePath(); ctx.fill();
  }
}

/** The far goal: posts, crossbar, and a net with a real mesh. */
function drawGoal(ctx, cam) {
  const pt = { x: 0, y: 0, s: 0, t: 0 };
  project(cam, -3.66, 105, pt);
  const left = { x: pt.x, y: pt.y, s: pt.s };
  project(cam, 3.66, 105, pt);
  const right = { x: pt.x, y: pt.y, s: pt.s };
  const postH = 2.44 * left.s * 2.05;
  // Net: a shallow box behind the line, mesh lines fading with depth.
  ctx.save();
  ctx.strokeStyle = 'rgba(255,255,255,0.55)';
  ctx.lineWidth = 1;
  const depth = 14;
  for (let i = 0; i <= 8; i += 1) {
    const x = left.x + ((right.x - left.x) * i) / 8;
    ctx.beginPath(); ctx.moveTo(x, left.y); ctx.lineTo(x - depth, left.y - postH * 0.28); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(x, left.y - postH); ctx.lineTo(x - depth, left.y - postH * 1.28); ctx.stroke();
  }
  for (let j = 0; j <= 4; j += 1) {
    const y = left.y - (postH * j) / 4;
    ctx.beginPath(); ctx.moveTo(left.x, y); ctx.lineTo(right.x, y); ctx.stroke();
  }
  // Net back panel.
  ctx.fillStyle = 'rgba(255,255,255,0.05)';
  ctx.beginPath();
  ctx.moveTo(left.x - depth, left.y - postH * 0.28);
  ctx.lineTo(right.x - depth, left.y - postH * 0.28);
  ctx.lineTo(right.x - depth, left.y - postH * 1.28);
  ctx.lineTo(left.x - depth, left.y - postH * 1.28);
  ctx.closePath(); ctx.fill();
  // Posts + crossbar, thick and white.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = Math.max(3, left.s * 0.28);
  ctx.lineCap = 'round';
  ctx.beginPath(); ctx.moveTo(left.x, left.y); ctx.lineTo(left.x, left.y - postH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(right.x, right.y); ctx.lineTo(right.x, right.y - postH); ctx.stroke();
  ctx.beginPath(); ctx.moveTo(left.x, left.y - postH); ctx.lineTo(right.x, right.y - postH); ctx.stroke();
  ctx.restore();
}

/** Rain: slanted streaks and splashes on the wet grass. */
function drawRain(ctx, time, seed) {
  const rng = mulberry32(seed + 7);
  ctx.save();
  ctx.strokeStyle = 'rgba(200,220,255,0.4)';
  ctx.lineWidth = 1.2;
  const fall = (time * 520) % 800;
  for (let i = 0; i < 110; i += 1) {
    const x = rng() * 1280;
    const y = (rng() * 800 + fall) % 800;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 7, y + 16);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(200,220,255,0.3)';
  for (let i = 0; i < 26; i += 1) {
    const x = rng() * 1280; const y = 300 + rng() * 480;
    const r = 2 + ((time * 30 + i * 13) % 8);
    ctx.beginPath(); ctx.ellipse(x, y, r, r * 0.32, 0, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.restore();
}

// ---- HUD + overlays (part 2) ----

/** Small dark panel with a coloured edge. Every panel pads its text >= 12px. */
function panel(ctx, x, y, w, h, accent) {
  ctx.save();
  ctx.fillStyle = 'rgba(10, 18, 32, 0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = accent || 'rgba(255,255,255,0.22)';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.restore();
}

function text(ctx, s, x, y, font, color, align) {
  ctx.save();
  ctx.font = font;
  ctx.fillStyle = color;
  ctx.textAlign = align || 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(s, x, y);
  ctx.restore();
}

/** Top-left score bug: teams, score, clock, half. */
function drawScoreBug(ctx, m) {
  const x = 16; const y = 16; const w = 316; const h = 56;
  panel(ctx, x, y, w, h, '#fb7185');
  ctx.fillStyle = HOME.shirt;
  ctx.fillRect(x + 14, y + 16, 16, 16);
  ctx.fillStyle = AWAY.shirt;
  ctx.fillRect(x + 14, y + 34, 16, 16);
  text(ctx, 'COR', x + 40, y + 24, '900 17px Arial, sans-serif', '#ffffff');
  text(ctx, 'IRN', x + 40, y + 42, '900 17px Arial, sans-serif', '#ffffff');
  text(ctx, `${m.score[0]} – ${m.score[1]}`, x + 96, y + 30, '900 30px Arial, sans-serif', '#fbbf24', 'left');
  text(ctx, clockText(m), x + 208, y + 22, '900 22px Arial, sans-serif', '#ffffff');
  text(ctx, halfText(m), x + 208, y + 44, '700 11px Arial, sans-serif', '#93c5fd');
}

/** Top-centre: league + matchday + stadium. */
function drawMatchTag(ctx) {
  const s = `${LEAGUE} · ${MATCHDAY} · ${STADIUM}`;
  ctx.save();
  ctx.font = '800 13px Arial, sans-serif';
  const w = ctx.measureText(s).width + 32;
  panel(ctx, (1280 - w) / 2, 16, w, 30, 'rgba(255,255,255,0.18)');
  text(ctx, s, 640, 31, '800 13px Arial, sans-serif', '#e2e8f0', 'center');
  ctx.restore();
}

/** Top-right: Tide Curve meter + rain badge. */
function drawCurveMeter(ctx, m) {
  const x = 1280 - 16 - 264; const y = 16; const w = 264; const h = 56;
  panel(ctx, x, y, w, h, m.curveReady ? '#fbbf24' : 'rgba(255,255,255,0.22)');
  text(ctx, 'TIDE CURVE', x + 14, y + 16, '800 12px Arial, sans-serif', '#93c5fd');
  const pct = `${Math.round(m.curve)}%`;
  text(ctx, m.curveReady ? 'CURVE READY' : pct, x + w - 14, y + 16, '900 13px Arial, sans-serif', m.curveReady ? '#fbbf24' : '#ffffff', 'right');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 14, y + 30, w - 28, 12, 6);
  ctx.fill();
  const fill = ctx.createLinearGradient(x + 14, 0, x + w - 14, 0);
  fill.addColorStop(0, '#2dd4bf'); fill.addColorStop(1, '#fbbf24');
  ctx.fillStyle = fill;
  if (m.curve > 0) {
    roundRect(ctx, x + 14, y + 30, (w - 28) * (m.curve / 100), 12, 6);
    ctx.fill();
  }
  if (m.rain && m.phase !== PHASE_FULLTIME) {
    const ry = y + h + 8;
    panel(ctx, x + 64, ry, 200, 26, '#60a5fa');
    text(ctx, 'RAIN SINCE 60:00 — BALL SKIDS', x + 164, ry + 13, '800 11px Arial, sans-serif', '#dbeafe', 'center');
  }
}

/** Bottom-left player card: Milo, his number, stamina, the rule in one line. */
function drawPlayerCard(ctx, m, hero) {
  const x = 16; const y = 636; const w = 330; const h = 100;
  panel(ctx, x, y, w, h, '#2dd4bf');
  text(ctx, '10', x + 34, y + 42, '900 44px Arial, sans-serif', '#fb7185', 'center');
  text(ctx, 'MILO REEF', x + 66, y + 26, '900 21px Arial, sans-serif', '#ffffff');
  text(ctx, 'ST · CAPTAIN · CORAL COAST', x + 66, y + 48, '700 11px Arial, sans-serif', '#93c5fd');
  ctx.fillStyle = 'rgba(255,255,255,0.18)';
  roundRect(ctx, x + 66, y + 62, w - 82, 10, 5);
  ctx.fill();
  ctx.fillStyle = m.stamina > 30 ? '#34d399' : '#f87171';
  roundRect(ctx, x + 66, y + 62, (w - 82) * (m.stamina / 100), 10, 5);
  ctx.fill();
  text(ctx, `STAMINA ${Math.round(m.stamina)}%`, x + 66, y + 86, '700 11px Arial, sans-serif', '#e2e8f0');
  text(ctx, m.sprinting ? 'SPRINTING' : 'READY', x + w - 16, y + 86, '900 11px Arial, sans-serif', m.sprinting ? '#fbbf24' : '#34d399', 'right');
}

/** Bottom-right mini-map radar: the whole pitch, every player a dot. */
function drawRadar(ctx, game) {
  const x = 1280 - 16 - 210; const y = 636; const w = 210; const h = 100;
  panel(ctx, x, y, w, h, 'rgba(255,255,255,0.22)');
  const px = (wx) => x + 14 + ((wx + 34) / 68) * (w - 28);
  const py = (wy) => y + 12 + (wy / 105) * (h - 24);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  ctx.strokeRect(x + 14, y + 12, w - 28, h - 24);
  ctx.beginPath(); ctx.moveTo(px(0), y + 12); ctx.lineTo(px(0), y + h - 12); ctx.stroke();
  ctx.beginPath(); ctx.arc(px(0), y + h / 2, 10, 0, Math.PI * 2); ctx.stroke();
  const dot = (p, color, r) => {
    ctx.fillStyle = color;
    ctx.beginPath(); ctx.arc(px(p.x), py(p.y), r, 0, Math.PI * 2); ctx.fill();
  };
  for (const p of game.teams.away) dot(p, '#f87171', 3.5);
  for (const p of game.teams.home) dot(p, p.hero ? '#fbbf24' : '#2dd4bf', p.hero ? 5 : 3.5);
  if (game.teams.home.find((p) => p.hero)) {
    const hero = game.teams.home.find((p) => p.hero);
    ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 1.5;
    ctx.beginPath(); ctx.arc(px(hero.x), py(hero.y), 8, 0, Math.PI * 2); ctx.stroke();
  }
  dot(game.ball, '#ffffff', 4);
  text(ctx, 'RADAR', x + w / 2, y + h - 4, '700 9px Arial, sans-serif', '#94a3b8', 'center');
}

/** Bottom strip: live commentary + the one rule, never touching the frame edge. */
function drawCommentary(ctx, m) {
  const y = 748; const h = 28;
  panel(ctx, 16, y, 1248, h, 'rgba(255,255,255,0.18)');
  const latest = m.events[0] ? m.events[0].text : '';
  text(ctx, `▶ ${latest}`, 30, y + 14, '700 13px Arial, sans-serif', '#fde68a');
  text(ctx, RULE_LINE, 1264, y + 14, '700 11px Arial, sans-serif', '#93c5fd', 'right');
}

/** Controls hint, bottom-centre above the commentary strip. */
function drawControls(ctx) {
  text(ctx, 'WASD MOVE · J PASS · K / CLICK SHOOT · SHIFT SPRINT · P PAUSE', 640, 742, '700 12px Arial, sans-serif', 'rgba(255,255,255,0.75)', 'center');
}

/** Title overlay on the cover: the name over the art, on a scrim, rule in gold.
 * Kept in the top band so the goal and the pitch show below it. */
function drawTitle(ctx, m) {
  ctx.save();
  const g = ctx.createLinearGradient(0, 56, 0, 300);
  g.addColorStop(0, 'rgba(5,10,20,0.72)');
  g.addColorStop(1, 'rgba(5,10,20,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 56, 1280, 244);
  ctx.textAlign = 'center';
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 10;
  ctx.fillStyle = '#fbbf24';
  ctx.font = '800 19px Arial, sans-serif';
  ctx.fillText(`${LEAGUE}  ·  ${MATCHDAY}`, 640, 84);
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 88px Arial, sans-serif';
  ctx.shadowBlur = 18;
  ctx.fillText(GAME_TITLE, 640, 164);
  ctx.shadowBlur = 10;
  ctx.fillStyle = '#ffffff';
  ctx.font = '900 28px Arial, sans-serif';
  ctx.fillText(GAME_SUBTITLE, 640, 204);
  ctx.shadowBlur = 0;
  // Rule pill: on the grass below the hero, between the cards — never over
  // the goal, which must stay visible on the cover.
  ctx.font = '800 15px Arial, sans-serif';
  const rw = ctx.measureText(RULE_LINE).width + 36;
  panel(ctx, (1280 - rw) / 2, 620, rw, 34, '#fbbf24');
  text(ctx, RULE_LINE, 640, 637, '800 15px Arial, sans-serif', '#fde68a', 'center');
  text(ctx, 'PRESS ENTER TO KICK OFF  ·  24,312 IN THE SALTWORKS BOWL', 640, 296, '800 14px Arial, sans-serif', '#e2e8f0', 'center');
  ctx.restore();
}

/** GOAL banner: big, gold, impossible to miss. */
function drawGoalBanner(ctx, m) {
  if (m.goalFlash <= 0) return;
  ctx.save();
  ctx.globalAlpha = Math.min(1, m.goalFlash);
  ctx.fillStyle = 'rgba(5,10,20,0.45)';
  ctx.fillRect(0, 300, 1280, 130);
  text(ctx, 'GOAL!', 640, 348, '900 72px Arial, sans-serif', '#fbbf24', 'center');
  const scorer = m.lastScorer || '';
  text(ctx, `${scorer}  ·  COR ${m.score[0]} – ${m.score[1]} IRN`, 640, 398, '800 22px Arial, sans-serif', '#ffffff', 'center');
  ctx.restore();
}

/** Confetti over the full-time scene. */
function drawConfetti(ctx, time, seed) {
  const rng = mulberry32(seed + 5);
  const colors = ['#fb7185', '#fbbf24', '#2dd4bf', '#60a5fa', '#f472b6', '#ffffff'];
  for (let i = 0; i < 160; i += 1) {
    const x = rng() * 1280;
    const y = (rng() * 800 + time * (40 + rng() * 60)) % 800;
    ctx.fillStyle = colors[i % colors.length];
    ctx.fillRect(x, y, 6, 4);
  }
}

/** Full-time report: giant score, scorers, the stats table with totals, rating maths.
 * Layout budget (panel y 92..692): header 28, teams 46, score 52, scorers 30,
 * divider 22, 8 rows x 27, divider 24, totals 20, saves-check 20, gap 26,
 * rating box 94 — ends at 676, 16 px of air at the bottom. */
function drawFullTime(ctx, game) {
  const m = game.match;
  const s = m.stats;
  const x = 692; const y = 92; const w = 572; const h = 600;
  panel(ctx, x, y, w, h, '#fbbf24');
  let cy = y + 28;
  text(ctx, 'FULL TIME  ·  90:00+3\'', x + 28, cy, '800 13px Arial, sans-serif', '#93c5fd');
  text(ctx, 'TIDE LEAGUE CHAMPIONS', x + w - 28, cy, '900 13px Arial, sans-serif', '#fbbf24', 'right');
  cy += 46;
  text(ctx, 'CORAL COAST', x + 28, cy, '900 24px Arial, sans-serif', '#ffffff');
  text(ctx, 'IRONHILL UTD', x + w - 28, cy, '900 24px Arial, sans-serif', '#ffffff', 'right');
  cy += 52;
  text(ctx, `${m.score[0]} – ${m.score[1]}`, x + w / 2, cy, '900 64px Arial, sans-serif', '#fbbf24', 'center');
  cy += 30;
  text(ctx, 'MILO REEF 23\'  ·  DARA VOSS 61\'  ·  MILO REEF 79\' (CURVE)', x + w / 2, cy, '700 13px Arial, sans-serif', '#e2e8f0', 'center');
  cy += 22;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.moveTo(x + 28, cy); ctx.lineTo(x + w - 28, cy); ctx.stroke();
  cy += 22;
  const row = (label, a, b) => {
    text(ctx, label, x + 28, cy, '700 15px Arial, sans-serif', '#cbd5e1');
    text(ctx, String(a), x + w / 2 + 60, cy, '900 16px Arial, sans-serif', '#ffffff', 'right');
    text(ctx, String(b), x + w - 28, cy, '900 16px Arial, sans-serif', '#ffffff', 'right');
    cy += 27;
  };
  const passA = `${s.passesComp[0]} / ${s.passesAtt[0]}`;
  const passB = `${s.passesComp[1]} / ${s.passesAtt[1]}`;
  row('SHOTS (ON TARGET)', `${s.shots[0]} (${s.onTarget[0]})`, `${s.shots[1]} (${s.onTarget[1]})`);
  row('PASSES COMPLETED', passA, passB);
  row('POSSESSION', `${possession(m)[0]}%`, `${possession(m)[1]}%`);
  row('SAVES', s.saves[0], s.saves[1]);
  row('CORNERS', s.corners[0], s.corners[1]);
  row('FOULS', s.fouls[0], s.fouls[1]);
  row('TIDE CURVE CHAINS', s.chains[0], s.chains[1]);
  row('CURVE SHOTS (GOALS)', `${s.curveShots[0]} (${s.curveGoals[0]})`, `${s.curveShots[1]} (${s.curveGoals[1]})`);
  cy += 4;
  ctx.strokeStyle = 'rgba(255,255,255,0.2)';
  ctx.beginPath(); ctx.moveTo(x + 28, cy); ctx.lineTo(x + w - 28, cy); ctx.stroke();
  cy += 20;
  text(ctx, 'TOTALS — 23 SHOTS · 710 PASSES · 592 COMPLETED · 9 CORNERS · 19 FOULS', x + w / 2, cy, '700 12px Arial, sans-serif', '#93c5fd', 'center');
  cy += 20;
  text(ctx, 'SAVES CHECK: IRON 7−2=5 · ANSEL 4−1=3', x + w / 2, cy, '700 12px Arial, sans-serif', '#93c5fd', 'center');
  cy += 26;
  // Player of the match: the rating, with the maths that adds to it.
  const r = heroRating(m);
  panel(ctx, x + 28, cy, w - 56, 94, '#2dd4bf');
  text(ctx, '★ PLAYER OF THE MATCH — MILO REEF', x + 48, cy + 20, '900 15px Arial, sans-serif', '#fbbf24');
  text(ctx, r.total.toFixed(1), x + w - 48, cy + 30, '900 36px Arial, sans-serif', '#ffffff', 'right');
  text(ctx, `6.0 BASE + ${r.goals.toFixed(1)} GOALS (2 × 1.2) + ${r.curve.toFixed(1)} CURVE WINNER + ${r.keyPasses.toFixed(1)} KEY (4 × 0.1) = ${r.total.toFixed(1)}`, x + 48, cy + 50, '700 13px Arial, sans-serif', '#e2e8f0');
  text(ctx, '2 GOALS · 5 SHOTS · 3 ON TARGET · 38/41 PASSES', x + 48, cy + 76, '700 12px Arial, sans-serif', '#93c5fd');
}

/** Left-side full-time headline, on clear grass below the stands. */
function drawFullTimeHeadline(ctx, game) {
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)'; ctx.shadowBlur = 10;
  text(ctx, 'CHAMPIONS!', 48, 330, '900 54px Arial, sans-serif', '#fbbf24');
  text(ctx, 'Coral Coast lift the Tide League', 48, 378, '800 20px Arial, sans-serif', '#ffffff');
  text(ctx, 'on Milo Reef’s bending 79th-minute winner.', 48, 406, '700 16px Arial, sans-serif', '#e2e8f0');
  // Under the report panel, clear of every player — the left strip is crowded.
  text(ctx, 'PRESS ENTER TO PLAY AGAIN', 692, 716, '800 14px Arial, sans-serif', '#93c5fd');
  ctx.restore();
}

/** A pass in flight: a dashed gold line from passer to receiver. */
function drawPassLine(ctx, cam, passLine) {
  const a = { x: 0, y: 0, s: 0, t: 0 };
  const b = { x: 0, y: 0, s: 0, t: 0 };
  project(cam, passLine.x1, passLine.y1, a);
  project(cam, passLine.x2, passLine.y2, b);
  ctx.save();
  ctx.strokeStyle = 'rgba(251,191,36,0.95)';
  ctx.lineWidth = 3;
  ctx.setLineDash([10, 8]);
  ctx.beginPath();
  ctx.moveTo(a.x, a.y - 10);
  ctx.lineTo(b.x, b.y - 10);
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.fillStyle = '#fbbf24';
  ctx.beginPath();
  ctx.arc(b.x, b.y - 10, 5, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

/** Draw one frame of the game. `screen` is title | play | goal | fulltime. */
export function render(ctx, game, screen, time) {
  const m = game.match;
  const seed = 7;
  ctx.clearRect(0, 0, VIEW.width, VIEW.height);
  drawSky(ctx, time);
  drawStands(ctx, seed);
  drawFloodlights(ctx);
  drawPitch(ctx, game.cam, m.rain, seed);
  drawGoal(ctx, game.cam);
  // Players, far first so the near ones overlap them; the hero last of all.
  // Anyone behind the camera plane (below the frame) is not drawn at all —
  // the keeper behind the kickoff spot must not float on the HUD.
  const players = [...game.teams.home, ...game.teams.away]
    .filter((p) => !p.hero && p.y > game.cam.y - 2)
    .sort((a, b) => b.y - a.y);
  for (const p of players) drawPlayer(ctx, game.cam, p);
  if (game.ball.y > game.cam.y - 2) drawBall(ctx, game.cam, game.ball, m.rain);
  if (game.passLine) drawPassLine(ctx, game.cam, game.passLine);
  const hero = game.teams.home.find((p) => p.hero);
  if (hero) drawPlayer(ctx, game.cam, hero, { scale: 1.12 });
  if (m.rain) drawRain(ctx, time, seed);
  if (m.phase === PHASE_FULLTIME) drawConfetti(ctx, time, seed);

  // The title sits over the world but under the HUD, so the score bug and the
  // curve meter never drown in its scrim.
  if (m.phase === PHASE_TITLE) drawTitle(ctx, m);

  // HUD, on top of the world.
  drawScoreBug(ctx, m);
  drawMatchTag(ctx);
  drawCurveMeter(ctx, m);
  drawPlayerCard(ctx, m, hero);
  if (m.phase !== PHASE_FULLTIME) drawRadar(ctx, game); // the report panel owns that corner at full time
  drawControls(ctx);
  drawCommentary(ctx, m);
  if (m.phase === PHASE_GOAL) drawGoalBanner(ctx, m);
  if (m.phase === PHASE_FULLTIME) {
    drawFullTime(ctx, game);
    drawFullTimeHeadline(ctx, game);
  }
}
