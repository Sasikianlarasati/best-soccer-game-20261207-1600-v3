// Stadium Strikers — the match itself, with no browser in it.
// createMatch builds the state, stepMatch advances it one tick. Everything
// here is pure numbers, so the headless check in main.ts can run a whole
// match on the server and the browser can run the same match on screen.

import {
  PITCH,
  MATCH_SECONDS,
  PLAYER_RADIUS,
  BALL_RADIUS,
  PHYSICS,
  FORMATION,
  SQUAD_NAMES,
} from './config.js';

/** A small deterministic PRNG (mulberry32) kept as plain state on the match. */
export function makeRng(seed) {
  let a = seed >>> 0;
  return function next() {
    a |= 0;
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function clamp(v, lo, hi) {
  return v < lo ? lo : v > hi ? hi : v;
}

function dist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, ay - by);
}

/** A fresh match. `seed` fixes every bounce and tackle, so replays agree. */
export function createMatch(seed = 20261207) {
  const players = [];
  for (let team = 0; team < 2; team++) {
    for (let i = 0; i < 5; i++) {
      const spot = FORMATION[i];
      const x = team === 0 ? spot.x : PITCH.width - spot.x;
      players.push({
        index: players.length,
        team,
        role: spot.role,
        number: team * 5 + i + 1,
        name: SQUAD_NAMES[team * 5 + i],
        homeX: x,
        homeY: spot.y,
        x,
        y: spot.y,
        vx: 0,
        vy: 0,
        facing: team === 0 ? 0 : Math.PI,
        stamina: 100,
        tackleCd: 0,
        kickCd: 0,
        hasBall: false,
        shots: 0,
        goals: 0,
      });
    }
  }
  return {
    seed,
    rng: makeRng(seed),
    players,
    ball: { x: PITCH.centerX, y: PITCH.centerY, z: 0, vx: 0, vy: 0, vz: 0, owner: null, lastTouch: null },
    timeLeft: MATCH_SECONDS,
    phase: 'play',
    phaseT: 0,
    score: [0, 0],
    scorers: [],
    events: [],
    stats: { shots: 0, passes: 0, tackles: 0, saves: 0 },
    stuckT: 0,
    stuckEvents: 0,
    tick: 0,
    goalFlash: 0,
    kickoffTeam: 0,
  };
}

/** Put both teams on their kickoff spots; `team` takes the ball at centre. */
export function resetKickoff(match, team) {
  for (const p of match.players) {
    const spot = FORMATION[p.index % 5];
    p.x = p.team === 0 ? spot.x : PITCH.width - spot.x;
    p.y = spot.y;
    p.vx = 0;
    p.vy = 0;
    p.facing = p.team === 0 ? 0 : Math.PI;
    p.tackleCd = 0;
    p.kickCd = 0;
    p.hasBall = false;
  }
  const taker = match.players[team * 5 + 3];
  taker.x = PITCH.centerX + (team === 0 ? -26 : 26);
  taker.y = PITCH.centerY;
  taker.hasBall = true;
  const ball = match.ball;
  ball.x = PITCH.centerX;
  ball.y = PITCH.centerY;
  ball.z = 0;
  ball.vx = 0;
  ball.vy = 0;
  ball.vz = 0;
  ball.owner = taker.index;
  ball.lastTouch = taker.index;
  match.kickoffTeam = team;
  match.phase = 'kickoff';
  match.phaseT = PHYSICS.kickoffSeconds;
}

function noteGoal(match, scorer) {
  const team = scorer.team;
  match.score[team]++;
  scorer.goals++;
  const minute = Math.floor((MATCH_SECONDS - match.timeLeft) / 60) + 1;
  match.scorers.push({ team, name: scorer.name, number: scorer.number, minute });
  match.events.push({ type: 'goal', team, name: scorer.name, at: MATCH_SECONDS - match.timeLeft });
  match.goalFlash = 1;
  match.phase = 'goal';
  match.phaseT = PHYSICS.goalBannerSeconds;
  match.ball.owner = null;
  const carrier = match.players[match.ball.owner ?? -1];
  if (carrier) carrier.hasBall = false;
}

function releaseBall(match, player) {
  player.hasBall = false;
  match.ball.owner = null;
}

/** A shot from the carrier toward (aimX, aimY) with power 0..1. */
export function shootBall(match, player, aimX, aimY, power) {
  const ball = match.ball;
  const p = clamp(power, 0.25, 1);
  const dx = aimX - ball.x;
  const dy = aimY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = PHYSICS.shotBaseSpeed + PHYSICS.shotPowerSpeed * p;
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = PHYSICS.shotLift * p + 30;
  ball.z = 2;
  ball.lastTouch = player.index;
  player.kickCd = PHYSICS.kickCooldown;
  player.shots++;
  match.stats.shots++;
  releaseBall(match, player);
}

/** A pass from the carrier to a teammate, leading their run. */
export function passBall(match, player, target) {
  const ball = match.ball;
  const leadX = target.x + target.vx * 0.35;
  const leadY = target.y + target.vy * 0.35;
  const dx = leadX - ball.x;
  const dy = leadY - ball.y;
  const len = Math.hypot(dx, dy) || 1;
  const speed = Math.min(PHYSICS.passSpeed, 240 + len * 0.9);
  ball.vx = (dx / len) * speed;
  ball.vy = (dy / len) * speed;
  ball.vz = 26;
  ball.z = 2;
  ball.lastTouch = player.index;
  player.kickCd = PHYSICS.kickCooldown;
  match.stats.passes++;
  releaseBall(match, player);
}

function tryTackle(match, defender, carrier) {
  if (defender.tackleCd > 0 || carrier.kickCd > 0) return;
  defender.tackleCd = PHYSICS.tackleCooldown;
  match.stats.tackles++;
  if (match.rng() < PHYSICS.tackleSuccess) {
    releaseBall(match, carrier);
    defender.hasBall = true;
    match.ball.owner = defender.index;
    match.ball.lastTouch = defender.index;
  } else {
    // Beaten: the ball squirts loose and the carrier stumbles on.
    const a = match.rng() * Math.PI * 2;
    match.ball.vx = Math.cos(a) * 210;
    match.ball.vy = Math.sin(a) * 210;
    match.ball.vz = 60;
    match.ball.z = 2;
    carrier.kickCd = 0.5;
    releaseBall(match, carrier);
  }
}

function movePlayer(match, p, order, dt) {
  const sprinting = order.sprint && p.stamina > 8 && (order.mx !== 0 || order.my !== 0);
  const max = sprinting ? PHYSICS.sprintMaxSpeed : PHYSICS.playerMaxSpeed;
  if (sprinting) p.stamina = Math.max(0, p.stamina - PHYSICS.sprintDrain * dt);
  else p.stamina = Math.min(100, p.stamina + PHYSICS.staminaRegen * dt);
  const len = Math.hypot(order.mx, order.my);
  if (len > 0.01) {
    p.vx += (order.mx / len) * PHYSICS.playerAccel * dt;
    p.vy += (order.my / len) * PHYSICS.playerAccel * dt;
    p.facing = Math.atan2(order.my, order.mx);
  } else {
    const damp = Math.exp(-6 * dt);
    p.vx *= damp;
    p.vy *= damp;
  }
  const speed = Math.hypot(p.vx, p.vy);
  if (speed > max) {
    p.vx = (p.vx / speed) * max;
    p.vy = (p.vy / speed) * max;
  }
  p.x += p.vx * dt;
  p.y += p.vy * dt;
  p.x = clamp(p.x, PITCH.left - 14, PITCH.right + 14);
  p.y = clamp(p.y, PITCH.top - 10, PITCH.bottom + 10);
  p.tackleCd = Math.max(0, p.tackleCd - dt);
  p.kickCd = Math.max(0, p.kickCd - dt);
}

function separatePlayers(match) {
  const ps = match.players;
  for (let i = 0; i < ps.length; i++) {
    for (let j = i + 1; j < ps.length; j++) {
      const a = ps[i];
      const b = ps[j];
      const dx = b.x - a.x;
      const dy = b.y - a.y;
      const d = Math.hypot(dx, dy);
      const min = PLAYER_RADIUS * 2 - 2;
      if (d > 0.01 && d < min) {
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

function stepBall(match, dt) {
  const ball = match.ball;
  if (ball.owner !== null) {
    const owner = match.players[ball.owner];
    const fx = Math.cos(owner.facing);
    const fy = Math.sin(owner.facing);
    ball.x = owner.x + fx * (PLAYER_RADIUS + BALL_RADIUS + 2);
    ball.y = owner.y + fy * (PLAYER_RADIUS + BALL_RADIUS + 2);
    // A dribbled ball never crosses the goal line: the carrier shields it there.
    ball.x = clamp(ball.x, PITCH.left + 4, PITCH.right - 4);
    ball.y = clamp(ball.y, PITCH.top + 4, PITCH.bottom - 4);
    ball.z = 0;
    ball.vx = 0;
    ball.vy = 0;
    ball.vz = 0;
    return;
  }
  ball.vx *= Math.exp(-PHYSICS.ballFriction * dt);
  ball.vy *= Math.exp(-PHYSICS.ballFriction * dt);
  if (ball.z > 0 || ball.vz !== 0) {
    ball.vz -= PHYSICS.gravity * dt;
    ball.z += ball.vz * dt;
    if (ball.z <= 0) {
      ball.z = 0;
      if (Math.abs(ball.vz) > 90) ball.vz = -ball.vz * 0.45;
      else ball.vz = 0;
    }
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;

  const inMouth = Math.abs(ball.y - PITCH.centerY) < PITCH.goalHalf;
  const lowEnough = ball.z < 70;
  // Goals: the ball has to cross the line inside the mouth, under the bar.
  if (ball.x <= PITCH.goalLeftX - 6 && inMouth && lowEnough) {
    noteGoal(match, match.players[ball.lastTouch ?? 5] ?? match.players[5]);
    return;
  }
  if (ball.x >= PITCH.goalRightX + 6 && inMouth && lowEnough) {
    noteGoal(match, match.players[ball.lastTouch ?? 0] ?? match.players[0]);
    return;
  }
  // Walls: the touchlines always bounce, the goal lines bounce outside the mouth.
  if (ball.y <= PITCH.top + BALL_RADIUS) {
    ball.y = PITCH.top + BALL_RADIUS;
    ball.vy = Math.abs(ball.vy) * PHYSICS.ballBounce;
  }
  if (ball.y >= PITCH.bottom - BALL_RADIUS) {
    ball.y = PITCH.bottom - BALL_RADIUS;
    ball.vy = -Math.abs(ball.vy) * PHYSICS.ballBounce;
  }
  if (!inMouth || !lowEnough) {
    if (ball.x <= PITCH.goalLeftX + BALL_RADIUS) {
      ball.x = PITCH.goalLeftX + BALL_RADIUS;
      ball.vx = Math.abs(ball.vx) * PHYSICS.ballBounce;
    }
    if (ball.x >= PITCH.goalRightX - BALL_RADIUS) {
      ball.x = PITCH.goalRightX - BALL_RADIUS;
      ball.vx = -Math.abs(ball.vx) * PHYSICS.ballBounce;
    }
  } else {
    // Inside the mouth the ball may run into the net and stop there.
    if (ball.x < PITCH.goalLeftX - PITCH.goalDepth) {
      ball.x = PITCH.goalLeftX - PITCH.goalDepth;
      ball.vx = 0;
    }
    if (ball.x > PITCH.goalRightX + PITCH.goalDepth) {
      ball.x = PITCH.goalRightX + PITCH.goalDepth;
      ball.vx = 0;
    }
  }

  // Pickups: a close player traps a slow, low ball.
  const speed = Math.hypot(ball.vx, ball.vy);
  if (ball.z < 30 && speed < PHYSICS.ballMinCatchSpeed) {
    let best = null;
    let bestD = 1e9;
    for (const p of match.players) {
      if (p.kickCd > 0.25) continue;
      const d = dist(p.x, p.y, ball.x, ball.y);
      if (d < bestD) {
        bestD = d;
        best = p;
      }
    }
    if (best && bestD < PLAYER_RADIUS + BALL_RADIUS + 4) {
      best.hasBall = true;
      ball.owner = best.index;
      ball.lastTouch = best.index;
    }
  }

  // Keeper saves: a fast ball heading for goal gets parried away.
  if (speed > 240 && ball.z < 60) {
    for (const p of match.players) {
      if (p.role !== 0 || p.kickCd > 0) continue;
      const goalX = p.team === 0 ? PITCH.goalLeftX : PITCH.goalRightX;
      const headingHome = p.team === 0 ? ball.vx < 0 : ball.vx > 0;
      const nearGoal = p.team === 0 ? ball.x < goalX + 150 : ball.x > goalX - 150;
      if (headingHome && nearGoal && dist(p.x, p.y, ball.x, ball.y) < 42) {
        const a = (match.rng() - 0.5) * 1.4 + (p.team === 0 ? 0 : Math.PI);
        ball.vx = Math.cos(a) * 320;
        ball.vy = Math.sin(a) * 320;
        ball.vz = 130;
        ball.z = 2;
        p.kickCd = 0.6;
        match.stats.saves++;
        match.events.push({ type: 'save', team: p.team, name: p.name, at: MATCH_SECONDS - match.timeLeft });
        break;
      }
    }
  }

  // Stuck-ball watch: a dead ball hands itself to the nearest player.
  if (speed < 4 && ball.z === 0) {
    match.stuckT += dt;
    if (match.stuckT > 3.5) {
      match.stuckEvents++;
      let best = null;
      let bestD = 1e9;
      for (const p of match.players) {
        const d = dist(p.x, p.y, ball.x, ball.y);
        if (d < bestD) {
          bestD = d;
          best = p;
        }
      }
      if (best) {
        best.hasBall = true;
        ball.owner = best.index;
        ball.lastTouch = best.index;
      }
      match.stuckT = 0;
    }
  } else {
    match.stuckT = 0;
  }
}

function stepPlay(match, orders, dt) {
  match.timeLeft -= dt;
  match.goalFlash = Math.max(0, match.goalFlash - dt * 0.4);
  for (const p of match.players) {
    const order = orders[p.index] ?? { mx: 0, my: 0 };
    movePlayer(match, p, order, dt);
    if (p.hasBall) {
      if (order.shoot && p.kickCd <= 0) {
        shootBall(match, p, order.aimX ?? PITCH.centerX, order.aimY ?? PITCH.centerY, order.power ?? 0.7);
      } else if (order.pass && order.target != null && p.kickCd <= 0) {
        passBall(match, p, match.players[order.target]);
      }
    }
  }
  separatePlayers(match);
  // Tackles: a defender pressing the carrier tries to win it.
  const ball = match.ball;
  if (ball.owner !== null) {
    const carrier = match.players[ball.owner];
    for (const p of match.players) {
      if (p.team === carrier.team) continue;
      const order = orders[p.index];
      if (order && order.tackle && dist(p.x, p.y, carrier.x, carrier.y) < PHYSICS.tackleRange + 10) {
        tryTackle(match, p, carrier);
        break;
      }
    }
  }
  stepBall(match, dt);
  if (match.phase === 'play' && match.timeLeft <= 0) {
    match.timeLeft = 0;
    match.phase = 'fulltime';
    match.events.push({ type: 'fulltime', at: MATCH_SECONDS });
  }
}

/**
 * Advance one tick. `orders` is an array of 10 orders, one per player:
 * { mx, my, sprint, shoot, power, aimX, aimY, pass, target, tackle }.
 */
export function stepMatch(match, orders, dt = 1 / 60) {
  match.tick++;
  if (match.phase === 'play') {
    stepPlay(match, orders, dt);
  } else if (match.phase === 'goal') {
    match.phaseT -= dt;
    match.goalFlash = Math.max(0, match.goalFlash - dt * 0.4);
    if (match.phaseT <= 0) resetKickoff(match, 1 - match.scorers[match.scorers.length - 1].team);
  } else if (match.phase === 'kickoff') {
    match.phaseT -= dt;
    if (match.phaseT <= 0) match.phase = 'play';
  }
  return match.phase;
}

export function scoreLine(match) {
  return `${match.score[0]} - ${match.score[1]}`;
}

export function clockText(match) {
  const t = Math.max(0, Math.ceil(match.timeLeft));
  return `${String(Math.floor(t / 60)).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
}
