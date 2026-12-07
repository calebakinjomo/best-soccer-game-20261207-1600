// Ball physics: friction, walls, posts, goals and player traps.
// The ball knows nothing about teams or the score — it moves, bounces and
// reports when it crosses a goal line, and the match logic decides the rest.

import { BALL, PITCH, PLAYER } from './config.js';

export const GOAL_NONE = 0;
export const GOAL_LEFT = -1; // ball crossed the left line: right-attacking team scores
export const GOAL_RIGHT = 1; // ball crossed the right line

/** A fresh ball at the centre spot, dead still. */
export function createBall() {
  return {
    x: PITCH.x + PITCH.w / 2,
    y: PITCH.y + PITCH.h / 2,
    vx: 0,
    vy: 0,
    // How high the ball is off the grass (0 = rolling). A charged shot lifts it;
    // the renderer draws the shadow on the ground and the ball above it.
    height: 0,
    heightVel: 0,
    owner: null, // the player currently dribbling, or null when loose
    lastTouch: null, // team id that last touched it (for possession stats)
    dead: 0, // seconds left in the post-kickoff freeze
  };
}

export function resetBall(ball) {
  const fresh = createBall();
  Object.assign(ball, fresh);
}

/** Kick the ball from (x, y) toward (tx, ty) at `speed`, with optional lift. */
export function kickBall(ball, x, y, tx, ty, speed, lift = 0) {
  const dx = tx - x;
  const dy = ty - y;
  const len = Math.hypot(dx, dy) || 1;
  const capped = Math.min(speed, BALL.maxSpeed);
  ball.vx = (dx / len) * capped;
  ball.vy = (dy / len) * capped;
  ball.owner = null;
  ball.heightVel = lift;
  if (ball.heightVel < 0) ball.heightVel = 0;
}

/**
 * Advance the ball one step. Returns GOAL_LEFT / GOAL_RIGHT when it crosses a
 * goal line inside the mouth, GOAL_NONE otherwise. Posts bounce it back.
 */
export function stepBall(ball, dt) {
  if (ball.dead > 0) ball.dead -= dt;

  if (!ball.owner) {
    ball.x += ball.vx * dt;
    ball.y += ball.vy * dt;
    const drag = Math.pow(BALL.friction, dt * 60);
    ball.vx *= drag;
    ball.vy *= drag;
    if (Math.hypot(ball.vx, ball.vy) < 6) {
      ball.vx = 0;
      ball.vy = 0;
    }
  }

  // Lift: rise, then fall back to the grass.
  if (ball.height > 0 || ball.heightVel > 0) {
    ball.height += ball.heightVel * dt;
    ball.heightVel -= 1500 * dt;
    if (ball.height <= 0) {
      ball.height = 0;
      ball.heightVel = 0;
    }
  }

  const top = PITCH.y;
  const bottom = PITCH.y + PITCH.h;
  const left = PITCH.x;
  const right = PITCH.x + PITCH.w;
  const goalTop = PITCH.y + (PITCH.h - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;
  const r = BALL.radius;

  // Goal mouths: inside the posts the ball may cross the line for a goal.
  const inMouth = ball.y > goalTop + r && ball.y < goalBottom - r;
  if (ball.x < left - r) {
    if (inMouth && ball.vx < 0) return GOAL_LEFT;
    ball.x = left - r;
    ball.vx = Math.abs(ball.vx) * 0.6;
  }
  if (ball.x > right + r) {
    if (inMouth && ball.vx > 0) return GOAL_RIGHT;
    ball.x = right + r;
    ball.vx = -Math.abs(ball.vx) * 0.6;
  }
  // Goal frames: the ball stays inside the mouth depth once it is in.
  if (ball.x < left - PITCH.goalDepth) ball.x = left - PITCH.goalDepth;
  if (ball.x > right + PITCH.goalDepth) ball.x = right + PITCH.goalDepth;

  // Touchlines (top and bottom) always bounce, except inside the goal depth.
  const insideGoalDepth = ball.x < left || ball.x > right;
  if (!insideGoalDepth) {
    if (ball.y < top + r) {
      ball.y = top + r;
      ball.vy = Math.abs(ball.vy) * 0.6;
    }
    if (ball.y > bottom - r) {
      ball.y = bottom - r;
      ball.vy = -Math.abs(ball.vy) * 0.6;
    }
  } else {
    // Behind the line, the side netting stops the ball.
    if (ball.y < goalTop + r) {
      ball.y = goalTop + r;
      ball.vy = Math.abs(ball.vy) * 0.4;
    }
    if (ball.y > goalBottom - r) {
      ball.y = goalBottom - r;
      ball.vy = -Math.abs(ball.vy) * 0.4;
    }
  }

  // Posts: four small circles at the mouth corners that bounce the ball.
  const posts = [
    { x: left, y: goalTop },
    { x: left, y: goalBottom },
    { x: right, y: goalTop },
    { x: right, y: goalBottom },
  ];
  for (const post of posts) {
    const dx = ball.x - post.x;
    const dy = ball.y - post.y;
    const d = Math.hypot(dx, dy);
    const min = r + 5;
    if (d > 0 && d < min) {
      const nx = dx / d;
      const ny = dy / d;
      ball.x = post.x + nx * min;
      ball.y = post.y + ny * min;
      const dot = ball.vx * nx + ball.vy * ny;
      if (dot < 0) {
        ball.vx -= 2 * dot * nx;
        ball.vy -= 2 * dot * ny;
        ball.vx *= 0.85;
        ball.vy *= 0.85;
      }
    }
  }
  return GOAL_NONE;
}

/** A loose ball is trapped by the nearest player inside the control radius. */
export function trapBall(ball, players) {
  if (ball.owner || ball.dead > 0) return null;
  const speed = Math.hypot(ball.vx, ball.vy);
  if (speed > 620) return null; // too hot to trap; it must be parried or it flies on
  let best = null;
  let bestD = BALL.controlRadius;
  for (const p of players) {
    if (!p.onPitch) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) {
    ball.owner = best;
    ball.lastTouch = best.team;
    ball.vx = 0;
    ball.vy = 0;
    ball.height = 0;
    ball.heightVel = 0;
  }
  return best;
}

/** Keep the ball glued ahead of its carrier while they dribble. */
export function carryBall(ball, carrier) {
  if (!carrier) return;
  ball.x = carrier.x + Math.cos(carrier.facing) * BALL.dribbleOffset;
  ball.y = carrier.y + Math.sin(carrier.facing) * BALL.dribbleOffset;
  ball.vx = 0;
  ball.vy = 0;
}

/** Players may not run through each other: push overlapping pairs apart. */
export function separatePlayers(players) {
  for (let i = 0; i < players.length; i++) {
    for (let j = i + 1; j < players.length; j++) {
      const a = players[i];
      const b = players[j];
      if (!a.onPitch || !b.onPitch) continue;
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER.radius * 2 - 4;
      if (d > 0 && d < min) {
        const push = (min - d) / 2;
        const nx = dx / d;
        const ny = dy / d;
        a.x -= nx * push;
        a.y -= ny * push;
        b.x += nx * push;
        b.y += ny * push;
      }
    }
  }
}

/** Clamp a player inside the pitch (keepers may step into their goal mouth). */
export function clampToPitch(player) {
  const margin = PLAYER.radius;
  const left = PITCH.x - (player.role === 'GK' ? PITCH.goalDepth : 0) + margin;
  const right = PITCH.x + PITCH.w + (player.role === 'GK' ? PITCH.goalDepth : 0) - margin;
  player.x = Math.max(left, Math.min(right, player.x));
  player.y = Math.max(PITCH.y + margin, Math.min(PITCH.y + PITCH.h - margin, player.y));
}
