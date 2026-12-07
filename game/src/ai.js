// Stadium Strikers — team brains.
// planTeam looks at the match and returns one order per player of a team:
// { mx, my, sprint, shoot, power, aimX, aimY, pass, target, tackle }.
// The same brain drives the opponent, the user's teammates, and both sides
// of the headless check, so the sim and the screen never disagree.

import { PITCH, PHYSICS } from './config.js';

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

function toward(ax, ay, bx, by) {
  const d = Math.hypot(bx - ax, by - ay) || 1;
  return { mx: (bx - ax) / d, my: (by - ay) / d };
}

function goalOf(team) {
  return team === 0 ? PITCH.goalRightX : PITCH.goalLeftX;
}

function ownGoalOf(team) {
  return team === 0 ? PITCH.goalLeftX : PITCH.goalRightX;
}

function nearestOpponent(match, team, x, y) {
  let best = null;
  let bestD = 1e9;
  for (const p of match.players) {
    if (p.team === team) continue;
    const d = dist(p.x, p.y, x, y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  return { player: best, d: bestD };
}

function bestPassTarget(match, carrier) {
  let best = null;
  let bestScore = -1e9;
  for (const p of match.players) {
    if (p.team !== carrier.team || p.index === carrier.index) continue;
    const forward = carrier.team === 0 ? p.x - carrier.x : carrier.x - p.x;
    const open = nearestOpponent(match, carrier.team, p.x, p.y).d;
    const d = dist(carrier.x, carrier.y, p.x, p.y);
    const score = forward * 1.6 + open * 1.1 - d * 0.35;
    if (score > bestScore) {
      bestScore = score;
      best = p;
    }
  }
  return best;
}

function aimAtGoal(match, shooter) {
  const gx = goalOf(shooter.team);
  const keeper = match.players.find((p) => p.team !== shooter.team && p.role === 0);
  const farPost = keeper && keeper.y > PITCH.centerY ? PITCH.centerY - 26 : PITCH.centerY + 26;
  const ay = clamp(farPost, PITCH.centerY - PITCH.goalHalf + 8, PITCH.centerY + PITCH.goalHalf - 8);
  return { aimX: gx, aimY: ay };
}

function orderFor(match, p) {
  const ball = match.ball;
  const team = p.team;
  const gx = goalOf(team);
  const ownGx = ownGoalOf(team);
  const order = { mx: 0, my: 0, sprint: false, shoot: false, power: 0.7, aimX: gx, aimY: PITCH.centerY, pass: false, target: null, tackle: false };
  const carrier = ball.owner !== null ? match.players[ball.owner] : null;
  const ourBall = carrier !== null && carrier.team === team;
  const ballFree = ball.owner === null;

  // --- the keeper: guard the line, rush a close ball, clear when he has it.
  if (p.role === 0) {
    if (p.hasBall) {
      const target = bestPassTarget(match, p);
      if (target) {
        const aim = { aimX: target.x, aimY: target.y };
        return { ...order, shoot: true, power: 0.9, aimX: aim.x, aimY: aim.y };
      }
      return { ...order, shoot: true, power: 0.9, aimX: team === 0 ? 700 : 260, aimY: PITCH.centerY };
    }
    const dir = team === 0 ? 1 : -1;
    const guardX = ownGx + dir * 30;
    const guardY = clamp(ball.y, PITCH.centerY - 58, PITCH.centerY + 58);
    const ballNear = dist(p.x, p.y, ball.x, ball.y) < 120;
    const tx = ballNear ? ball.x : guardX;
    const ty = ballNear ? ball.y : guardY;
    const move = toward(p.x, p.y, tx, ty);
    if (dist(p.x, p.y, tx, ty) > 6) {
      order.mx = move.mx;
      order.my = move.my;
    }
    return order;
  }

  // --- the carrier: shoot when close, pass when pressed, dribble otherwise.
  if (p.hasBall) {
    const dGoal = dist(p.x, p.y, gx, PITCH.centerY);
    const press = nearestOpponent(match, team, p.x, p.y);
    // Shoot only inside 280 px now: long-range efforts flew in too often
    // (18 goals a match), so the AI works the ball closer before shooting.
    if (dGoal < 280) {
      const aim = aimAtGoal(match, p);
      return { ...order, shoot: true, power: clamp(0.6 + (280 - dGoal) / 450, 0.6, 1), aimX: aim.aimX, aimY: aim.aimY };
    }
    if (press.d < 24) {
      const target = bestPassTarget(match, p);
      if (target) return { ...order, pass: true, target: target.index };
    }
    // Dribble at the goal, sidestepping the nearest marker.
    const toGoal = toward(p.x, p.y, gx, PITCH.centerY + (p.index % 2 === 0 ? -40 : 40));
    let mx = toGoal.mx;
    let my = toGoal.my;
    if (press.d < 55) {
      const away = toward(press.player.x, press.player.y, p.x, p.y);
      mx += away.mx * 0.7;
      my += away.my * 0.7;
    }
    const len = Math.hypot(mx, my) || 1;
    order.mx = mx / len;
    order.my = my / len;
    order.sprint = press.d > 45 && p.stamina > 30;
    return order;
  }

  // --- loose ball: the closest outfielder chases, the rest hold shape.
  if (ballFree) {
    let closest = null;
    let closestD = 1e9;
    for (const q of match.players) {
      if (q.team !== team || q.role === 0) continue;
      const d = dist(q.x, q.y, ball.x, ball.y);
      if (d < closestD) {
        closestD = d;
        closest = q;
      }
    }
    if (closest === p) {
      const move = toward(p.x, p.y, ball.x, ball.y);
      order.mx = move.mx;
      order.my = move.my;
      order.sprint = closestD > 140 && p.stamina > 25;
      return order;
    }
  }

  // --- opponents have it: press with the two nearest, cover with the rest.
  if (!ourBall && carrier) {
    const dCarrier = dist(p.x, p.y, carrier.x, carrier.y);
    const mates = match.players.filter((q) => q.team === team && q.role !== 0);
    const sorted = [...mates].sort((a, b) => dist(a.x, a.y, carrier.x, carrier.y) - dist(b.x, b.y, carrier.x, carrier.y));
    const pressing = sorted.slice(0, 2).includes(p);
    if (pressing) {
      const move = toward(p.x, p.y, carrier.x, carrier.y);
      order.mx = move.mx;
      order.my = move.my;
      order.sprint = dCarrier > 90 && p.stamina > 25;
      if (dCarrier < PHYSICS.tackleRange + 8) order.tackle = true;
      return order;
    }
    // Cover: sit goal-side of the ball, halfway home.
    const tx = (carrier.x + ownGx) / 2 + (team === 0 ? -40 : 40);
    const ty = clamp(carrier.y * 0.6 + p.homeY * 0.4, PITCH.top + 20, PITCH.bottom - 20);
    const move = toward(p.x, p.y, tx, ty);
    if (dist(p.x, p.y, tx, ty) > 10) {
      order.mx = move.mx;
      order.my = move.my;
    }
    return order;
  }

  // --- we have it: run into space ahead of the carrier.
  if (ourBall && carrier) {
    const ahead = team === 0 ? 1 : -1;
    const lane = p.index % 2 === 0 ? -1 : 1;
    const tx = clamp(carrier.x + ahead * 190, PITCH.left + 30, PITCH.right - 30);
    const ty = clamp(PITCH.centerY + lane * 150, PITCH.top + 30, PITCH.bottom - 30);
    const move = toward(p.x, p.y, tx, ty);
    if (dist(p.x, p.y, tx, ty) > 12) {
      order.mx = move.mx;
      order.my = move.my;
    }
    return order;
  }

  // --- nothing happening: drift back toward the home spot.
  const home = toward(p.x, p.y, p.homeX, p.homeY);
  if (dist(p.x, p.y, p.homeX, p.homeY) > 14) {
    order.mx = home.mx;
    order.my = home.my;
  }
  return order;
}

/** Orders for all five players of `team` (0 Ember, 1 Azure). */
export function planTeam(match, team) {
  const orders = [];
  for (const p of match.players) {
    if (p.team !== team) continue;
    orders[p.index] = orderFor(match, p);
  }
  return orders;
}

/** Merge two teams' orders into the ten-slot array stepMatch wants. */
export function planBoth(match) {
  const home = planTeam(match, 0);
  const away = planTeam(match, 1);
  const all = new Array(10);
  for (let i = 0; i < 10; i++) all[i] = home[i] ?? away[i];
  return all;
}
