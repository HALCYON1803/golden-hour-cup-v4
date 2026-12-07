// TIDE CURVE — bot.js: the autopilot and the self-test. The autopilot plays
// like a hurried striker: chase the ball, dribble upfield, pass when crowded,
// shoot when the curve is ready or the goal is close. The self-test runs a
// whole match with it at high speed and reports whether the game ends cleanly.
import { heroOf, nearestTo } from './players.js';
import { ballSpeed } from './ball.js';
import { stepGame, startMatch } from './engine.js';
import { PHASE_FULLTIME, PHASE_PLAY } from './match.js';

/** One frame of autopilot input for the hero. */
export function botInput(game) {
  const hero = heroOf(game.teams);
  const ball = game.ball;
  const m = game.match;
  const input = { mx: 0, my: 0, sprint: false, passPressed: false, shootPressed: false, aimX: 0 };
  if (m.phase !== PHASE_PLAY) return input;

  const car = ball.owner;
  if (car === hero) {
    // With the ball: run at goal. Pass when a hunter is on us and the chain
    // is short — three passes are the whole game — shoot when close, or the
    // moment the curve is ready.
    const hunter = nearestTo(game.teams.away, hero.x, hero.y);
    const goalDist = Math.hypot(hero.x, 105 - hero.y);
    if (m.curveReady && goalDist < 34) {
      input.shootPressed = true;
      input.aimX = hero.x >= 0 ? -2.4 : 2.4; // far post, bend away from the keeper
      return input;
    }
    if (goalDist < 12) { input.shootPressed = true; input.aimX = (hero.x >= 0 ? -2 : 2); return input; }
    if (goalDist < 18 && hunter.dist > 2.5) { input.shootPressed = true; input.aimX = (hero.x >= 0 ? -2 : 2); return input; }
    if (hunter.dist < 2.2 && m.chain < 3) { input.passPressed = true; return input; }
    if (hunter.dist < 6) {
      // Sidestep the hunter: run past on the open side instead of into him.
      input.mx = hero.x <= hunter.x ? -0.9 : 0.9;
      input.my = 0.8;
      input.sprint = true;
      return input;
    }
    input.mx = -hero.x * 0.06;
    input.my = 1;
    input.sprint = goalDist > 30;
    return input;
  }
  if (car && car.team === 0) {
    // A teammate has it: get open ahead of the ball.
    input.mx = (hero.x < 0 ? 0.5 : -0.5);
    input.my = 0.7;
    return input;
  }
  // Chase the loose ball or the carrier.
  const tx = car ? car.x : ball.x;
  const ty = car ? car.y : ball.y;
  const dx = tx - hero.x; const dy = ty - hero.y;
  const d = Math.hypot(dx, dy) || 1;
  input.mx = dx / d;
  input.my = dy / d;
  input.sprint = d > 20;
  return input;
}

/**
 * Play a whole match with the autopilot. Steps at dt until full time or the
 * cap, then returns a summary the self-test prints. No rendering involved.
 */
export function runSelfTest(game, audio) {
  startMatch(game, audio || null);
  const dt = 1 / 30;
  const cap = 60 * 60 * 30; // 60 match-minutes of steps is far past any full match
  let steps = 0;
  let shotsSeen = 0;
  while (game.match.phase !== PHASE_FULLTIME && steps < cap) {
    const before = game.match.stats.shots[0] + game.match.stats.shots[1];
    stepGame(game, botInput(game), dt, null);
    const after = game.match.stats.shots[0] + game.match.stats.shots[1];
    if (after > before) shotsSeen += 1;
    steps += 1;
  }
  const m = game.match;
  const ok = m.phase === PHASE_FULLTIME;
  return {
    ok,
    steps,
    score: `${m.score[0]}-${m.score[1]}`,
    goals: m.goals.map((g) => `${g.scorer} ${g.minute}'`).join(', ') || 'none',
    shots: m.stats.shots,
    passesComp: m.stats.passesComp,
    chains: m.stats.chains,
    curveShots: m.stats.curveShots,
    saves: m.stats.saves,
    minute: m.minute,
    shotsSeen,
    reason: ok ? 'match ended at full time' : 'match did not reach full time in the step cap',
  };
}
