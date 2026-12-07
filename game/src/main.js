// SUNDAY LEAGUE STRIKERS — boot and the one loop.
// Input is read every frame, the match advances in fixed 1/60 s steps, and
// the renderer paints what is there. The match moves between four screens:
// title, play, paused and over — with kickoff, goals, half-time and
// full-time in between. ?shot=cover|goal|kickoff|fulltime stages a frozen
// scene for a screenshot instead of running the loop.

import { HALF_SECONDS, MATCH_SECONDS, PITCH, PLAYER, STEP, VIEW_H, VIEW_W } from './config.js';
import { createInput, wasPressed, clearPressed, moveDirection, ACTION_PASS, ACTION_SHOOT, ACTION_TACKLE, ACTION_PAUSE, ACTION_MUTE, ACTION_RESTART, ACTION_CONFIRM } from './input.js';
import { createBall, resetBall, kickBall, stepBall, trapBall, carryBall, separatePlayers, clampToPitch, GOAL_LEFT, GOAL_RIGHT } from './physics.js';
import { createSide, lineUp, kickoffTaker, movePlayer, spendStamina, nearestTeammate, passTarget, setControlled, controlledPlayer, autoSwitch } from './teams.js';
import { runOutfieldAI, runKeeperAI, runAttackAI, runCarrierAI } from './ai.js';
import { createCrowd, drawPitch, drawPlayer, drawBall, drawCrowd, drawConfetti, drawScoreboard, drawBanner, drawHint, drawTitle, drawResult, clockText } from './render.js';
import { stageShot } from './shots.js';
import { ensureAudio, cheer, thump, whistle, goalHorn, toggleMute } from './audio.js';

const MAX_FRAME = 0.25; // a longer stall (a hidden tab) is dropped, not replayed
const HINT = 'WASD move · J pass · K shoot (hold to charge) · L sprint · Space tackle · Click a teammate to switch · P pause · M mute · R restart';

const params = new URLSearchParams(window.location.search);
const shotKind = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const seed = Number.isInteger(seedParam) ? seedParam : 20261207;

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);

function freshState() {
  const amber = createSide('amber', true);
  const teal = createSide('teal', false);
  lineUp(amber);
  lineUp(teal);
  const state = {
    screen: 'title',
    now: 0,
    clock: MATCH_SECONDS,
    half: 1,
    amber,
    teal,
    ball: createBall(),
    crowd: createCrowd(seed),
    confetti: [],
    banner: null,
    excitement: 0.15,
    netRippleLeft: 0,
    netRippleRight: 0,
    goalTimer: 0,
    halfTimer: 0,
    kickoffFreeze: 0,
    scorers: [],
    charge: 0,
    charging: false,
    lastKickoffTeam: 'teal',
  };
  setControlled(amber, amber.players[4]);
  return state;
}

let state = freshState();

/** Put the ball at the centre spot with `teamId` kicking off. */
function kickoff(state, teamId) {
  const kicking = teamId === 'amber' ? state.amber : state.teal;
  lineUp(state.amber);
  lineUp(state.teal);
  resetBall(state.ball);
  const taker = kickoffTaker(kicking);
  state.ball.owner = taker;
  state.ball.lastTouch = teamId;
  state.ball.dead = 0.7;
  state.kickoffFreeze = 0.7;
  const controlled = teamId === 'amber' ? taker : nearestTeammate(state.amber, state.ball.x, state.ball.y);
  setControlled(state.amber, controlled);
  state.lastKickoffTeam = teamId;
  state.banner = null;
}

function startMatch() {
  state = freshState();
  state.screen = 'play';
  kickoff(state, 'amber');
  whistle(1);
  announce('Kick off. Amber Athletic against Teal Town.');
}

function minuteOf(state) {
  return Math.floor((MATCH_SECONDS - state.clock) / 60) + 1;
}

function onGoal(state, sideScored) {
  const scorer = sideScored === 'amber' ? state.amber : state.teal;
  const conceding = sideScored === 'amber' ? state.teal : state.amber;
  scorer.score += 1;
  const carrier = state.ball.lastTouch === sideScored ? state.ball.owner : null;
  const name = carrier ? carrier.name : (sideScored === 'amber' ? 'J. Mina' : 'L. Voss');
  state.scorers.push({ name, minute: minuteOf(state), team: sideScored });
  state.banner = { text: 'GOAL!', sub: `${name}  ·  ${scorer.team.fullName}`, colour: '#f5b301', until: state.now + 2.6 };
  state.goalTimer = 2.6;
  state.excitement = 1;
  if (sideScored === 'amber') state.netRippleRight = 1;
  else state.netRippleLeft = 1;
  spawnConfetti(state, sideScored);
  goalHorn();
  cheer(1);
  whistle(1);
  announce(`Goal! ${name} scores for ${scorer.team.fullName}. ${state.amber.score} - ${state.teal.score}.`);
}

function spawnConfetti(state, sideScored) {
  const gx = sideScored === 'amber' ? PITCH.x + PITCH.w : PITCH.x;
  const colours = ['#f5b301', '#2dd4bf', '#ffffff', '#e63946', '#ffb703'];
  state.confetti = [];
  let s = (seed + state.amber.score * 97 + state.teal.score * 13) >>> 0;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  for (let i = 0; i < 120; i++) {
    state.confetti.push({
      x: gx + (next() - 0.5) * 200,
      y: PITCH.y + PITCH.h / 2 + (next() - 0.5) * 260,
      vx: (next() - 0.5) * 90,
      vy: 50 + next() * 110,
      rot: next() * Math.PI * 2,
      rotVel: (next() - 0.5) * 9,
      w: 6 + next() * 6,
      h: 4 + next() * 5,
      colour: colours[Math.floor(next() * colours.length)],
      life: 2.4 + next(),
    });
  }
}

function onHalfTime(state) {
  state.half = 2;
  state.halfTimer = 2.2;
  state.banner = { text: 'HALF TIME', sub: `Amber ${state.amber.score} - ${state.teal.score} Teal · teams swap ends`, colour: '#ffffff', until: state.now + 2.2 };
  whistle(2);
  announce(`Half time. Amber ${state.amber.score}, Teal ${state.teal.score}.`);
}

function onFullTime(state) {
  state.screen = 'over';
  state.banner = null;
  whistle(3);
  cheer(0.6);
  announce(`Full time. Amber ${state.amber.score}, Teal ${state.teal.score}.`);
}

/** The controlled Amber player: move, sprint, pass, shoot, tackle, switch. */
function runPlayerControl(state, dt) {
  const me = controlledPlayer(state.amber);
  if (!me) return;
  const ball = state.ball;

  // Click a teammate to switch to them; click the pitch to aim a pass there.
  if (input.pointer.clicked) {
    input.pointer.clicked = false;
    const px = input.pointer.clickX;
    const py = input.pointer.clickY;
    let clickedMate = null;
    let bestD = 34;
    for (const p of state.amber.players) {
      const d = Math.hypot(p.x - px, p.y - py);
      if (d < bestD) {
        bestD = d;
        clickedMate = p;
      }
    }
    if (clickedMate) {
      setControlled(state.amber, clickedMate);
      ensureAudio();
    } else if (ball.owner === me && state.screen === 'play') {
      const lead = 0.3;
      kickBall(ball, me.x, me.y, px, py, PLAYER.passSpeed, 0);
      state.amber.passes += 1;
      thump(0.8);
      autoSwitch(state.amber, ball);
    }
  }

  const dir = moveDirection(input);
  const wantSprint = input.sprint && dir !== null;
  const sprinting = spendStamina(me, wantSprint, dt);
  const speed = sprinting ? PLAYER.sprintSpeed : PLAYER.walkSpeed;
  if (dir) movePlayer(me, dir, speed, dt);
  else {
    me.vx = 0;
    me.vy = 0;
  }
  clampToPitch(me);

  // Pass to the teammate best placed ahead of the carrier.
  if (wasPressed(input, ACTION_PASS) && ball.owner === me) {
    const target = passTarget(me, state.amber);
    if (target) {
      const lead = 0.35;
      kickBall(ball, me.x, me.y, target.x + target.vx * lead, target.y + target.vy * lead, PLAYER.passSpeed, 0);
      state.amber.passes += 1;
      thump(0.8);
      setControlled(state.amber, target);
    }
  }

  // Shoot: hold K to charge, release to strike. A tap is a quick low shot.
  if (wasPressed(input, ACTION_SHOOT) && ball.owner === me) {
    state.charging = true;
    state.charge = 0;
  }
  if (state.charging) {
    if (input.shootHeld && ball.owner === me) {
      state.charge = Math.min(1, state.charge + dt / PLAYER.chargeTime);
    } else {
      state.charging = false;
      if (ball.owner === me) {
        const goalX = state.amber.attackRight ? PITCH.x + PITCH.w : PITCH.x;
        const goalY = PITCH.y + PITCH.h / 2;
        const aimY = goalY + (Math.random() - 0.5) * PITCH.goalWidth * 0.7;
        const power = PLAYER.shotBase + PLAYER.shotCharge * state.charge;
        kickBall(ball, me.x, me.y, goalX, aimY, power, 140 + 320 * state.charge);
        state.amber.shots += 1;
        thump(1);
        cheer(0.25);
      }
      state.charge = 0;
    }
  }

  // Tackle: poke the ball loose when close to the carrier, or lunge at a loose ball.
  if (wasPressed(input, ACTION_TACKLE) && state.now - me.tackleAt > PLAYER.tackleCooldown) {
    me.tackleAt = state.now;
    thump(0.6);
    if (ball.owner && ball.owner.team === 'teal') {
      const d = Math.hypot(ball.owner.x - me.x, ball.owner.y - me.y);
      if (d < PLAYER.tackleRange + 14) {
        const away = Math.atan2(ball.owner.y - me.y, ball.owner.x - me.x);
        kickBall(ball, ball.owner.x, ball.owner.y, ball.owner.x + Math.cos(away) * 90, ball.owner.y + Math.sin(away) * 90, 320, 0);
        ball.lastTouch = 'amber';
        autoSwitch(state.amber, ball);
      }
    }
  }
}

/** The keeper parries a shot that is too hot to trap. */
function keeperParry(state) {
  const ball = state.ball;
  if (ball.owner) return;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed < 300) return;
  for (const side of [state.amber, state.teal]) {
    const keeper = side.players[0];
    const d = Math.hypot(keeper.x - ball.x, keeper.y - ball.y);
    if (d < 34) {
      const away = Math.atan2(ball.y - keeper.y, ball.x - keeper.x);
      const out = side.attackRight ? Math.PI : 0;
      const dir = Math.abs(away - out) < 1.2 ? away : out + (Math.random() - 0.5) * 0.9;
      kickBall(ball, ball.x, ball.y, ball.x + Math.cos(dir) * 120, ball.y + Math.sin(dir) * 120, speed * 0.45, 0);
      ball.lastTouch = side.teamId;
      keeper.dive = 0.3;
      keeper.diveDir = ball.y > keeper.y ? 1 : -1;
      thump(0.9);
      cheer(0.4);
      return;
    }
  }
}

function stepMatch(state, dt) {
  state.now += dt;
  const ball = state.ball;

  // Timers.
  if (state.goalTimer > 0) {
    state.goalTimer -= dt;
    if (state.goalTimer <= 0) {
      const conceding = state.amber.score + state.teal.score > 0
        ? (state.scorers[state.scorers.length - 1].team === 'amber' ? 'teal' : 'amber')
        : state.lastKickoffTeam;
      kickoff(state, conceding);
    }
  }
  if (state.halfTimer > 0) {
    state.halfTimer -= dt;
    if (state.halfTimer <= 0) {
      state.amber.attackRight = !state.amber.attackRight;
      state.teal.attackRight = !state.teal.attackRight;
      kickoff(state, 'amber');
      whistle(1);
    }
  }
  if (state.kickoffFreeze > 0) state.kickoffFreeze -= dt;
  if (state.banner && state.now > state.banner.until) state.banner = null;
  if (state.netRippleLeft > 0) state.netRippleLeft = Math.max(0, state.netRippleLeft - dt * 0.7);
  if (state.netRippleRight > 0) state.netRippleRight = Math.max(0, state.netRippleRight - dt * 0.7);
  state.excitement = Math.max(0.15, state.excitement - dt * 0.08);

  // Confetti falls and fades.
  for (const p of state.confetti) {
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.rot += p.rotVel * dt;
    p.life -= dt;
  }
  state.confetti = state.confetti.filter((p) => p.life > 0 && p.y < VIEW_H);

  const frozen = state.goalTimer > 0 || state.halfTimer > 0 || state.kickoffFreeze > 0;
  if (frozen) {
    // During a freeze the players hold still; only the ball's net ripple moves.
    if (ball.owner) carryBall(ball, ball.owner);
    return;
  }

  // The clock runs only while the ball is live.
  state.clock -= dt;
  if (state.half === 1 && state.clock <= HALF_SECONDS) {
    state.clock = HALF_SECONDS;
    onHalfTime(state);
    return;
  }
  if (state.clock <= 0) {
    state.clock = 0;
    onFullTime(state);
    return;
  }

  // Possession: whoever owns the ball owns the minute.
  if (ball.owner) {
    if (ball.owner.team === 'amber') state.amber.possession += dt;
    else state.teal.possession += dt;
  }

  runPlayerControl(state, dt);

  // AI: every non-controlled player thinks.
  const amberHasBall = ball.owner && ball.owner.team === 'amber';
  const tealHasBall = ball.owner && ball.owner.team === 'teal';
  for (const p of state.amber.players) {
    if (p.controlled) continue;
    if (p.role === 'GK') runKeeperAI(p, state.amber, ball, state.now, dt);
    else if (amberHasBall && ball.owner === p) runCarrierAI(p, state.amber, ball, state.teal.players, dt);
    else runOutfieldAI(p, state.amber, ball, ball.owner, amberHasBall, state.now, dt);
    clampToPitch(p);
  }
  for (const p of state.teal.players) {
    if (p.role === 'GK') runKeeperAI(p, state.teal, ball, state.now, dt);
    else if (tealHasBall && ball.owner === p) {
      runCarrierAI(p, state.teal, ball, state.amber.players, dt);
      const act = runAttackAI(p, state.teal, ball, state.now);
      if (act === 'pass') thump(0.7);
      if (act === 'shoot') thump(1);
    } else runOutfieldAI(p, state.teal, ball, ball.owner, tealHasBall, state.now, dt);
    clampToPitch(p);
  }

  // Ball: carry, fly, trap, parry, goals.
  if (ball.owner) carryBall(ball, ball.owner);
  const goal = stepBall(ball, dt);
  if (goal === GOAL_LEFT || goal === GOAL_RIGHT) {
    const scored = goal === GOAL_LEFT
      ? (state.amber.attackRight ? 'teal' : 'amber')
      : (state.amber.attackRight ? 'amber' : 'teal');
    onGoal(state, scored);
    return;
  }
  keeperParry(state);
  const trapped = trapBall(ball, [...state.amber.players, ...state.teal.players]);
  if (trapped) {
    if (trapped.team === 'amber') setControlled(state.amber, trapped);
    else autoSwitch(state.amber, ball);
  }

  separatePlayers([...state.amber.players, ...state.teal.players]);
  for (const p of [...state.amber.players, ...state.teal.players]) clampToPitch(p);
}

function render(state) {
  ctx.clearRect(0, 0, VIEW_W, VIEW_H);
  // Crowd strips first, behind the pitch.
  ctx.fillStyle = '#171d26';
  ctx.fillRect(0, 0, VIEW_W, PITCH.y - 14);
  ctx.fillRect(0, PITCH.y + PITCH.h + 14, VIEW_W, VIEW_H - PITCH.y - PITCH.h - 14);
  drawCrowd(ctx, state.crowd, state.excitement, state.now);
  drawPitch(ctx, state);
  drawConfetti(ctx, state.confetti);

  const allPlayers = [...state.teal.players, ...state.amber.players];
  // The ball is drawn after the players it sits behind, before the carrier's ring.
  for (const p of allPlayers) drawPlayer(ctx, p, p.controlled);
  drawBall(ctx, state.ball, state.now);

  // Charge bar above the controlled player while a shot is being wound up.
  if (state.charging) {
    const me = controlledPlayer(state.amber);
    if (me) {
      const bw = 52;
      ctx.fillStyle = 'rgba(0,0,0,0.6)';
      ctx.fillRect(me.x - bw / 2 - 1, me.y - 34, bw + 2, 9);
      ctx.fillStyle = state.charge > 0.66 ? '#ff5a3c' : state.charge > 0.33 ? '#ffb703' : '#7CFC00';
      ctx.fillRect(me.x - bw / 2, me.y - 33, bw * state.charge, 7);
    }
  }

  drawScoreboard(ctx, state);
  if (state.banner) drawBanner(ctx, state.banner.text, state.banner.sub, state.banner.colour);
  if (state.screen === 'play') drawHint(ctx, HINT);
  if (state.screen === 'title') drawTitle(ctx, state);
  if (state.screen === 'paused') {
    ctx.fillStyle = 'rgba(6,10,16,0.6)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    drawBanner(ctx, 'PAUSED', 'Press P to carry on  ·  R to restart', '#ffffff');
  }
  if (state.screen === 'over') drawResult(ctx, state);
}

function announce(text) {
  if (status) status.textContent = text;
}

function step(state, dt) {
  if (state.screen === 'title') {
    state.now += dt;
    if (wasPressed(input, ACTION_CONFIRM) || input.pointer.clicked) {
      input.pointer.clicked = false;
      ensureAudio();
      startMatch();
    }
    return;
  }
  if (state.screen === 'over') {
    state.now += dt;
    if (wasPressed(input, ACTION_RESTART) || wasPressed(input, ACTION_CONFIRM)) startMatch();
    return;
  }
  if (state.screen === 'paused') {
    state.now += dt;
    if (wasPressed(input, ACTION_PAUSE)) {
      state.screen = 'play';
      clearPressed(input);
    }
    if (wasPressed(input, ACTION_RESTART)) startMatch();
    return;
  }
  // Screen is 'play'.
  if (wasPressed(input, ACTION_PAUSE)) {
    state.screen = 'paused';
    clearPressed(input);
    return;
  }
  if (wasPressed(input, ACTION_MUTE)) toggleMute();
  if (wasPressed(input, ACTION_RESTART)) {
    startMatch();
    return;
  }
  stepMatch(state, dt);
}

// ---- boot ----

function paintShot() {
  stageShot(state, shotKind);
  render(state);
  render(state);
  window.__shotReady = true;
}

if (shotKind) {
  // A staged screenshot: freeze the match in the chosen scene and paint it.
  state.screen = 'play';
  // Kickoff positions first, so every shot starts from a real formation.
  kickoff(state, 'amber');
  paintShot();
} else {
  let last = performance.now();
  let acc = 0;
  function frame(nowMs) {
    requestAnimationFrame(frame);
    const frameDt = Math.min(MAX_FRAME, (nowMs - last) / 1000);
    last = nowMs;
    acc += frameDt;
    let guard = 0;
    while (acc >= STEP && guard < 8) {
      step(state, STEP);
      acc -= STEP;
      guard += 1;
    }
    if (guard === 8) acc = 0;
    render(state);
  }
  requestAnimationFrame(frame);
}

// Hooks for play-testing from the console or a scripted browser run.
// They only read and drive the same state the game itself uses.
window.__game = {
  // A getter, not a snapshot: startMatch() replaces the state object, and
  // a probe holding the old one would read a match that never started.
  get state() {
    return state;
  },
  start: startMatch,
  scoreGoal(teamId) {
    if (state.screen !== 'play') return false;
    onGoal(state, teamId);
    return true;
  },
  setClock(seconds) {
    state.clock = seconds;
  },
  kickoff(teamId) {
    kickoff(state, teamId);
  },
  teleportBall(x, y) {
    state.ball.owner = null;
    state.ball.x = x;
    state.ball.y = y;
    state.ball.vx = 0;
    state.ball.vy = 0;
  },
  giveBallTo(playerIndex, teamId = 'amber') {
    const side = teamId === 'amber' ? state.amber : state.teal;
    const p = side.players[playerIndex];
    state.ball.owner = p;
    state.ball.lastTouch = teamId;
    if (teamId === 'amber') setControlled(state.amber, p);
    return p;
  },
  clockText() {
    return clockText(state);
  },
};
