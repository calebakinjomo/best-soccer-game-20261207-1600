// Staged screenshot states (?shot=cover|goal|kickoff|fulltime).
// These build real match states through the same objects the live game uses —
// the same pitch, players, ball and renderer — then hand the frame to the
// loop, which paints it twice and sets window.__shotReady. Nothing here is
// composited or drawn by hand: a screenshot is the game itself, frozen.

import { HALF_SECONDS, PITCH } from './config.js';
import { createCrowd } from './render.js';

/**
 * Stage a shot on a fresh `state` and return the screen the loop should paint.
 * `kind` is one of: cover (mid-match attack), goal (celebration),
 * kickoff (both teams set, 0-0), fulltime (result screen).
 */
export function stageShot(state, kind) {
  const cx = PITCH.x + PITCH.w / 2;
  const cy = PITCH.y + PITCH.h / 2;

  if (kind === 'kickoff') {
    state.screen = 'play';
    state.clock = HALF_SECONDS * 2;
    state.half = 1;
    state.banner = null;
    state.excitement = 0.15;
    return state;
  }

  if (kind === 'cover') {
    state.screen = 'play';
    state.clock = 287; // 4:47 left, second half of the first half
    state.half = 1;
    state.amber.score = 1;
    state.teal.score = 0;
    state.banner = null;
    state.excitement = 0.55;
    // Amber on the attack: the number 10 dribbles into the box, the 9 makes
    // a run, two teal backs close in, the keeper sets himself.
    const a = state.amber.players;
    const t = state.teal.players;
    a[4].x = cx + 210; a[4].y = cy - 30; a[4].facing = 0.2;
    a[3].x = cx + 330; a[3].y = cy + 90; a[3].facing = 0;
    a[1].x = cx - 60; a[1].y = cy - 150; a[1].facing = 0;
    a[2].x = cx - 40; a[2].y = cy + 160; a[2].facing = 0;
    a[0].x = PITCH.x + 40; a[0].y = cy; a[0].facing = 0;
    t[1].x = cx + 260; t[1].y = cy - 90; t[1].facing = Math.PI;
    t[2].x = cx + 300; t[2].y = cy + 30; t[2].facing = Math.PI;
    t[3].x = cx + 120; t[3].y = cy + 130; t[3].facing = Math.PI;
    t[4].x = cx + 40; t[4].y = cy - 110; t[4].facing = Math.PI;
    t[0].x = PITCH.x + PITCH.w - 34; t[0].y = cy + 12; t[0].facing = Math.PI;
    // The ball is travelling: a pass just released toward the number 9.
    state.ball.owner = null;
    state.ball.x = cx + 250;
    state.ball.y = cy + 20;
    state.ball.vx = 520;
    state.ball.vy = 190;
    state.ball.height = 6;
    state.ball.heightVel = 60;
    state.ball.lastTouch = 'amber';
    return state;
  }

  if (kind === 'goal') {
    state.screen = 'play';
    state.clock = 232; // 3:52 left
    state.half = 1;
    state.amber.score = 2;
    state.teal.score = 1;
    state.banner = { text: 'GOAL!', sub: 'J. Mina  ·  Amber Athletic', colour: '#f5b301', until: 99 };
    state.excitement = 1;
    state.netRippleRight = 1;
    const a = state.amber.players;
    const t = state.teal.players;
    // The scorer wheels away in front of the goal; teammates converge.
    a[4].x = PITCH.x + PITCH.w - 260; a[4].y = cy - 60; a[4].facing = -0.6;
    a[3].x = PITCH.x + PITCH.w - 330; a[3].y = cy + 40; a[3].facing = -0.4;
    a[1].x = PITCH.x + PITCH.w - 420; a[1].y = cy - 120; a[1].facing = 0;
    a[2].x = PITCH.x + PITCH.w - 380; a[2].y = cy + 140; a[2].facing = 0;
    a[0].x = PITCH.x + 60; a[0].y = cy; a[0].facing = 0;
    // The beaten keeper is down inside his six-yard box; defenders look on.
    t[0].x = PITCH.x + PITCH.w - 18; t[0].y = cy + 44; t[0].facing = Math.PI; t[0].dive = 0.4;
    t[1].x = PITCH.x + PITCH.w - 190; t[1].y = cy - 90; t[1].facing = Math.PI;
    t[2].x = PITCH.x + PITCH.w - 150; t[2].y = cy + 100; t[2].facing = Math.PI;
    t[3].x = PITCH.x + PITCH.w - 300; t[3].y = cy - 150; t[3].facing = Math.PI;
    t[4].x = PITCH.x + PITCH.w - 260; t[4].y = cy + 170; t[4].facing = Math.PI;
    // The ball is in the net, still rippling it.
    state.ball.owner = null;
    state.ball.x = PITCH.x + PITCH.w + 18;
    state.ball.y = cy - 20;
    state.ball.vx = 0;
    state.ball.vy = 0;
    state.ball.lastTouch = 'amber';
    // Confetti already in the air.
    state.confetti = makeConfettiBurst(PITCH.x + PITCH.w - 120, cy - 60, 90);
    return state;
  }

  if (kind === 'fulltime') {
    state.screen = 'over';
    state.clock = 0;
    state.half = 2;
    state.amber.score = 3;
    state.teal.score = 2;
    state.amber.shots = 11;
    state.teal.shots = 8;
    state.amber.passes = 64;
    state.teal.passes = 57;
    state.amber.possession = 214;
    state.teal.possession = 146;
    state.scorers = [
      { name: 'J. Mina', minute: 12, team: 'amber' },
      { name: 'L. Voss', minute: 21, team: 'teal' },
      { name: 'S. Rook', minute: 33, team: 'amber' },
      { name: 'P. Quinn', minute: 41, team: 'teal' },
      { name: 'J. Mina', minute: 52, team: 'amber' },
    ];
    state.banner = null;
    state.excitement = 0.4;
    return state;
  }

  return state;
}

function makeConfettiBurst(x, y, count) {
  const colours = ['#f5b301', '#2dd4bf', '#ffffff', '#e63946', '#ffb703'];
  const pieces = [];
  let seed = 1234567;
  const next = () => {
    seed = (seed * 1664525 + 1013904223) >>> 0;
    return seed / 4294967296;
  };
  for (let i = 0; i < count; i++) {
    pieces.push({
      x: x + (next() - 0.5) * 320,
      y: y + (next() - 0.5) * 160 - next() * 60,
      vx: (next() - 0.5) * 60,
      vy: 40 + next() * 80,
      rot: next() * Math.PI * 2,
      rotVel: (next() - 0.5) * 8,
      w: 6 + next() * 6,
      h: 4 + next() * 5,
      colour: colours[Math.floor(next() * colours.length)],
      life: 2 + next(),
    });
  }
  return pieces;
}

export { createCrowd };
