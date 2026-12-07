// Stadium Strikers — everything the eye sees, drawn on one canvas.
// The pitch, the goals, the players, the ball with its shadow, the crowd,
// the scoreboard, the banners and the full-time report.

import { PITCH, TEAMS } from './config.js';
import { clockText } from './world.js';

const STRIPES = ['#2f9e44', '#2b8f3e'];

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function drawPitch(ctx) {
  // Mown stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = STRIPES[i % 2];
    ctx.fillRect(PITCH.left + (i * (PITCH.right - PITCH.left)) / 12, PITCH.top, (PITCH.right - PITCH.left) / 12 + 1, PITCH.bottom - PITCH.top);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2.5;
  ctx.strokeRect(PITCH.left, PITCH.top, PITCH.right - PITCH.left, PITCH.bottom - PITCH.top);
  // Halfway line and centre circle.
  ctx.beginPath();
  ctx.moveTo(PITCH.centerX, PITCH.top);
  ctx.lineTo(PITCH.centerX, PITCH.bottom);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 74, 0, Math.PI * 2);
  ctx.stroke();
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(PITCH.centerX, PITCH.centerY, 4, 0, Math.PI * 2);
  ctx.fill();
  // Penalty boxes and six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const x0 = side === 0 ? PITCH.left : PITCH.right;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(x0, PITCH.centerY - 128, dir * 118, 256);
    ctx.strokeRect(x0, PITCH.centerY - 66, dir * 52, 132);
    // Penalty spot and arc.
    ctx.beginPath();
    ctx.arc(x0 + dir * 84, PITCH.centerY, 4, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(x0 + dir * 84, PITCH.centerY, 62, side === 0 ? -Math.PI / 3.2 : Math.PI - Math.PI / 3.2, side === 0 ? Math.PI / 3.2 : Math.PI + Math.PI / 3.2);
    ctx.stroke();
  }
  // Corner arcs.
  for (const [cx, cy, a0, a1] of [
    [PITCH.left, PITCH.top, 0, Math.PI / 2],
    [PITCH.right, PITCH.top, Math.PI / 2, Math.PI],
    [PITCH.right, PITCH.bottom, Math.PI, Math.PI * 1.5],
    [PITCH.left, PITCH.bottom, Math.PI * 1.5, Math.PI * 2],
  ]) {
    ctx.beginPath();
    ctx.arc(cx, cy, 14, a0, a1);
    ctx.stroke();
  }
}

function drawGoal(ctx, side) {
  const x = side === 0 ? PITCH.left : PITCH.right;
  const dir = side === 0 ? -1 : 1;
  // Net.
  ctx.fillStyle = 'rgba(255,255,255,0.16)';
  ctx.fillRect(x + (dir < 0 ? -PITCH.goalDepth : 0), PITCH.centerY - PITCH.goalHalf, PITCH.goalDepth, PITCH.goalHalf * 2);
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x + dir * (PITCH.goalDepth * i) / 4, PITCH.centerY - PITCH.goalHalf);
    ctx.lineTo(x + dir * (PITCH.goalDepth * i) / 4, PITCH.centerY + PITCH.goalHalf);
    ctx.stroke();
  }
  for (let i = 1; i < 4; i++) {
    ctx.beginPath();
    ctx.moveTo(x, PITCH.centerY - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 4);
    ctx.lineTo(x + dir * PITCH.goalDepth, PITCH.centerY - PITCH.goalHalf + (PITCH.goalHalf * 2 * i) / 4);
    ctx.stroke();
  }
  // Posts and crossbar.
  ctx.strokeStyle = '#ffffff';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.moveTo(x, PITCH.centerY - PITCH.goalHalf);
  ctx.lineTo(x, PITCH.centerY + PITCH.goalHalf);
  ctx.stroke();
}

function drawCrowd(ctx, excitement, tick) {
  // Two stands of dots above and below the pitch; they bounce when excited.
  const colours = ['#fbbf24', '#f87171', '#a78bfa', '#34d399', '#f472b6', '#e2e8f0'];
  for (let row = 0; row < 2; row++) {
    const baseY = row === 0 ? 16 : PITCH.height - 16;
    for (let i = 0; i < 96; i++) {
      const x = 14 + i * 9.8;
      const jump = excitement > 0 ? Math.abs(Math.sin(tick * 0.35 + i * 0.9)) * 9 * excitement : 0;
      ctx.fillStyle = colours[(i * 7 + row * 3) % colours.length];
      ctx.beginPath();
      ctx.arc(x, baseY - jump, 3.4, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawPlayer(ctx, p, controlled, showRing) {
  const team = TEAMS[p.team];
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.25)';
  ctx.beginPath();
  ctx.ellipse(p.x, p.y + 11, 12, 4.5, 0, 0, Math.PI * 2);
  ctx.fill();
  // Controlled-player ring.
  if (controlled) {
    ctx.strokeStyle = '#fde047';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.arc(p.x, p.y, 19, 0, Math.PI * 2);
    ctx.stroke();
  }
  // Body: a kit circle with a darker band and the shirt number.
  ctx.fillStyle = team.colour;
  ctx.beginPath();
  ctx.arc(p.x, p.y, 13, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = team.dark;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = team.trim;
  ctx.font = 'bold 11px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(String(p.number), p.x, p.y + 0.5);
  // Facing tick.
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(p.x + Math.cos(p.facing) * 13, p.y + Math.sin(p.facing) * 13);
  ctx.lineTo(p.x + Math.cos(p.facing) * 18, p.y + Math.sin(p.facing) * 18);
  ctx.stroke();
  // Stamina bar under the controlled player.
  if (controlled) {
    ctx.fillStyle = 'rgba(0,0,0,0.45)';
    ctx.fillRect(p.x - 16, p.y + 20, 32, 5);
    ctx.fillStyle = p.stamina > 30 ? '#4ade80' : '#facc15';
    ctx.fillRect(p.x - 15, p.y + 21, 30 * (p.stamina / 100), 3);
  }
  if (showRing) {
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.font = '10px system-ui, sans-serif';
    ctx.fillText(p.name, p.x, p.y - 22);
  }
}

function drawBall(ctx, ball) {
  // Shadow stays on the grass; the ball rises above it.
  ctx.fillStyle = 'rgba(0,0,0,0.3)';
  ctx.beginPath();
  ctx.ellipse(ball.x, ball.y + 6, 9 - Math.min(4, ball.z * 0.03), 3.5, 0, 0, Math.PI * 2);
  ctx.fill();
  const by = ball.y - ball.z * 0.55;
  ctx.fillStyle = '#ffffff';
  ctx.beginPath();
  ctx.arc(ball.x, by, 8, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#1e293b';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#1e293b';
  ctx.beginPath();
  ctx.arc(ball.x - 2, by - 1, 2.6, 0, Math.PI * 2);
  ctx.fill();
  ctx.beginPath();
  ctx.arc(ball.x + 3.5, by + 2.5, 1.8, 0, Math.PI * 2);
  ctx.fill();
}

function drawScoreboard(ctx, match) {
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  roundRect(ctx, 250, 46, 460, 44, 10);
  ctx.fill();
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[0].colour;
  ctx.fillText('EMBER FOXES', 345, 68);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 24px system-ui, sans-serif';
  ctx.fillText(`${match.score[0]}  -  ${match.score[1]}`, 480, 68);
  ctx.font = 'bold 17px system-ui, sans-serif';
  ctx.fillStyle = TEAMS[1].colour;
  ctx.fillText('AZURE SHARKS', 615, 68);
  // Clock sits under the score in its own pill.
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  roundRect(ctx, 446, 92, 68, 24, 8);
  ctx.fill();
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 14px system-ui, sans-serif';
  ctx.fillText(clockText(match), 480, 104);
}

function drawPowerMeter(ctx, power, x, y) {
  const w = 240;
  const h = 20;
  ctx.fillStyle = 'rgba(15,23,42,0.88)';
  roundRect(ctx, x - w / 2, y, w, h, 10);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.stroke();
  const inner = (w - 12) * power;
  const grad = ctx.createLinearGradient(x - w / 2 + 6, y, x + w / 2 - 6, y);
  grad.addColorStop(0, '#4ade80');
  grad.addColorStop(0.6, '#facc15');
  grad.addColorStop(1, '#ef4444');
  ctx.fillStyle = grad;
  if (inner > 2) {
    roundRect(ctx, x - w / 2 + 6, y + 5, inner, h - 10, 5);
    ctx.fill();
  }
  // Tick marks at quarter power, and the power as a percentage.
  ctx.strokeStyle = 'rgba(255,255,255,0.5)';
  ctx.lineWidth = 1;
  for (let q = 1; q < 4; q++) {
    const tx = x - w / 2 + 6 + ((w - 12) * q) / 4;
    ctx.beginPath();
    ctx.moveTo(tx, y + 4);
    ctx.lineTo(tx, y + h - 4);
    ctx.stroke();
  }
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 12px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText(`SHOT POWER ${Math.round(power * 100)}%`, x, y - 9);
}

function drawBanner(ctx, text, sub, colour) {
  ctx.fillStyle = 'rgba(15,23,42,0.72)';
  ctx.fillRect(0, 218, PITCH.width, 150);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = colour;
  ctx.font = 'bold 64px system-ui, sans-serif';
  ctx.fillText(text, PITCH.centerX, 272);
  ctx.fillStyle = '#ffffff';
  ctx.font = '20px system-ui, sans-serif';
  ctx.fillText(sub, PITCH.centerX, 326);
}

export function drawTitle(ctx, tick) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, 0.25, tick);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  ctx.fillStyle = 'rgba(15,23,42,0.66)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#f97316';
  ctx.font = 'bold 72px system-ui, sans-serif';
  ctx.fillText('STADIUM', PITCH.centerX, 190);
  ctx.fillStyle = '#0ea5e9';
  ctx.fillText('STRIKERS', PITCH.centerX, 262);
  ctx.fillStyle = '#ffffff';
  ctx.font = '22px system-ui, sans-serif';
  ctx.fillText('Ember Foxes  vs  Azure Sharks  ·  5-a-side  ·  2 minutes', PITCH.centerX, 322);
  ctx.font = '17px system-ui, sans-serif';
  ctx.fillStyle = '#fde047';
  const blink = Math.sin(tick * 0.08) > -0.2;
  if (blink) ctx.fillText('Press ENTER or click to kick off', PITCH.centerX, 372);
  ctx.fillStyle = '#e2e8f0';
  ctx.font = '15px system-ui, sans-serif';
  ctx.fillText('WASD / Arrows — move   ·   Space — hold to charge, release to shoot', PITCH.centerX, 428);
  ctx.fillText('X — pass   ·   Shift — sprint   ·   Mouse — aim, click to shoot   ·   P — pause   ·   M — mute', PITCH.centerX, 454);
}

export function drawMatch(ctx, match, view) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, match.goalFlash, view.tick);
  drawPitch(ctx);
  drawGoal(ctx, 0);
  drawGoal(ctx, 1);
  // Players, keeper first so outfielders draw over him at the line.
  const ordered = [...match.players].sort((a, b) => a.role - b.role);
  for (const p of ordered) drawPlayer(ctx, p, p.index === view.controlled, view.showNames);
  drawBall(ctx, match.ball);
  drawScoreboard(ctx, match);
  if (view.charging) drawPowerMeter(ctx, view.chargePower, PITCH.centerX, PITCH.height - 52);
  if (match.phase === 'goal' && match.scorers.length > 0) {
    const last = match.scorers[match.scorers.length - 1];
    const team = TEAMS[last.team];
    drawBanner(ctx, 'GOAL!', `#${last.number} ${last.name}  ·  ${team.name}  ·  ${match.score[0]} - ${match.score[1]}`, team.colour);
  }
  if (view.paused) {
    ctx.fillStyle = 'rgba(15,23,42,0.6)';
    ctx.fillRect(0, 0, PITCH.width, PITCH.height);
    ctx.textAlign = 'center';
    ctx.fillStyle = '#ffffff';
    ctx.font = 'bold 44px system-ui, sans-serif';
    ctx.fillText('PAUSED', PITCH.centerX, PITCH.centerY);
    ctx.font = '17px system-ui, sans-serif';
    ctx.fillText('Press P to resume', PITCH.centerX, PITCH.centerY + 44);
  }
}

export function drawFullTime(ctx, match) {
  ctx.fillStyle = '#0f172a';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  drawCrowd(ctx, 0.3, 40);
  drawPitch(ctx);
  ctx.fillStyle = 'rgba(15,23,42,0.78)';
  ctx.fillRect(0, 0, PITCH.width, PITCH.height);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 54px system-ui, sans-serif';
  ctx.fillText('FULL TIME', PITCH.centerX, 108);
  const winner = match.score[0] === match.score[1] ? null : match.score[0] > match.score[1] ? 0 : 1;
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 30px system-ui, sans-serif';
  ctx.fillText(`${TEAMS[0].name}  ${match.score[0]} - ${match.score[1]}  ${TEAMS[1].name}`, PITCH.centerX, 168);
  ctx.font = '19px system-ui, sans-serif';
  ctx.fillStyle = winner === null ? '#e2e8f0' : TEAMS[winner].colour;
  ctx.fillText(winner === null ? 'A hard-fought draw under the lights.' : `${TEAMS[winner].name} take the night!`, PITCH.centerX, 206);
  ctx.fillStyle = '#ffffff';
  ctx.font = 'bold 18px system-ui, sans-serif';
  ctx.fillText('GOALSCORERS', PITCH.centerX, 252);
  ctx.font = '16px system-ui, sans-serif';
  if (match.scorers.length === 0) {
    ctx.fillStyle = '#cbd5e1';
    ctx.fillText('No goals — the keepers owned this one.', PITCH.centerX, 284);
  } else {
    match.scorers.forEach((s, i) => {
      ctx.fillStyle = TEAMS[s.team].colour;
      ctx.fillText(`${s.minute}'  #${s.number} ${s.name}  (${TEAMS[s.team].short})`, PITCH.centerX, 284 + i * 26);
    });
  }
  const y = 284 + Math.max(1, match.scorers.length) * 26 + 18;
  ctx.fillStyle = '#fde047';
  ctx.font = 'bold 18px system-ui, sans-serif';
  const blink = Math.sin(Date.now() / 300) > -0.2;
  if (blink) ctx.fillText('Press R or click for a rematch', PITCH.centerX, y);
}
