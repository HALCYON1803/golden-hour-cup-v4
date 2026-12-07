// TIDE CURVE — main.js: the bootstrap. One job: wire the canvas, the input,
// the engine and the renderer together, and run the loop. Screens: title,
// play, goal, full time. Query strings steer it: ?shot=kickoff|buildup|
// climax|fulltime stages a frozen screenshot scene; ?selftest=1 plays a
// whole match with the autopilot and reports the result in the DOM.
import { createGame, startMatch, stepGame } from './engine.js';
import { stageShot } from './scenes.js';
import { render } from './render.js';
import { makeInput } from './input.js';
import { makeAudio } from './audio.js';
import { runSelfTest, botInput } from './bot.js';
import { heroOf } from './players.js';
import { PHASE_TITLE, PHASE_PLAY, PHASE_GOAL, PHASE_FULLTIME } from './match.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const statusEl = document.getElementById('status');
const params = new URLSearchParams(location.search);
const seed = Number(params.get('seed') || 7);

const game = createGame(seed);
const input = makeInput(canvas);
const audio = makeAudio();

let screen = PHASE_TITLE;
let frozen = false; // a staged screenshot scene: render, never step
let time = 0;
let last = performance.now();

/** Aim a shot: the pointer's x across the goal mouth, or the hero's side. */
function aimX() {
  if (input.mouseX > 0) {
    const hero = heroOf(game.teams);
    const rel = (input.mouseX - 640) / 640; // -1..1 across the screen
    return Math.max(-3.4, Math.min(3.4, rel * 5));
  }
  return heroOf(game.teams).x >= 0 ? -2.4 : 2.4;
}

function announce(text) {
  if (statusEl) statusEl.textContent = text;
}

/** One frame. */
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  time += dt;
  input.poll();

  if (!frozen) {
    if (input.mutePressed) {
      const muted = audio.toggleMute();
      announce(muted ? 'Sound off' : 'Sound on');
    }
    if (input.pausePressed && game.match.phase === PHASE_PLAY) {
      game.paused = !game.paused;
      announce(game.paused ? 'Paused' : 'Playing');
    }
    if (game.match.phase === PHASE_TITLE && input.anyKey) {
      audio.unlock();
      startMatch(game, audio);
      screen = PHASE_PLAY;
      announce('Kick off — Coral Coast against Ironhill Utd');
    } else if (game.match.phase === PHASE_FULLTIME && input.anyKey && time > 2) {
      // A fresh match after full time.
      location.search = '';
    } else if (!game.paused) {
      const live = {
        mx: (input.right ? 1 : 0) - (input.left ? 1 : 0),
        my: (input.up ? 1 : 0) - (input.down ? 1 : 0),
        sprint: input.sprint,
        passPressed: input.passPressed,
        shootPressed: input.shootPressed,
        aimX: aimX(),
      };
      stepGame(game, live, dt, audio);
      screen = game.match.phase;
    }
    input.clearEdges();
  }

  render(ctx, game, screen, time);
  requestAnimationFrame(frame);
}

// ---- modes from the query string ----
const shot = params.get('shot');
if (params.get('selftest') === '1') {
  // Self-test: play a whole match headlessly and report in the DOM.
  const result = runSelfTest(game, null);
  const div = document.createElement('div');
  div.id = 'selftest';
  div.textContent = `SELFTEST ${result.ok ? 'OK' : 'FAIL'} score=${result.score} goals=[${result.goals}] shots=${result.shots.join('-')} passes=${result.passesComp.join('-')} chains=${result.chains.join('-')} curveShots=${result.curveShots.join('-')} saves=${result.saves.join('-')} steps=${result.steps} reason=${result.reason}`;
  document.body.appendChild(div);
  document.title = div.textContent;
  screen = game.match.phase;
  render(ctx, game, screen, 0);
} else if (shot) {
  // Staged screenshot scene: freeze the world exactly as staged.
  const staged = stageShot(shot, game);
  screen = staged.screen;
  frozen = true;
  render(ctx, game, screen, shot === 'climax' || shot === 'fulltime' ? 12 : 2);
  document.title = `TIDE CURVE — ${shot}`;
} else {
  requestAnimationFrame(frame);
}
