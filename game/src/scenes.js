// TIDE CURVE — scenes.js: the four screenshot scenes. Each one stages the
// real game in a true state — the same code the player plays, the same HUD,
// the same players — frozen at the locked story beats from SPEC-V4.md, so the
// four screenshots tell one match: 0-0 at kickoff, 1-0 at 34', 1-1 at 78'
// with the curve shot flying, 2-1 at full time. Nothing here invents a
// number: every stat is the locked one, or a midpoint that grows into it.
import { LOCKED, COMMENTARY } from './config.js';
import { heroOf, keeperOf, resetPositions } from './players.js';
import { placeBall, kick } from './ball.js';
import { PHASE_TITLE, PHASE_PLAY, PHASE_FULLTIME } from './match.js';

/** Mid-match stats that grow into the locked final numbers (see SPEC-V4.md). */
const MID_34 = {
  shots: [6, 4], onTarget: [3, 2], passesAtt: [178, 132], passesComp: [156, 102],
  saves: [2, 2], corners: [3, 1], fouls: [4, 6], offsides: [1, 0],
  chains: [4, 1], curveShots: [0, 0], curveGoals: [0, 0],
};
const MID_78 = {
  shots: [12, 8], onTarget: [6, 4], passesAtt: [355, 257], passesComp: [312, 200],
  saves: [3, 5], corners: [5, 3], fouls: [7, 10], offsides: [2, 1],
  chains: [10, 4], curveShots: [1, 0], curveGoals: [0, 0],
};

function applyStats(m, s, possessionTicks) {
  m.stats.shots = [...s.shots];
  m.stats.onTarget = [...s.onTarget];
  m.stats.passesAtt = [...s.passesAtt];
  m.stats.passesComp = [...s.passesComp];
  m.stats.saves = [...s.saves];
  m.stats.corners = [...s.corners];
  m.stats.fouls = [...s.fouls];
  m.stats.offsides = [...s.offsides];
  m.stats.chains = [...s.chains];
  m.stats.curveShots = [...s.curveShots];
  m.stats.curveGoals = [...s.curveGoals];
  m.possessionTicks = [...possessionTicks];
}

function setScore(m, score, goals) {
  m.score = [...score];
  // Goals arrive as names ('COR'/'IRN') or numbers (0/1); the match keeps
  // numbers, so normalise here — a string team broke the curve-winner check.
  m.goals = goals.map((g) => ({
    team: g.team === 'COR' ? 0 : g.team === 'IRN' ? 1 : g.team,
    scorer: g.scorer, minute: g.minute, curve: !!g.curve,
  }));
}

/** Put a player at a world spot, standing still, facing up the pitch. */
function place(p, x, y, facing) {
  p.x = x; p.y = y; p.vx = 0; p.vy = 0;
  p.facing = facing || 1; p.dive = 0; p.celebrate = 0; p.hasBall = false; p.runPhase = 0;
}

/** 1 — KICKOFF, 00:00, 0-0. The cover: title over the art, Milo at the spot. */
function stageKickoff(game) {
  const m = game.match;
  m.phase = PHASE_TITLE;
  m.minute = 0;
  setScore(m, [0, 0], []);
  applyStats(m, {
    shots: [0, 0], onTarget: [0, 0], passesAtt: [0, 0], passesComp: [0, 0],
    saves: [0, 0], corners: [0, 0], fouls: [0, 0], offsides: [0, 0],
    chains: [0, 0], curveShots: [0, 0], curveGoals: [0, 0],
  }, [0, 0]);
  m.chain = 0; m.curve = 0; m.curveReady = false; m.rain = false; m.stamina = 100;
  m.events = [{ minute: 0, text: COMMENTARY.kickoff }];
  resetPositions(game.teams, 0);
  const hero = heroOf(game.teams);
  place(hero, 0, 50, 1);
  place(game.teams.home[1], -14, 30, 1);
  place(game.teams.home[2], 12, 42, 1);
  place(game.teams.home[3], 24, 60, 1);
  place(game.teams.home[0], 0, 4, 1);
  place(game.teams.away[0], 0, 101, -1);
  place(game.teams.away[1], -10, 76, -1);
  place(game.teams.away[2], -24, 64, -1);
  place(game.teams.away[3], 8, 82, -1);
  placeBall(game.ball, 0, 51.2);
  game.ball.owner = hero; hero.hasBall = true;
  game.cam.x = 0; game.cam.y = 40; // close enough that the far goal reads
  return { screen: PHASE_TITLE };
}

/** 2 — BUILD-UP, 34:12, 1-0 (Milo 23'). Two passes done, curve at 67%. */
function stageBuildup(game) {
  const m = game.match;
  m.phase = PHASE_PLAY;
  m.minute = 34.2;
  setScore(m, [1, 0], [{ team: 0, scorer: 'MILO REEF', minute: 23 }]);
  applyStats(m, MID_34, [290, 210]);
  m.chain = 2; m.curve = 67; m.curveReady = false; m.rain = false; m.stamina = 82;
  m.hero = { goals: 1, shots: 2, onTarget: 2, passes: 19, passesComp: 17, keyPasses: 1 };
  m.events = [
    { minute: 34.2, text: 'Kelp finds Milo — two passes done, one more charges the curve!' },
    { minute: 23, text: 'GOAL! Milo Reef bends it home — the Bowl erupts!' },
  ];
  const hero = heroOf(game.teams);
  place(hero, -5, 68, 1);
  place(game.teams.home[1], -16, 44, 1);
  place(game.teams.home[2], 10, 58, 1); // Sara Kelp, just released the pass
  place(game.teams.home[3], 25, 76, 1);
  place(game.teams.home[0], 0, 4, 1);
  place(game.teams.away[0], 0, 101, -1);
  place(game.teams.away[1], -9, 76, -1);
  place(game.teams.away[2], -22, 70, -1);
  place(game.teams.away[3], 4, 84, -1);
  // The pass is in the air from Kelp to Milo.
  placeBall(game.ball, 3, 63);
  kick(game.ball, -5, 68, 15, 0.4, 0);
  game.ball.owner = null;
  game.pendingPass = { team: 0, target: hero, byHero: false };
  game.passLine = { x1: 10, y1: 58, x2: -5, y2: 68 }; // dashed gold, Kelp → Milo
  game.cam.x = -1; game.cam.y = 46;
  return { screen: PHASE_PLAY };
}

/** 3 — CLIMAX, 78:41, 1-1 (Voss 61'). Rain. Curve 100%. The shot is flying. */
function stageClimax(game) {
  const m = game.match;
  m.phase = PHASE_PLAY;
  m.minute = 78.68;
  setScore(m, [1, 1], [
    { team: 0, scorer: 'MILO REEF', minute: 23 },
    { team: 1, scorer: 'DARA VOSS', minute: 61 },
  ]);
  applyStats(m, MID_78, [560, 405]);
  m.chain = 0; m.curve = 100; m.curveReady = true; m.rain = true; m.stamina = 64;
  m.hero = { goals: 1, shots: 4, onTarget: 3, passes: 36, passesComp: 33, keyPasses: 3 };
  m.events = [
    { minute: 78.68, text: 'CURVE READY — Milo bends it toward the far post!' },
    { minute: 61, text: 'GOAL! Dara Voss levels it — silence in the Coral end!' },
  ];
  const hero = heroOf(game.teams);
  place(hero, 2, 86, 1);
  hero.celebrate = 0;
  place(game.teams.home[1], -18, 58, 1);
  place(game.teams.home[2], -12, 72, 1);
  place(game.teams.home[3], 22, 82, 1);
  place(game.teams.home[0], 0, 4, 1);
  const keeper = keeperOf(game.teams, 1);
  place(keeper, -0.5, 101, -1);
  keeper.dive = 0.9; keeper.diveDir = -1; // Bram Iron flings himself left
  place(game.teams.away[1], -7, 88, -1);
  place(game.teams.away[2], -20, 78, -1);
  place(game.teams.away[3], 5, 92, -1);
  // The curve shot, mid-flight, bending left toward the far post.
  placeBall(game.ball, 0.5, 95);
  kick(game.ball, -2.6, 105, 26, 1.1, 1.6);
  game.ball.owner = null;
  // A visible trail already behind it: from Milo's boot (664,519) to the
  // ball now (630,456), so the bend reads in a single frame.
  game.ball.trail = [
    { x: 660, y: 511 }, { x: 656, y: 503 }, { x: 648, y: 487 },
    { x: 641, y: 472 }, { x: 635, y: 464 },
  ];
  game.cam.x = 1; game.cam.y = 66;
  return { screen: PHASE_PLAY };
}

/** 4 — FULL TIME, 90:00+3', 2-1. The cup, the giant score, the numbers that add up. */
function stageFulltime(game) {
  const m = game.match;
  m.phase = PHASE_FULLTIME;
  m.minute = 90;
  setScore(m, LOCKED.score, LOCKED.goals);
  applyStats(m, {
    shots: LOCKED.shots, onTarget: LOCKED.onTarget,
    passesAtt: LOCKED.passesAtt, passesComp: LOCKED.passesComp,
    saves: LOCKED.saves, corners: LOCKED.corners, fouls: LOCKED.fouls,
    offsides: LOCKED.offsides, chains: LOCKED.chains,
    curveShots: LOCKED.curveShots, curveGoals: LOCKED.curveGoals,
  }, [580, 420]);
  m.chain = 0; m.curve = 0; m.curveReady = false; m.rain = true; m.stamina = 41;
  m.hero = { ...LOCKED.milo };
  m.events = [
    { minute: 90, text: COMMENTARY.fullTime },
    { minute: 79, text: 'GOAL! Milo Reef bends it home — the Bowl erupts!' },
  ];
  const hero = heroOf(game.teams);
  place(hero, 0, 66, 1);
  hero.celebrate = 3;
  place(game.teams.home[1], -14, 56, 1);
  place(game.teams.home[2], -10, 58, 1); // Kelp, clear of the report panel
  place(game.teams.home[3], 22, 72, 1);
  place(game.teams.home[0], 0, 4, 1);
  place(game.teams.away[0], 0, 101, -1);
  place(game.teams.away[1], -10, 78, -1);
  place(game.teams.away[2], -24, 66, -1);
  place(game.teams.away[3], 6, 84, -1);
  placeBall(game.ball, 0, 62);
  game.ball.owner = null;
  game.cam.x = 0; game.cam.y = 46;
  return { screen: PHASE_FULLTIME };
}

/** Stage a named scene: kickoff | buildup | climax | fulltime. Anything else is kickoff. */
export function stageShot(name, game) {
  if (name === 'buildup') return stageBuildup(game);
  if (name === 'climax') return stageClimax(game);
  if (name === 'fulltime') return stageFulltime(game);
  return stageKickoff(game);
}
