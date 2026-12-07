// TIDE CURVE — engine.js: the game running. One job: step the world — hero
// control, teammates and opponents, the ball changing feet, passes and shots,
// goals and kickoffs, the clock. Rendering never writes here; it only reads.
import { PITCH, CURVE_PER_PASS } from './config.js';
import {
  makeTeams, heroOf, keeperOf, allPlayers, moveToward, shapeTarget,
  nearestTo, resetPositions, startDive, dribbleSpot,
} from './players.js';
import { makeBall, placeBall, kick, stepBall, ballSpeed } from './ball.js';
import { makeCamera, followCamera, clampToPitch, dist } from './world.js';
import {
  newMatch, tickClock, registerGoal, resumeAfterGoal, registerPass,
  registerShot, registerSave, registerCorner, registerChain, say,
  PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME,
} from './match.js';
import { mulberry32 } from './random.js';

export const LIVE_RATE = 0.5; // live game: 1 real second = 0.5 match minutes

/** A whole game: teams, ball, match truth, camera, and the passing ledger. */
export function createGame(seed) {
  const rng = mulberry32(seed || 7);
  const game = {
    rng,
    teams: makeTeams(),
    ball: makeBall(),
    match: newMatch(),
    cam: makeCamera(),
    pendingPass: null, // {team, target, byHero}
    lastTouch: 0,
    carrierThink: 0,
    shotAlarm: 0,
    saveLock: 0,
    paused: false,
    muted: false,
    time: 0,
    goalScoredAt: 0,
  };
  placeBall(game.ball, 0, 52.5);
  return game;
}

/** Kick off: title screen leaves, the clock runs, Milo has the ball. */
export function startMatch(game, audio) {
  const m = game.match;
  m.phase = PHASE_PLAY;
  m.minute = 0;
  resetPositions(game.teams, 0);
  placeBall(game.ball, 0, 50.5);
  const hero = heroOf(game.teams);
  game.ball.owner = hero;
  hero.hasBall = true;
  game.lastTouch = 0;
  say(m, 'Milo Reef kicks off — the Saltworks Bowl is shaking!');
  if (audio) audio.whistle(false);
}

/** Who has the ball, if anyone. */
export function carrier(game) {
  return game.ball.owner;
}

/** Best pass target for `from`: a teammate forward and open. Scored on where
 * the mate is RUNNING to (their attacking shape spot), not where they stand —
 * otherwise every pass goes to a mate still behind the ball. */
function bestPassTarget(game, from) {
  const mates = (from.team === 0 ? game.teams.home : game.teams.away)
    .filter((p) => p !== from && p.pos !== 'GK');
  const foes = from.team === 0 ? game.teams.away : game.teams.home;
  let best = null; let bestScore = -Infinity; let bestSpot = null;
  for (const mate of mates) {
    const spot = shapeTarget(mate, game.ball.x, game.ball.y, true);
    const forward = from.team === 0 ? spot.y - from.y : from.y - spot.y;
    const nearestFoe = nearestTo(foes, spot.x, spot.y).dist;
    const score = forward * 1.4 + nearestFoe * 2.2 - dist(from.x, from.y, spot.x, spot.y) * 0.35;
    if (score > bestScore) { bestScore = score; best = mate; bestSpot = spot; }
  }
  return { mate: best, spot: bestSpot };
}

/** Kick a pass from `from` to `target`. The ledger settles when someone takes it. */
export function doPass(game, from, audio) {
  const pick = bestPassTarget(game, from);
  if (!pick || !pick.mate) return false;
  const target = pick.mate;
  // Kick to where the mate IS, with a lead — a pass to a distant shape spot
  // is too slow and gets cut out. The choice of mate is the forward one
  // (bestPassTarget scores on his shape spot); the ball goes to his feet.
  const lead = 0.4;
  const tx = target.x + target.vx * lead;
  const ty = target.y + target.vy * lead;
  kick(game.ball, tx, ty, 14, 0.4, 0);
  game.ball.owner = null;
  from.hasBall = false;
  game.pendingPass = { team: from.team, target, byHero: !!from.hero };
  game.lastTouch = from.team;
  if (audio) audio.pass();
  return true;
}

/** Shoot at the far goal. `aimX` shifts the target across the mouth. */
export function doShoot(game, shooter, aimX, audio) {
  const goalY = shooter.team === 0 ? PITCH.length : 0;
  const m = game.match;
  const curving = shooter.team === 0 && m.curveReady;
  const goalDist = Math.hypot(shooter.x, goalY - shooter.y);
  // A bending shot goes where it is aimed. A plain shot sprays, more so from
  // distance — so the keeper earns his saves and only close or curving shots
  // beat him often.
  const spread = curving ? 0 : (goalDist > 22 ? 1.1 : 0.5);
  const tx = Math.max(-3.9, Math.min(3.9, aimX + (game.rng() - 0.5) * 2 * spread));
  const speed = 26;
  const bend = curving ? (tx >= 0 ? -1.6 : 1.6) : 0; // bend away from the keeper, toward the far post
  kick(game.ball, tx, goalY, speed, 1.1, bend);
  game.ball.owner = null;
  shooter.hasBall = false;
  game.lastTouch = shooter.team;
  const onTarget = Math.abs(tx) <= 3.66;
  registerShot(m, shooter.team, onTarget, curving, !!shooter.hero);
  if (curving) {
    m.curve = 0; m.curveReady = false; m.chain = 0;
    if (shooter.hero) m.hero.keyPasses += 0; // the shot itself is the payoff, not a key pass
  }
  game.shotAlarm = 0.9;
  if (audio) audio.kick();
  return onTarget;
}

/** A loose ball is taken by the nearest player close enough and slow enough.
 * The intended receiver gets a longer reach: a pass to his feet is his. */
function pickup(game) {
  const ball = game.ball;
  if (ball.owner || ballSpeed(ball) > 10 || ball.z > 0.6) return;
  const near = nearestTo(allPlayers(game.teams), ball.x, ball.y);
  const reach = (game.pendingPass && near.player === game.pendingPass.target) ? 1.8 : 1.3;
  if (near.dist > reach) return;
  const p = near.player;
  ball.owner = p;
  p.hasBall = true;
  game.lastTouch = p.team;
  if (game.pendingPass) {
    const pp = game.pendingPass;
    if (p.team === pp.team) {
      registerPass(game.match, pp.team, true, pp.byHero);
      if (pp.team === 0 && game.match.chain > 0 && game.match.chain % 3 === 0) registerChain(game.match, 0);
    } else {
      registerPass(game.match, pp.team, false, pp.byHero);
    }
    game.pendingPass = null;
  }
}

/** Goal-line logic: goals, keeper saves at the line, goal kicks, corners. */
function goalLine(game, audio) {
  const ball = game.ball;
  const m = game.match;
  if (ball.owner) return;
  // Far goal (COR attacks +y).
  if (ball.y >= PITCH.length) {
    if (Math.abs(ball.x) <= PITCH.goalWidth / 2 && ball.z < PITCH.goalHeight) {
      if (trySave(game, 1, audio)) return;
      scoreGoal(game, 0, ball, audio);
    } else {
      outOfPlay(game, 0, audio); // past the line, wide: goal kick or corner
    }
    return;
  }
  if (ball.y <= 0) {
    if (Math.abs(ball.x) <= PITCH.goalWidth / 2 && ball.z < PITCH.goalHeight) {
      if (trySave(game, 0, audio)) return;
      scoreGoal(game, 1, ball, audio);
    } else {
      outOfPlay(game, 1, audio);
    }
  }
}

/**
 * The keeper meets the ball on his line. A bending shot beats him unless he
 * is right on it; a plain shot he holds when he has read it. Returns true
 * when the ball was saved (and parried back into play).
 */
function trySave(game, keeperTeam, audio) {
  const ball = game.ball;
  const keeper = keeperOf(game.teams, keeperTeam);
  if (!keeper || game.saveLock > 0) return false;
  const reach = ball.curve !== 0 ? 1.0 : 2.1;
  if (Math.abs(keeper.x - ball.x) > reach || ball.z > 2.0) return false;
  registerSave(game.match, keeperTeam);
  // Parry it hard, away from the goal, and lock saves briefly so one shot
  // can never count twice while the ball clears the line.
  ball.vx = (ball.x - keeper.x) * 5 + (game.rng() - 0.5) * 4;
  ball.vy = (keeperTeam === 1 ? -1 : 1) * 14;
  ball.vz = 3; ball.z = 0.4; ball.curve = 0;
  game.pendingPass = null;
  game.saveLock = 0.6;
  if (audio) audio.groan();
  return true;
}

function scoreGoal(game, team, ball, audio) {
  const m = game.match;
  const scorer = team === 0 ? 'MILO REEF' : 'DARA VOSS';
  const curving = team === 0 && ball.curve !== 0;
  registerGoal(m, team, scorer, curving);
  const hero = heroOf(game.teams);
  if (team === 0) hero.celebrate = 3;
  if (audio) { audio.cheer(); audio.whistle(false); }
  game.goalScoredAt = game.time;
  placeBall(ball, 0, 52.5);
}

function outOfPlay(game, end, audio) {
  const ball = game.ball;
  const m = game.match;
  const attacking = end === 0 ? 0 : 1; // team attacking that end
  const lastTouch = game.lastTouch;
  if (lastTouch === attacking) {
    // Attacker touched it last: goal kick for the defenders.
    const keeper = keeperOf(game.teams, 1 - attacking);
    placeBall(ball, keeper.x, keeper.y + (attacking === 0 ? -2 : 2));
    ball.owner = keeper; keeper.hasBall = true;
  } else {
    // Defender touched it last: corner for the attackers.
    registerCorner(m, attacking);
    const cornerX = ball.x >= 0 ? 30 : -30;
    const cornerY = end === 0 ? PITCH.length - 1 : 1;
    placeBall(ball, cornerX, cornerY);
    const taker = attacking === 0 ? game.teams.home[3] : game.teams.away[3];
    taker.x = cornerX; taker.y = cornerY;
    ball.owner = taker; taker.hasBall = true;
  }
  game.pendingPass = null;
  game.lastTouch = 1 - attacking;
}

/** The keeper reads a shot and dives at it. The save itself is decided on
 * the line (trySave), once the dive has carried him there. */
function keeperReact(game, dt) {
  const ball = game.ball;
  if (ball.owner || game.shotAlarm <= 0) return;
  game.shotAlarm = Math.max(0, game.shotAlarm - dt);
  const attackingUp = ball.vy > 0;
  const keeper = keeperOf(game.teams, attackingUp ? 1 : 0);
  if (!keeper || keeper.dive > 0) return;
  const goalY = attackingUp ? PITCH.length : 0;
  const t = (goalY - ball.y) / (ball.vy || 1);
  if (t < 0 || t > 1.6) return;
  const arriveX = ball.x + ball.vx * t;
  if (Math.abs(arriveX) > 4.4) return; // wide: no dive needed
  const dir = arriveX >= keeper.x ? 1 : -1;
  startDive(keeper, dir, 0.9);
}

/** Opponent pressure: the nearest hunters chase the carrier and can steal. */
function pressure(game, dt) {
  const ball = game.ball;
  const car = ball.owner;
  if (!car) return;
  const hunters = (car.team === 0 ? game.teams.away : game.teams.home)
    .filter((p) => p.pos !== 'GK');
  const near = nearestTo(hunters, car.x, car.y);
  if (near.dist < 0.8 && game.rng() < dt * 0.35) {
    // Tackle: the ball changes feet, the chain breaks.
    const thief = near.player;
    ball.owner = thief; thief.hasBall = true; car.hasBall = false;
    game.lastTouch = thief.team;
    if (game.pendingPass) { registerPass(game.match, game.pendingPass.team, false, game.pendingPass.byHero); game.pendingPass = null; }
    if (car.team === 0) { game.match.chain = 0; game.match.curve = 0; game.match.curveReady = false; }
  }
}

/** A non-hero carrier thinks once a beat: shoot, pass, or keep driving.
 * The carrier also dribbles every frame (carrierDribble), so the ball keeps
 * moving between thoughts instead of freezing. */
function carrierBrain(game, dt) {
  const ball = game.ball;
  const car = ball.owner;
  if (!car || car.hero) return;
  game.carrierThink += dt;
  if (game.carrierThink < 0.9) return;
  game.carrierThink = 0;
  if (car.team === 1) {
    // Away: drive at goal, shoot when close, pass only when crowded AND far
    // from goal — inside 38 m the carrier keeps driving instead of passing
    // sideways, or he never reaches a shot.
    const goalDist = Math.hypot(car.x, 0 - car.y);
    const near = nearestTo(game.teams.home, car.x, car.y).dist;
    if (goalDist < 30 && game.rng() < 0.8) doShoot(game, car, (game.rng() - 0.5) * 5, null);
    else if (near < 3 && goalDist >= 38) doPass(game, car, null);
  } else {
    doPass(game, car, null);
  }
}

/** Every frame, a non-hero carrier dribbles toward the goal he attacks. */
function carrierDribble(game, dt) {
  const car = game.ball.owner;
  if (!car || car.hero) return;
  // In the final third the carrier runs at the goal; further out he waits
  // for support by dribbling slower.
  const urge = car.team === 1 && car.y < 40 ? 0.95 : 0.85;
  if (car.team === 1) moveToward(car, car.x * 0.5, 6, car.speed * urge, dt);
  else moveToward(car, car.x * 0.8, car.y + 7, car.speed * 0.6, dt);
  clampToPitch(car);
}

/** Step one frame. `input` is {mx, my, sprint, passPressed, shootPressed, aimX}. */
export function stepGame(game, input, dt, audio) {
  const m = game.match;
  game.time += dt;
  if (m.phase === PHASE_TITLE || m.phase === PHASE_FULLTIME) {
    // Idle sway behind the title / full-time screens.
    followCamera(game.cam, 0, 52, dt);
    return;
  }
  if (m.phase === PHASE_GOAL) {
    tickClock(m, dt, 0); // clock holds during the celebration
    if (game.time - game.goalScoredAt > 3.2) {
      // The conceding team kicks off; everyone else stays outside the
      // centre circle (9.15 m) so the restart is a real restart.
      const scorerTeam = m.goals[m.goals.length - 1].team;
      const kickoffTeam = 1 - scorerTeam;
      resumeAfterGoal(m);
      resetPositions(game.teams, kickoffTeam);
      const taker = kickoffTeam === 0
        ? heroOf(game.teams)
        : game.teams.away.find((p) => p.num === 9);
      taker.x = 0; taker.y = kickoffTeam === 0 ? 50 : 55;
      for (const p of allPlayers(game.teams)) {
        if (p.team === kickoffTeam || p === taker) continue;
        const d = dist(p.x, p.y, taker.x, taker.y);
        if (d < 9.5 && d > 0.01) {
          const push = 9.5 - d;
          p.x += ((p.x - taker.x) / d) * push;
          p.y += ((p.y - taker.y) / d) * push;
          clampToPitch(p);
        }
      }
      placeBall(game.ball, taker.x, taker.y + (taker.team === 0 ? 1.2 : -1.2));
      game.ball.owner = taker; taker.hasBall = true;
      game.lastTouch = taker.team;
    }
    stepBall(game.ball, dt);
    return;
  }

  tickClock(m, dt, LIVE_RATE);
  if (m.phase === PHASE_FULLTIME) { if (audio) audio.whistle(true); return; }
  game.saveLock = Math.max(0, game.saveLock - dt);

  const hero = heroOf(game.teams);
  const ball = game.ball;

  // --- hero movement ---
  const sprinting = input.sprint && m.stamina > 1 && (input.mx !== 0 || input.my !== 0);
  m.sprinting = sprinting;
  if (sprinting) m.stamina = Math.max(0, m.stamina - 13 * dt);
  else m.stamina = Math.min(100, m.stamina + 7 * dt);
  const speed = hero.speed * (sprinting ? 1.28 : 1);
  if (input.mx !== 0 || input.my !== 0) {
    const len = Math.hypot(input.mx, input.my) || 1;
    hero.x += (input.mx / len) * speed * dt;
    hero.y += (input.my / len) * speed * dt;
    hero.facing = input.mx !== 0 ? Math.sign(input.mx) : hero.facing;
    hero.runPhase += dt * 10;
  } else {
    hero.vx = 0; hero.vy = 0;
  }
  clampToPitch(hero);
  if (hero.dive > 0) hero.dive = Math.max(0, hero.dive - dt);
  if (hero.celebrate > 0) hero.celebrate = Math.max(0, hero.celebrate - dt);

  // --- hero actions ---
  if (ball.owner === hero) {
    if (input.passPressed) doPass(game, hero, audio);
    else if (input.shootPressed) {
      const aimX = typeof input.aimX === 'number' ? input.aimX : 0;
      doShoot(game, hero, aimX, audio);
    }
  }

  // --- the two nearest defenders press the carrier; everyone else holds shape ---
  const car = ball.owner;
  const pressers = new Set();
  if (car) {
    const defenders = allPlayers(game.teams)
      .filter((p) => p.team !== car.team && p.pos !== 'GK' && p !== hero);
    defenders.sort((a, b) => dist(a.x, a.y, car.x, car.y) - dist(b.x, b.y, car.x, car.y));
    for (const p of defenders.slice(0, 2)) pressers.add(p);
  }
  for (const p of allPlayers(game.teams)) {
    if (p === hero || p.hasBall) continue;
    if (p.dive > 0) {
      // A dive carries the keeper sideways across his line, never past a post.
      p.x = Math.max(-4.2, Math.min(4.2, p.x + p.diveDir * 9 * dt));
      p.dive = Math.max(0, p.dive - dt);
      continue;
    }
    if (game.pendingPass && p === game.pendingPass.target) {
      // The pass is coming to you: go and meet it, at a sprint — the ball
      // is yours before anyone else can close you down.
      moveToward(p, ball.x, ball.y, p.speed * 1.25, dt);
      clampToPitch(p);
      continue;
    }
    if (pressers.has(p)) {
      // Press: chase the carrier at full speed, so standing off the ball is
      // never free — the carrier must pass, shoot, or lose it.
      moveToward(p, car.x, car.y, p.speed, dt);
      clampToPitch(p);
      continue;
    }
    const hasBall = ball.owner && ball.owner.team === p.team;
    const target = shapeTarget(p, ball.x, ball.y, hasBall);
    if (p.pos === 'GK') {
      moveToward(p, Math.max(-3, Math.min(3, ball.x * 0.55)), target.y, p.speed, dt);
    } else {
      // Your team has the ball: run to your attacking spot at full speed, so
      // the support is ahead of the carrier instead of trailing behind him.
      moveToward(p, target.x, target.y, hasBall ? p.speed : p.speed * 0.85, dt);
    }
    clampToPitch(p);
  }

  // --- the ball carrier's brain (non-hero), his dribble, pressure, pickups ---
  carrierBrain(game, dt);
  carrierDribble(game, dt);
  pressure(game, dt);
  stepBall(ball, dt, m.rain);
  pickup(game);
  keeperReact(game, dt);
  goalLine(game, audio);

  // --- possession tally + camera ---
  if (ball.owner) m.possessionTicks[ball.owner.team] += 1;
  followCamera(game.cam, hero.x, hero.y, dt);
}
