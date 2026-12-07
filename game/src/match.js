// TIDE CURVE — match.js: the match itself. Clock, score, every stat the HUD
// and the full-time report show, the Tide Curve meter, the rain twist, and
// the events the commentary strip reads. One job: the truth of the match;
// rendering and input never touch these numbers except through here.
import {
  MATCH_MINUTES, STOPPAGE_MINUTES, RAIN_MINUTE, CURVE_PER_PASS, COMMENTARY,
} from './config.js';

export const PHASE_TITLE = 'title';
export const PHASE_PLAY = 'play';
export const PHASE_GOAL = 'goal';
export const PHASE_FULLTIME = 'fulltime';

/** A fresh match. `fastClock` is match-minutes per real second (live game). */
export function newMatch() {
  return {
    phase: PHASE_TITLE,
    minute: 0, // float match minutes, 0..90 (+ stoppage shown as 90:00+3')
    score: [0, 0],
    goals: [], // {team, scorer, minute, curve}
    stats: {
      shots: [0, 0], onTarget: [0, 0],
      passesAtt: [0, 0], passesComp: [0, 0],
      saves: [0, 0], corners: [0, 0], fouls: [0, 0], offsides: [0, 0],
      chains: [0, 0], curveShots: [0, 0], curveGoals: [0, 0],
    },
    possessionTicks: [0, 0], // ticks with the ball, per team
    chain: 0, // consecutive completed COR passes right now
    curve: 0, // 0..100, +34 per completed pass in the chain
    curveReady: false,
    rain: false,
    stamina: 100,
    sprinting: false,
    events: [], // {minute, text} newest first, for the commentary strip
    hero: { goals: 0, shots: 0, onTarget: 0, passes: 0, passesComp: 0, keyPasses: 0 },
    goalFlash: 0, // seconds left of the GOAL banner
    lastScorer: null,
    fullTimeAt: null,
  };
}

/** Clock text: 34:12 means 34 minutes 12 seconds into the match minute. */
export function clockText(m) {
  const min = Math.min(MATCH_MINUTES, Math.floor(m.minute));
  const sec = Math.floor((m.minute - Math.floor(m.minute)) * 60);
  const pad = (n) => String(n).padStart(2, '0');
  if (m.phase === PHASE_FULLTIME) return `90:00+${STOPPAGE_MINUTES}'`;
  return `${pad(min)}:${pad(sec)}`;
}

/** '1ST HALF' / '2ND HALF' / 'FULL TIME'. */
export function halfText(m) {
  if (m.phase === PHASE_FULLTIME) return 'FULL TIME';
  return m.minute < 45 ? '1ST HALF' : '2ND HALF';
}

/** Possession split from ball ticks; falls back to 50/50 before any touch. */
export function possession(m) {
  const total = m.possessionTicks[0] + m.possessionTicks[1];
  if (total < 30) return [50, 50];
  const home = Math.round((m.possessionTicks[0] / total) * 100);
  return [home, 100 - home];
}

/** Push a commentary line, newest first, capped at 5. */
export function say(m, text) {
  m.events.unshift({ minute: m.minute, text });
  if (m.events.length > 5) m.events.pop();
}

/** Advance the clock by dt real seconds at `rate` match-minutes per second. */
export function tickClock(m, dt, rate) {
  if (m.phase !== PHASE_PLAY && m.phase !== PHASE_GOAL) return;
  m.minute += dt * rate;
  if (!m.rain && m.minute >= RAIN_MINUTE) {
    m.rain = true;
    say(m, COMMENTARY.rain);
  }
  if (m.minute >= MATCH_MINUTES) {
    m.minute = MATCH_MINUTES;
    endMatch(m);
  }
  if (m.goalFlash > 0) m.goalFlash = Math.max(0, m.goalFlash - dt);
}

/** A goal for team 0 (COR) or 1 (IRN). */
export function registerGoal(m, team, scorer, curve) {
  m.score[team] += 1;
  m.goals.push({ team, scorer, minute: Math.floor(m.minute) + 1, curve: !!curve });
  m.goalFlash = 3.2;
  m.lastScorer = scorer;
  if (team === 0 && scorer === 'MILO REEF') m.hero.goals += 1;
  if (team === 0 && curve) m.stats.curveGoals[0] += 1;
  m.phase = PHASE_GOAL;
  say(m, team === 0 ? COMMENTARY.goalHome : COMMENTARY.goalAway);
}

/** After the GOAL banner, back to play with a kickoff. */
export function resumeAfterGoal(m) {
  m.phase = PHASE_PLAY;
  m.chain = 0;
  m.curve = 0;
  m.curveReady = false;
}

/** A completed pass. Counts toward the chain and the Tide Curve meter. */
export function registerPass(m, team, completed, byHero) {
  m.stats.passesAtt[team] += 1;
  if (byHero) m.hero.passes += 1;
  if (!completed) {
    if (team === 0) { m.chain = 0; m.curve = 0; m.curveReady = false; }
    return;
  }
  m.stats.passesComp[team] += 1;
  if (byHero) m.hero.passesComp += 1;
  if (team !== 0) return;
  m.chain += 1;
  m.curve = Math.min(100, m.curve + CURVE_PER_PASS);
  if (m.curve >= 100 && !m.curveReady) {
    m.curveReady = true;
    say(m, COMMENTARY.curveReady);
  }
}

/** A shot. `onTarget` counts the save the keeper must make. */
export function registerShot(m, team, onTarget, curve, byHero) {
  m.stats.shots[team] += 1;
  if (byHero) m.hero.shots += 1;
  if (onTarget) {
    m.stats.onTarget[team] += 1;
    if (byHero) m.hero.onTarget += 1;
  }
  if (curve && team === 0) m.stats.curveShots[0] += 1;
  // Saves are credited on the save itself (registerSave), never on the shot.
}

/** A keeper save: the other team's on-target shot stopped. */
export function registerSave(m, keeperTeam) {
  m.stats.saves[keeperTeam] += 1;
}

export function registerCorner(m, team) { m.stats.corners[team] += 1; }
export function registerFoul(m, team) { m.stats.fouls[team] += 1; }
export function registerOffside(m, team) { m.stats.offsides[team] += 1; }
export function registerChain(m, team) { m.stats.chains[team] += 1; }

/** End the match: phase, final whistle line, full-time stamp. */
export function endMatch(m) {
  m.phase = PHASE_FULLTIME;
  m.fullTimeAt = Date.now();
  say(m, COMMENTARY.fullTime);
}

/** Milo's player-of-the-match rating from his line: 6.0 + 1.2/goal + 0.6 curve winner + 0.1/key pass. */
export function heroRating(m) {
  const h = m.hero;
  const curveWinner = m.goals.some((g) => g.team === 0 && g.curve && g.scorer === 'MILO REEF');
  const goalsPart = h.goals * 1.2;
  const curvePart = curveWinner ? 0.6 : 0;
  const keyPart = h.keyPasses * 0.1;
  return {
    base: 6.0, goals: goalsPart, curve: curvePart, keyPasses: keyPart,
    total: 6.0 + goalsPart + curvePart + keyPart,
  };
}
