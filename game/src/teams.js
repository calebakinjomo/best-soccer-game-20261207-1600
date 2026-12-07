// The two squads: who they are, where they stand, who you control.
// A player is a plain record — position, facing, stamina, role — and this
// module owns creating a side, lining it up for kickoff, switching control
// between teammates, and spending/regenerating stamina.

import { FORMATION, NUMBERS, PITCH, PLAYER, ROLES, TEAMS } from './config.js';

/** Build one five-player side. `attackRight` is true when the team attacks the right goal. */
export function createSide(teamId, attackRight) {
  const team = TEAMS[teamId];
  const players = [];
  for (let i = 0; i < 5; i++) {
    players.push({
      team: teamId,
      index: i,
      role: ROLES[i],
      number: NUMBERS[teamId][i],
      name: teamName(teamId, i),
      x: 0,
      y: 0,
      vx: 0,
      vy: 0,
      facing: attackRight ? 0 : Math.PI, // face the goal you attack
      stamina: 100,
      sprinting: false,
      tackleAt: -99,
      shootAt: -99,
      controlled: false,
      onPitch: true,
      home: { x: 0, y: 0 }, // formation spot, set by lineUp
      dive: 0, // keeper dive timer: >0 while mid-dive
      diveDir: 0,
    });
  }
  return { teamId, team, attackRight, players, score: 0, shots: 0, passes: 0, possession: 0 };
}

function teamName(teamId, i) {
  const amber = ['O. Banks', 'T. Cole', 'M. Ade', 'S. Rook', 'J. Mina'];
  const teal = ['K. Fenn', 'D. Osei', 'R. Hall', 'P. Quinn', 'L. Voss'];
  return teamId === 'amber' ? amber[i] : teal[i];
}

/** Line a side up in its formation, mirrored when it attacks left. */
export function lineUp(side) {
  side.players.forEach((p, i) => {
    const spot = FORMATION[i];
    const fx = side.attackRight ? spot.x : 1 - spot.x;
    p.x = PITCH.x + fx * PITCH.w;
    p.y = PITCH.y + spot.y * PITCH.h;
    p.home = { x: p.x, y: p.y };
    p.facing = side.attackRight ? 0 : Math.PI;
    p.vx = 0;
    p.vy = 0;
    p.dive = 0;
    p.onPitch = true;
  });
}

/** The forward nearest the centre spot takes the kickoff. */
export function kickoffTaker(side) {
  let best = side.players[4];
  let bestD = Infinity;
  for (const p of side.players) {
    if (p.role === 'GK') continue;
    const d = Math.hypot(p.x - (PITCH.x + PITCH.w / 2), p.y - (PITCH.y + PITCH.h / 2));
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** Move a player by a direction and speed for one step, then clamp to the pitch. */
export function movePlayer(player, dir, speed, dt) {
  player.x += dir.x * speed * dt;
  player.y += dir.y * speed * dt;
  player.vx = dir.x * speed;
  player.vy = dir.y * speed;
  if (dir.x !== 0 || dir.y !== 0) player.facing = Math.atan2(dir.y, dir.x);
}

/** Spend stamina while sprinting, refill it while walking. Returns true when a sprint is allowed. */
export function spendStamina(player, sprinting, dt) {
  if (sprinting && player.stamina > 1) {
    player.stamina = Math.max(0, player.stamina - PLAYER.sprintDrain * dt);
    player.sprinting = true;
    return true;
  }
  player.sprinting = false;
  player.stamina = Math.min(100, player.stamina + PLAYER.regen * dt);
  return false;
}

/** The nearest teammate to a point, optionally skipping one player. */
export function nearestTeammate(side, x, y, skip = null) {
  let best = null;
  let bestD = Infinity;
  for (const p of side.players) {
    if (p === skip || !p.onPitch) continue;
    const d = Math.hypot(p.x - x, p.y - y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return best;
}

/** The teammate best placed to receive a pass in the direction the carrier faces. */
export function passTarget(carrier, side) {
  let best = null;
  let bestScore = -Infinity;
  for (const p of side.players) {
    if (p === carrier || !p.onPitch) continue;
    const dx = p.x - carrier.x;
    const dy = p.y - carrier.y;
    const dist = Math.hypot(dx, dy);
    if (dist < 30 || dist > 620) continue;
    // Prefer teammates ahead of the carrier, and nearer ones over far ones.
    const ahead = (dx * Math.cos(carrier.facing) + dy * Math.sin(carrier.facing)) / dist;
    const score = ahead * 2 - dist / 620;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

/** Give control to `player` and take it from everyone else on the side. */
export function setControlled(side, player) {
  for (const p of side.players) p.controlled = false;
  if (player) player.controlled = true;
  return player;
}

/** The currently controlled player on a side, or null. */
export function controlledPlayer(side) {
  return side.players.find((p) => p.controlled) ?? null;
}

/** Switch control to the teammate nearest the ball (used after a pass or a turnover). */
export function autoSwitch(side, ball) {
  const next = nearestTeammate(side, ball.x, ball.y);
  return setControlled(side, next);
}
