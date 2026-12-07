// The brains: teammates making runs, opponents pressing and marking,
// and both keepers reading the shot. Every decision here is a small rule
// over distances and the ball — no learning, no library, just soccer sense.

import { AI, PITCH, PLAYER } from './config.js';
import { kickBall } from './physics.js';
import { movePlayer, nearestTeammate, passTarget } from './teams.js';

// When each player first took the ball. A carrier holds it for a beat before
// picking a pass: the 0.35 pass roll in runAttackAI runs once a step (60/s),
// so unguarded it fires within ~3 frames and the AI never dribbles at all.
const ballSince = new WeakMap();

/** Where a player should stand when their team has the ball: home spot pulled toward it. */
export function attackingSpot(player, ball) {
  const pull = player.role === 'GK' ? 0.05 : 0.38;
  return {
    x: player.home.x + (ball.x - player.home.x) * pull,
    y: player.home.y + (ball.y - player.home.y) * pull,
  };
}

/** Where a player should stand when defending: between their home spot and the ball. */
export function defendingSpot(player, ball, side) {
  const goalX = side.attackRight ? PITCH.x : PITCH.x + PITCH.w;
  const goalY = PITCH.y + PITCH.h / 2;
  const pull = player.role === 'GK' ? 0.1 : 0.55;
  return {
    x: player.home.x + (ball.x - player.home.x) * pull * 0.6 + (goalX - player.home.x) * 0.12,
    y: player.home.y + (ball.y - player.home.y) * pull * 0.6 + (goalY - player.home.y) * 0.12,
  };
}

function seek(player, target, speed, dt) {
  const dx = target.x - player.x;
  const dy = target.y - player.y;
  const d = Math.hypot(dx, dy);
  if (d < 4) {
    player.vx = 0;
    player.vy = 0;
    return;
  }
  const step = Math.min(speed * dt, d);
  const nx = dx / d;
  const ny = dy / d;
  player.x += nx * step;
  player.y += ny * step;
  player.vx = nx * speed;
  player.vy = ny * speed;
  player.facing = Math.atan2(ny, nx);
}

/**
 * Run one AI-controlled outfield player for a step.
 * `hasBall` is true when their own team owns the ball; `carrier` is the ball's owner.
 */
export function runOutfieldAI(player, side, ball, carrier, hasBall, now, dt) {
  if (player.role === 'GK') return;
  // Not the carrier this step: forget when they last had the ball, so the
  // hold timer in runAttackAI starts fresh the next time they receive it.
  ballSince.delete(player);
  const speed = PLAYER.walkSpeed * 0.92;

  if (hasBall) {
    // Off the ball: push up the pitch and offer a lane, drifting wide of the carrier.
    const spot = attackingSpot(player, ball);
    const dx = spot.x - player.x;
    const dy = spot.y - player.y;
    const d = Math.hypot(dx, dy);
    if (d > 14) seek(player, spot, speed, dt);
    else {
      player.vx = 0;
      player.vy = 0;
    }
    return;
  }

  // Defending: the nearest outfield player presses the carrier; the rest mark space.
  const presser = nearestTeammate(side, ball.x, ball.y);
  if (player === presser && carrier) {
    const d = Math.hypot(carrier.x - player.x, carrier.y - player.y);
    if (d < AI.pressDistance) {
      seek(player, { x: carrier.x, y: carrier.y }, PLAYER.walkSpeed, dt);
      return;
    }
  }
  const spot = defendingSpot(player, ball, side);
  const d = Math.hypot(spot.x - player.x, spot.y - player.y);
  if (d > 14) seek(player, spot, speed, dt);
  else {
    player.vx = 0;
    player.vy = 0;
  }
}

/** The keeper shadows the ball along the goal line and dives at close shots. */
export function runKeeperAI(keeper, side, ball, now, dt) {
  const goalX = side.attackRight ? PITCH.x : PITCH.x + PITCH.w;
  const lineX = side.attackRight
    ? goalX + AI.keeperLine
    : goalX - AI.keeperLine;
  const goalTop = PITCH.y + (PITCH.h - PITCH.goalWidth) / 2;
  const goalBottom = goalTop + PITCH.goalWidth;

  if (keeper.dive > 0) {
    keeper.dive -= dt;
    keeper.y += keeper.diveDir * AI.keeperDive * dt;
    keeper.y = Math.max(goalTop + 8, Math.min(goalBottom - 8, keeper.y));
    return;
  }

  // A fast ball heading for the goal inside the box: dive at its line.
  const ballSpeed = Math.hypot(ball.vx, ball.vy);
  const headingForGoal = side.attackRight ? ball.vx < -120 : ball.vx > 120;
  const nearGoal = Math.abs(ball.x - goalX) < 320;
  if (!ball.owner && ballSpeed > 260 && headingForGoal && nearGoal) {
    keeper.dive = 0.45;
    keeper.diveDir = ball.y > keeper.y ? 1 : -1;
    keeper.y += keeper.diveDir * 30;
    return;
  }

  // Otherwise shuffle along the line, tracking the ball's height on the pitch.
  const targetY = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.42;
  const clampedY = Math.max(goalTop + 6, Math.min(goalBottom - 6, targetY));
  keeper.x += (lineX - keeper.x) * Math.min(1, dt * 6);
  keeper.y += (clampedY - keeper.y) * Math.min(1, dt * 6);
  keeper.facing = side.attackRight ? Math.PI : 0;
}

/**
 * The AI side with the ball: pass when a lane opens, shoot when in range.
 * Returns 'pass' | 'shoot' | null.
 */
export function runAttackAI(carrier, side, ball, now) {
  const goalX = side.attackRight ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  const distGoal = Math.hypot(goalX - carrier.x, goalY - carrier.y);

  if (distGoal < AI.shootDistance && now - carrier.shootAt > AI.shootCooldown) {
    carrier.shootAt = now;
    side.shots += 1;
    const aimY = goalY + (Math.random() - 0.5) * PITCH.goalWidth * 0.6;
    kickBall(ball, carrier.x, carrier.y, goalX, aimY, PLAYER.shotBase + 260, 260);
    return 'shoot';
  }

  const target = passTarget(carrier, side);
  // Only pass once the carrier has held the ball for a beat — otherwise the
  // per-step roll fires almost immediately and the AI never dribbles.
  if (!ballSince.has(carrier)) ballSince.set(carrier, now);
  const heldFor = now - ballSince.get(carrier);
  if (target && heldFor > 0.9 && Math.random() < 0.35) {
    const lead = 0.35;
    kickBall(
      ball,
      carrier.x,
      carrier.y,
      target.x + target.vx * lead,
      target.y + target.vy * lead,
      PLAYER.passSpeed,
    );
    return 'pass';
  }
  return null;
}

/** Dribble the carrier up the pitch, away from the nearest defender. */
export function runCarrierAI(carrier, side, ball, opponents, dt) {
  const goalX = side.attackRight ? PITCH.x + PITCH.w : PITCH.x;
  const goalY = PITCH.y + PITCH.h / 2;
  let dirX = goalX - carrier.x;
  let dirY = (goalY - carrier.y) * 0.4;
  // Swerve away from the closest opponent.
  let nearest = null;
  let nearestD = Infinity;
  for (const o of opponents) {
    const d = Math.hypot(o.x - carrier.x, o.y - carrier.y);
    if (d < nearestD) {
      nearestD = d;
      nearest = o;
    }
  }
  if (nearest && nearestD < 120) {
    dirX += (carrier.x - nearest.x) * 0.8;
    dirY += (carrier.y - nearest.y) * 0.8;
  }
  const len = Math.hypot(dirX, dirY) || 1;
  movePlayer(carrier, { x: dirX / len, y: dirY / len }, PLAYER.walkSpeed * 0.85, dt);
}
