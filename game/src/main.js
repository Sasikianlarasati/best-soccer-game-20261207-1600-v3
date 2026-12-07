// Stadium Strikers — browser bootstrap.
// Owns the screen state (title, match, full time), the game loop, the
// controlled player, the charge-shot meter and the screenshot shortcuts
// (?shot=title|play|goal|end). The match rules live in world.js, the brains
// in ai.js; this file only wires them to the screen and the speakers.

import { PITCH, TEAMS, MATCH_SECONDS } from './config.js';
import { createMatch, resetKickoff, stepMatch, scoreLine } from './world.js';
import { planBoth, planTeam } from './ai.js';
import { createInput } from './input.js';
import { createSoundBank } from './audio.js';
import { drawTitle, drawMatch, drawFullTime } from './render.js';

const canvas = document.getElementById('pitch');
const ctx = canvas.getContext('2d');
const input = createInput(canvas);
const sounds = createSoundBank();

const params = new URLSearchParams(window.location.search);
const shot = params.get('shot');
const demo = shot !== null || params.get('demo') === '1';

let match = createMatch(20261207);
let screen = 'title';
let paused = false;
let tick = 0;
let controlled = 3;
let chargeTime = 0;
let charging = false;
let chargePower = 0;
let lastStats = { ...match.stats };
let lastScore = [0, 0];
let lastPhase = match.phase;
let controlTimer = 0;

function pickControlled() {
  const ball = match.ball;
  if (ball.owner !== null) {
    const owner = match.players[ball.owner];
    if (owner.team === 0 && owner.role !== 0) {
      controlled = owner.index;
      return;
    }
  }
  let best = null;
  let bestD = 1e9;
  for (const p of match.players) {
    if (p.team !== 0 || p.role === 0) continue;
    const d = Math.hypot(p.x - ball.x, p.y - ball.y);
    if (d < bestD) {
      bestD = d;
      best = p;
    }
  }
  if (best) controlled = best.index;
}

function aimPoint(player) {
  if (input.mouse.inside) return { x: input.mouse.x, y: input.mouse.y };
  const keeper = match.players.find((p) => p.team === 1 && p.role === 0);
  const ay = keeper && keeper.y > PITCH.centerY ? PITCH.centerY - 24 : PITCH.centerY + 24;
  return { x: PITCH.goalRightX, y: ay };
}

function startMatch() {
  match = createMatch(20261207 + Math.floor(Math.random() * 1000));
  resetKickoff(match, 0);
  screen = 'match';
  paused = false;
  charging = false;
  chargeTime = 0;
  lastStats = { ...match.stats };
  lastScore = [0, 0];
  lastPhase = match.phase;
  pickControlled();
  sounds.unlock();
  sounds.whistle(true);
  document.getElementById('hint').textContent =
    'You are the Ember Foxes — the ringed player is yours. Score more than the Sharks before the clock runs out.';
}

function buildShotScene(kind) {
  match = createMatch(7);
  if (kind === 'play') {
    // Ten seconds of autopilot first, so the shot shows a real attack.
    for (let i = 0; i < 600; i++) stepMatch(match, planBoth(match), 1 / 60);
    // If the pre-roll ended mid-celebration, play on until the ball is live.
    for (let i = 0; i < 400 && match.phase !== 'play'; i++) stepMatch(match, planBoth(match), 1 / 60);
    match.timeLeft = 72;
    match.score = [1, 0];
    match.scorers = [{ team: 0, name: 'Blaze', number: 2, minute: 1 }];
    match.phase = 'play';
    screen = 'match';
  } else if (kind === 'goal') {
    match.score = [2, 1];
    match.scorers = [
      { team: 0, name: 'Blaze', number: 2, minute: 1 },
      { team: 1, name: 'Reef', number: 7, minute: 1 },
      { team: 0, name: 'Rowan', number: 5, minute: 2 },
    ];
    match.timeLeft = 61;
    match.ball.owner = null;
    match.ball.x = PITCH.goalRightX + 14;
    match.ball.y = PITCH.centerY - 8;
    match.ball.z = 0;
    match.ball.vx = 0;
    match.ball.vy = 0;
    match.phase = 'goal';
    match.phaseT = 99;
    match.goalFlash = 1;
    screen = 'match';
  } else if (kind === 'end') {
    match.score = [3, 2];
    match.scorers = [
      { team: 0, name: 'Blaze', number: 2, minute: 1 },
      { team: 1, name: 'Reef', number: 7, minute: 1 },
      { team: 0, name: 'Rowan', number: 5, minute: 1 },
      { team: 1, name: 'Tide', number: 8, minute: 2 },
      { team: 0, name: 'Ember', number: 3, minute: 2 },
    ];
    match.timeLeft = 0;
    match.phase = 'fulltime';
    screen = 'fulltime';
  }
  pickControlled();
}

function userOrder() {
  const p = match.players[controlled];
  const move = input.moveVector();
  const order = {
    mx: move.mx,
    my: move.my,
    sprint: input.sprinting(),
    shoot: false,
    power: 0.7,
    aimX: PITCH.goalRightX,
    aimY: PITCH.centerY,
    pass: false,
    target: null,
    tackle: false,
  };
  // Charging a shot: hold Space, watch the meter, let go to shoot. The meter
  // fills over 1.15 s now: fast enough to feel snappy, slow enough to aim.
  const charge = input.chargeState();
  if (charge.held && p.hasBall) {
    charging = true;
    chargeTime += 1 / 60;
    chargePower = Math.min(1, chargeTime / 1.15);
  }
  if (charge.released && charging) {
    const aim = aimPoint(p);
    order.shoot = true;
    order.power = 0.3 + 0.7 * chargePower;
    order.aimX = aim.x;
    order.aimY = aim.y;
    charging = false;
    chargeTime = 0;
    chargePower = 0;
  }
  if (!p.hasBall) {
    charging = false;
    chargeTime = 0;
  }
  // Mouse click shoots at the clicked spot with a firm boot.
  const click = input.takeClick();
  if (click && p.hasBall) {
    order.shoot = true;
    order.power = 0.8;
    order.aimX = click.x;
    order.aimY = click.y;
  }
  if (input.passPressed() && p.hasBall) {
    const mates = match.players.filter((q) => q.team === 0 && q.index !== p.index);
    let best = null;
    let bestScore = -1e9;
    for (const q of mates) {
      const forward = q.x - p.x;
      const d = Math.hypot(q.x - p.x, q.y - p.y);
      const score = forward * 1.6 - d * 0.3;
      if (score > bestScore) {
        bestScore = score;
        best = q;
      }
    }
    if (best) {
      order.pass = true;
      order.target = best.index;
    }
  }
  // Pressing without the ball lunges for a tackle.
  if (!p.hasBall && input.keys.has('x')) {
    order.tackle = true;
    const move2 = input.moveVector();
    if (move2.mx === 0 && move2.my === 0) {
      const ball = match.ball;
      const d = Math.hypot(ball.x - p.x, ball.y - p.y) || 1;
      order.mx = (ball.x - p.x) / d;
      order.my = (ball.y - p.y) / d;
    }
  }
  return order;
}

function reactToEvents() {
  if (match.stats.shots > lastStats.shots) sounds.kick(0.7);
  if (match.stats.passes > lastStats.passes) sounds.pass();
  if (match.stats.saves > lastStats.saves) sounds.save();
  if (match.score[0] !== lastScore[0] || match.score[1] !== lastScore[1]) {
    sounds.goalCheer();
    sounds.whistle(false);
  }
  if (match.phase === 'fulltime' && lastPhase !== 'fulltime') sounds.whistle(true);
  lastStats = { ...match.stats };
  lastScore = [...match.score];
  lastPhase = match.phase;
}

function frame(now) {
  requestAnimationFrame(frame);
  tick++;
  if (input.mutePressed()) {
    sounds.setMuted(!sounds.isMuted());
    document.getElementById('mute-state').textContent = sounds.isMuted() ? 'Muted (M to unmute)' : 'Sound on (M to mute)';
  }
  if (screen === 'title') {
    drawTitle(ctx, tick);
    const click = input.takeClick();
    if (click || input.anyKey()) startMatch();
    return;
  }
  if (screen === 'fulltime') {
    drawFullTime(ctx, match);
    const click = input.takeClick();
    if (click || input.rematchPressed()) startMatch();
    return;
  }
  // screen === 'match'
  if (input.pausePressed() && !demo) paused = !paused;
  const frozenScene = shot === 'goal' || shot === 'end';
  if (!paused && !frozenScene) {
    const orders = planBoth(match);
    if (!demo) {
      controlTimer += 1 / 60;
      if (controlTimer > 0.3) {
        controlTimer = 0;
        pickControlled();
      }
      orders[controlled] = userOrder();
    }
    stepMatch(match, orders, 1 / 60);
    reactToEvents();
    if (match.phase === 'fulltime') screen = 'fulltime';
  }
  drawMatch(ctx, match, {
    tick,
    controlled: demo ? -1 : controlled,
    showNames: false,
    charging,
    chargePower,
    paused,
  });
}

if (shot === 'title' || shot === 'play' || shot === 'goal' || shot === 'end') {
  if (shot === 'title') {
    screen = 'title';
  } else {
    buildShotScene(shot);
  }
}

window.__stadium = { get match() { return match; }, get screen() { return screen; }, scoreLine: () => scoreLine(match) };
requestAnimationFrame(frame);
