// Everything the eye sees: the marked pitch, the goals and nets, the two
// kits, the ball (with its shadow on the grass and its height above it),
// the crowd along both touchlines, the scoreboard, and the screens that
// frame the match — title, half-time, full-time, paused.

import { CROWD_COUNT, CROWD_ROWS, PITCH, PLAYER, VIEW_H, VIEW_W } from './config.js';

const STRIPES = ['#2f9e44', '#2b8f3e'];

/** Build the crowd once: fixed seats with a shirt colour and a phase, so the
 *  same crowd shows every frame and only bounces when the excitement rises. */
export function createCrowd(seed) {
  let s = seed >>> 0 || 1;
  const next = () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
  const palette = ['#e63946', '#f1fa8c', '#a8dadc', '#ffb703', '#e07a5f', '#90be6d', '#f9c74f', '#b5179e', '#4cc9f0', '#ffffff'];
  const fans = [];
  for (let i = 0; i < CROWD_COUNT; i++) {
    const top = i % 2 === 0;
    fans.push({
      x: 40 + next() * (VIEW_W - 80),
      row: Math.floor(next() * CROWD_ROWS),
      top,
      colour: palette[Math.floor(next() * palette.length)],
      phase: next() * Math.PI * 2,
      size: 5 + next() * 3,
    });
  }
  return fans;
}

/** Draw the pitch: mow stripes, lines, boxes, spots, centre circle, goals. */
export function drawPitch(ctx, state) {
  const { x, y, w, h } = PITCH;
  // Grass stripes.
  const stripes = 10;
  for (let i = 0; i < stripes; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(x + (w / stripes) * i, y, w / stripes + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 3;
  // Outer boundary.
  ctx.strokeRect(x, y, w, h);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(x + w / 2, y);
  ctx.lineTo(x + w / 2, y + h);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 78, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath();
  ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(side === 0 ? x : x + w - 150, y + (h - 300) / 2, 150, 300);
    ctx.strokeRect(side === 0 ? x : x + w - 62, y + (h - 170) / 2, 62, 170);
    // Penalty spot.
    ctx.beginPath();
    ctx.arc(gx + dir * 104, y + h / 2, 4, 0, Math.PI * 2);
    ctx.fill();
    // Corner arcs.
    for (const cy of [y, y + h]) {
      ctx.beginPath();
      ctx.arc(gx, cy, 16, 0, Math.PI * 2);
      ctx.stroke();
    }
  }
  drawGoals(ctx, state);
}

/** Goals, posts and nets — the net ripples for a moment after a goal. */
export function drawGoals(ctx, state) {
  const { x, y, w, h, goalDepth, goalWidth } = PITCH;
  const goalTop = y + (h - goalWidth) / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? x : x + w;
    const dir = side === 0 ? -1 : 1;
    const leftGoal = side === 0;
    const rippling = leftGoal ? state.netRippleLeft : state.netRippleRight;
    const wave = rippling > 0 ? Math.sin(rippling * 18) * 4 * rippling : 0;
    // Net: a pale mesh box behind the line.
    ctx.fillStyle = 'rgba(255,255,255,0.16)';
    ctx.fillRect(Math.min(gx, gx + dir * goalDepth), goalTop, goalDepth, goalWidth);
    ctx.strokeStyle = 'rgba(255,255,255,0.55)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      const ny = goalTop + (goalWidth / 5) * i;
      ctx.beginPath();
      ctx.moveTo(gx, ny);
      ctx.lineTo(gx + dir * goalDepth + wave, ny);
      ctx.stroke();
    }
    for (let i = 1; i < 4; i++) {
      const nx = gx + dir * (goalDepth / 4) * i;
      ctx.beginPath();
      ctx.moveTo(nx, goalTop);
      ctx.lineTo(nx, goalTop + goalWidth);
      ctx.stroke();
    }
    // Posts and crossbar.
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 6;
    ctx.lineCap = 'round';
    ctx.beginPath();
    ctx.moveTo(gx, goalTop);
    ctx.lineTo(gx, goalTop + goalWidth);
    ctx.stroke();
    ctx.lineCap = 'butt';
  }
}

/** One player: shadow, kit, shorts, number, direction tick, stamina ring when controlled. */
export function drawPlayer(ctx, p, isControlled) {
  const team = p.team === 'amber'
    ? { shirt: '#f5b301', trim: '#7a5200', shorts: '#1c2733' }
    : { shirt: '#0f8a7a', trim: '#063f38', shorts: '#10262b' };
  const r = PLAYER.radius;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.28)';
  ctx.beginPath();
  ctx.ellipse(p.x + 2, p.y + r * 0.75, r * 0.95, r * 0.4, 0, 0, Math.PI * 2);
  ctx.fill();
  // Body: shirt circle with a darker trim ring.
  ctx.fillStyle = team.trim;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = team.shirt;
  ctx.beginPath();
  ctx.arc(p.x, p.y, r - 2.5, 0, Math.PI * 2);
  ctx.fill();
  // Shorts wedge at the back, facing away from the run direction.
  ctx.fillStyle = team.shorts;
  ctx.beginPath();
  ctx.arc(p.x - Math.cos(p.facing) * r * 0.45, p.y - Math.sin(p.facing) * r * 0.45, r * 0.42, 0, Math.PI * 2);
  ctx.fill();
  // Facing tick: a short nose in the direction of travel.
  ctx.strokeStyle = team.trim;
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * r * 0.5, p.y + Math.sin(p.facing) * r * 0.5);
  ctx.lineTo(p.x + Math.cos(p.facing) * (r + 5), p.y + Math.sin(p.facing) * (r + 5));
  ctx.stroke();
  // Shirt number.
  ctx.fillStyle = '#111111';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Keeper gloves: white cuffs.
  if (p.role === 'GK') {
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + Math.cos(p.facing) * r * 0.9, p.y + Math.sin(p.facing) * r * 0.9, 4, 0, Math.PI * 2);
    ctx.fill();
  }
  // Controlled player: a bright ring and a stamina bar underneath.
  if (isControlled) {
    ctx.strokeStyle = '#ffffff';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, r + 6, 0, Math.PI * 2);
    ctx.stroke();
    const bw = 44;
    const bx = p.x - bw / 2;
    const by = p.y + r + 10;
    ctx.fillStyle = 'rgba(0,0,0,0.55)';
    ctx.fillRect(bx - 1, by - 1, bw + 2, 7);
    ctx.fillStyle = p.stamina > 30 ? '#7CFC00' : '#ff5a3c';
    ctx.fillRect(bx, by, bw * (p.stamina / 100), 5);
  }
}

/** The ball: a shadow on the grass, the ball above it by its height, pentagons when slow. */
export function drawBall(ctx, ball, now) {
  const lift = ball.height;
  const groundY = ball.y;
  const drawY = groundY - lift;
  // Shadow shrinks and fades as the ball rises.
  const shadowScale = Math.max(0.45, 1 - lift / 260);
  ctx.fillStyle = `rgba(0,0,0,${0.3 * shadowScale})`;
  ctx.beginPath();
  ctx.ellipse(ball.x, groundY + 7, 11 * shadowScale, 4.5 * shadowScale, 0, 0, Math.PI * 2);
  ctx.fill();
  // Ball body.
  const r = 9;
  ctx.fillStyle = '#f8f8f2';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, r, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#222222';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  // Spinning pentagon marks — they blur into a ring at speed, which is the point:
  // the ball still reads while it travels.
  const speed = Math.hypot(ball.vx, ball.vy);
  ctx.fillStyle = '#222222';
  const spin = now * (2 + speed / 90);
  for (let i = 0; i < 5; i++) {
    const a = spin + (i * Math.PI * 2) / 5;
    ctx.beginPath();
    ctx.arc(ball.x + Math.cos(a) * r * 0.55, drawY + Math.sin(a) * r * 0.55, 2.1, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.fillStyle = '#222222';
  ctx.beginPath();
  ctx.arc(ball.x, drawY, 2.6, 0, Math.PI * 2);
  ctx.fill();
}

/** The crowd: rows of heads along the top and bottom edges, bouncing with excitement. */
export function drawCrowd(ctx, fans, excitement, now) {
  const bounce = excitement * 5;
  for (const fan of fans) {
    const stripY = fan.top ? 26 + fan.row * 16 : VIEW_H - 26 - fan.row * 16;
    const bob = Math.sin(now * 9 + fan.phase) * bounce * (fan.top ? 1 : -1);
    ctx.fillStyle = fan.colour;
    ctx.beginPath();
    ctx.arc(fan.x, stripY + bob, fan.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,0.35)';
    ctx.beginPath();
    ctx.arc(fan.x - 1.5, stripY + bob - 1, 1.4, 0, Math.PI * 2);
    ctx.fill();
  }
}

/** Confetti pieces falling over the pitch after a goal. */
export function drawConfetti(ctx, pieces) {
  for (const p of pieces) {
    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.fillStyle = p.colour;
    ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    ctx.restore();
  }
}

/** The scoreboard: names, score, clock and half, top centre, always legible. */
export function drawScoreboard(ctx, state) {
  const w = 420;
  const h = 52;
  const x = (VIEW_W - w) / 2;
  const y = 8;
  ctx.fillStyle = 'rgba(8,12,18,0.88)';
  roundRect(ctx, x, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.25)';
  ctx.lineWidth = 1.5;
  roundRect(ctx, x, y, w, h, 10);
  ctx.stroke();
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillStyle = '#f5b301';
  ctx.textAlign = 'right';
  ctx.fillText('AMBER', x + 118, y + h / 2 - 1);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 26px system-ui, sans-serif';
  ctx.fillText(`${state.amber.score} - ${state.teal.score}`, x + w / 2, y + h / 2);
  ctx.fillStyle = '#2dd4bf';
  ctx.textAlign = 'left';
  ctx.font = 'bold 19px system-ui, sans-serif';
  ctx.fillText('TEAL', x + w - 118, y + h / 2 - 1);
  // Clock and half, in a strip under the score.
  ctx.fillStyle = 'rgba(8,12,18,0.88)';
  roundRect(ctx, x + w / 2 - 92, y + h + 4, 184, 26, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.font = 'bold 16px system-ui, sans-serif';
  ctx.fillText(`${clockText(state)}   ·   ${state.half === 1 ? '1ST HALF' : '2ND HALF'}`, x + w / 2, y + h + 18);
}

export function clockText(state) {
  const remaining = Math.max(0, state.clock);
  const m = Math.floor(remaining / 60);
  const s = Math.floor(remaining % 60);
  return `${m}:${String(s).padStart(2, '0')}`;
}

/** Big centre banner text (GOAL!, HALF TIME, FULL TIME) with a dark backing. */
export function drawBanner(ctx, text, sub, colour = '#ffffff') {
  ctx.save();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const w = Math.min(760, 120 + text.length * 34);
  ctx.fillStyle = 'rgba(8,12,18,0.82)';
  roundRect(ctx, (VIEW_W - w) / 2, VIEW_H / 2 - 74, w, 118, 16);
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 3;
  roundRect(ctx, (VIEW_W - w) / 2, VIEW_H / 2 - 74, w, 118, 16);
  ctx.stroke();
  ctx.fillStyle = colour;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(text, VIEW_W / 2, VIEW_H / 2 - 16);
  if (sub) {
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(sub, VIEW_W / 2, VIEW_H / 2 + 30);
  }
  ctx.restore();
}

/** Controls hint along the bottom edge. */
export function drawHint(ctx, text) {
  ctx.save();
  ctx.font = '15px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = 'rgba(8,12,18,0.72)';
  const w = ctx.measureText(text).width + 28;
  roundRect(ctx, (VIEW_W - w) / 2, VIEW_H - 30, w, 22, 11);
  ctx.fill();
  ctx.fillStyle = '#d7dee8';
  ctx.fillText(text, VIEW_W / 2, VIEW_H - 18);
  ctx.restore();
}

/** Title screen: the game's name, the two kits, and how to play. */
export function drawTitle(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,16,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('SUNDAY LEAGUE', VIEW_W / 2, 190);
  ctx.fillStyle = '#2dd4bf';
  ctx.fillText('STRIKERS', VIEW_W / 2, 268);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText('5-a-side · Amber Athletic vs Teal Town · two 3-minute halves', VIEW_W / 2, 322);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = '#d7dee8';
  const lines = [
    'WASD / Arrows — move     J / Z — pass     K / X — shoot (hold to charge)',
    'L / Shift — sprint (drains stamina)     Space — tackle     Click a teammate to switch',
    'P — pause     M — mute     R — restart',
  ];
  lines.forEach((line, i) => ctx.fillText(line, VIEW_W / 2, 392 + i * 34));
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const pulse = 0.75 + Math.sin(state.now * 3) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('Press Enter or click to kick off', VIEW_W / 2, 540);
  ctx.restore();
}

/** Full-time result screen: score, scorers, shots, possession, play again. */
export function drawResult(ctx, state) {
  ctx.fillStyle = 'rgba(6,10,16,0.82)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.save();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 58px system-ui, sans-serif';
  ctx.fillText('FULL TIME', VIEW_W / 2, 130);
  const winner =
    state.amber.score > state.teal.score ? 'AMBER ATHLETIC WIN!' :
    state.teal.score > state.amber.score ? 'TEAL TOWN WIN!' : 'IT ENDS ALL SQUARE!';
  ctx.fillStyle = state.amber.score === state.teal.score ? '#ffffff' : '#f5b301';
  ctx.font = 'bold 34px system-ui, sans-serif';
  ctx.fillText(winner, VIEW_W / 2, 196);
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillStyle = '#ffffff';
  ctx.fillText(`AMBER ${state.amber.score}  —  ${state.teal.score} TEAL`, VIEW_W / 2, 268);
  // Scorers.
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillStyle = '#d7dee8';
  const scorers = state.scorers.length > 0
    ? state.scorers.map((s) => `${s.name} ${s.minute}'`).join('   ·   ')
    : 'No goals — a keeper’s afternoon.';
  ctx.fillText(scorers, VIEW_W / 2, 322);
  // Stats table.
  const rows = [
    ['Shots', String(state.amber.shots), String(state.teal.shots)],
    ['Possession', `${possessionPct(state, 'amber')}%`, `${possessionPct(state, 'teal')}%`],
    ['Passes', String(state.amber.passes), String(state.teal.passes)],
  ];
  ctx.font = 'bold 20px system-ui, sans-serif';
  const tableY = 380;
  ctx.fillStyle = '#8b98a8';
  ctx.fillText('AMBER', VIEW_W / 2 - 170, tableY);
  ctx.fillText('TEAL', VIEW_W / 2 + 170, tableY);
  rows.forEach((row, i) => {
    const y = tableY + 44 + i * 40;
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 20px system-ui, sans-serif';
    ctx.fillText(row[0], VIEW_W / 2, y);
    ctx.font = '20px system-ui, sans-serif';
    ctx.fillText(row[1], VIEW_W / 2 - 170, y);
    ctx.fillText(row[2], VIEW_W / 2 + 170, y);
  });
  ctx.fillStyle = '#f5b301';
  ctx.font = 'bold 26px system-ui, sans-serif';
  const pulse = 0.75 + Math.sin(state.now * 3) * 0.25;
  ctx.globalAlpha = pulse;
  ctx.fillText('Press R or Enter to play again', VIEW_W / 2, 600);
  ctx.restore();
}

export function possessionPct(state, teamId) {
  const total = state.amber.possession + state.teal.possession;
  if (total <= 0) return 50;
  const value = teamId === 'amber' ? state.amber.possession : state.teal.possession;
  return Math.round((value / total) * 100);
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}
