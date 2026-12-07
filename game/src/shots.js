// STORMSTRIKE shots — one job: the ball. Normal shots, the five special shots,
// keeper reach, and the goal/saved verdict. Numbers here are the numbers on screen.
import { GOAL, PITCH, SPECIAL_SHOTS } from './config.js';
import { registerGoal, registerMiss, shotPowerFactor } from './state.js';

export function createBall() {
  return {
    x: PITCH.x + PITCH.w * 0.55, y: PITCH.y + PITCH.h * 0.5,
    vx: 0, vy: 0, z: 0, vz: 0, // z = height above the grass (volleys, lobs)
    owner: null, // player object holding the ball
    trail: [], // {x, y, z} — the visible trail (lightning / spiral / fire / wave)
    trailKind: 'pass',
    curve: 0, // lateral bend per second (Cyclone Curl)
    spinning: 0,
    free: false,
  };
}

export function attachBall(ball, player) {
  ball.owner = player;
  player.hasBall = true;
  ball.wasShot = false;
  ball.target = null;
  ball.x = player.x + 16; ball.y = player.y + 8;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0;
}

export function releaseBall(ball) {
  if (ball.owner) ball.owner.hasBall = false;
  ball.owner = null;
  ball.free = true;
}

export function passBall(ball, from, to, kind) {
  releaseBall(ball);
  const dx = to.x - ball.x, dy = to.y - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = kind === 'lob' ? 420 : 340;
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.vz = kind === 'lob' ? 90 : 0;
  ball.trailKind = kind === 'lob' ? 'lob' : 'pass';
  ball.target = to;
}

export function shootBall(ball, from, tx, ty, power01, match, heroId) {
  // power01 0..1 from holding the shoot button; stamina throttles the speed.
  releaseBall(ball);
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const kmh = Math.round(70 + power01 * 60 * shotPowerFactor(match, heroId));
  const speed = 260 + power01 * 420 * shotPowerFactor(match, heroId);
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.vz = 55 + power01 * 60;
  ball.trailKind = 'shot';
  ball.shotKmh = kmh;
  ball.wasShot = true;
  ball.shooter = from;
  match.shotsTaken += 1;
  return kmh;
}

export function specialShot(ball, from, shot, tx, ty, match) {
  // The five named shots. Each has its own speed, trail and screen effect.
  releaseBall(ball);
  const dx = tx - ball.x, dy = ty - ball.y;
  const d = Math.hypot(dx, dy) || 1;
  const speed = 300 + shot.speedKmh * 3.4; // 148 km/h reads as a blur on screen
  ball.vx = (dx / d) * speed; ball.vy = (dy / d) * speed;
  ball.vz = shot.id === 'meteor' ? 150 : shot.id === 'tidal' ? 4 : 70;
  ball.curve = shot.id === 'cyclone' ? -260 : 0; // curl bends round the wall
  ball.trailKind = shot.effect;
  ball.shotKmh = shot.speedKmh;
  ball.wasShot = true;
  ball.special = shot;
  ball.shooter = from;
  match.shotsTaken += 1;
  match.special = 0; // the meter empties when the shot leaves the boot
  return shot;
}

export function stepBall(ball, dt, match, keeper) {
  if (ball.owner) { attachBall(ball, ball.owner); return; }
  // Curve bends the flight (Cyclone Curl).
  if (ball.curve) {
    const px = -ball.vy, py = ball.vx;
    const len = Math.hypot(px, py) || 1;
    ball.vx += (px / len) * ball.curve * dt;
    ball.vy += (py / len) * ball.curve * dt;
  }
  ball.x += ball.vx * dt;
  ball.y += ball.vy * dt;
  ball.z += ball.vz * dt;
  ball.vz -= 260 * dt; // gravity pulls volleys and lobs back down
  if (ball.z < 0) { ball.z = 0; ball.vz = Math.abs(ball.vz) * 0.25; }
  // Friction on the grass; tidal wave skims, so it keeps more speed.
  const drag = ball.special?.id === 'tidal' ? 0.12 : 0.35;
  ball.vx *= (1 - drag * dt); ball.vy *= (1 - drag * dt);
  if (Math.abs(ball.vx) < 8 && Math.abs(ball.vy) < 8) { ball.vx = 0; ball.vy = 0; }

  ball.trail.push({ x: ball.x, y: ball.y - ball.z, z: ball.z });
  if (ball.trail.length > 26) ball.trail.shift();

  // Goal lines: only a real shot can score — a pass rolling over the line is
  // a goal kick, not a goal. Right goal is the Wolves goal (we attack right).
  const midY = PITCH.y + PITCH.h / 2;
  const goalTop = midY - GOAL.h / 2, goalBot = midY + GOAL.h / 2;
  const speedNow = Math.hypot(ball.vx, ball.vy);
  const inMouth = ball.y > goalTop && ball.y < goalBot;
  if (ball.wasShot && speedNow > 40 && inMouth && ball.x >= PITCH.x + PITCH.w + 6) {
    resolveShotOnGoal(ball, match, keeper, true);
  } else if (ball.wasShot && speedNow > 40 && inMouth && ball.x <= PITCH.x - 6) {
    resolveShotOnGoal(ball, match, keeper, false);
  } else if (inMouth && (ball.x >= PITCH.x + PITCH.w + 6 || ball.x <= PITCH.x - 6)) {
    // A pass (or a loose ball) over the goal line: dead ball, back inside.
    ball.vx = -ball.vx * 0.2; ball.vy *= 0.5; ball.curve = 0; ball.wasShot = false;
    ball.x = Math.max(PITCH.x + 30, Math.min(PITCH.x + PITCH.w - 30, ball.x));
  }
  // Out of bounds elsewhere: ball stops, play resets to the nearest player.
  if (ball.x < PITCH.x - 30 || ball.x > PITCH.x + PITCH.w + 30 || ball.y < PITCH.y - 20 || ball.y > PITCH.y + PITCH.h + 20) {
    ball.vx = 0; ball.vy = 0; ball.curve = 0;
    ball.x = Math.max(PITCH.x + 20, Math.min(PITCH.x + PITCH.w - 20, ball.x));
    ball.y = Math.max(PITCH.y + 20, Math.min(PITCH.y + PITCH.h - 20, ball.y));
  }
}

function resolveShotOnGoal(ball, match, keeper, homeScored) {
  const shot = ball.special ?? { name: 'SHOT', speedKmh: ball.shotKmh ?? 90, id: 'normal' };
  // Keeper reach: a normal shot is saved when the keeper is close to the ball's
  // line; a special shot beats the reach unless it is the keeper's best dive.
  const keeperGap = Math.abs(keeper.y - ball.y);
  const reachPx = shot.id === 'normal' ? 95 : shot.reachM * 34;
  const saved = !homeScored ? false : keeperGap < reachPx && !(ball.special && ball.special.id === 'phoenix');
  ball.vx = 0; ball.vy = 0; ball.curve = 0; ball.wasShot = false;
  if (homeScored && !saved) {
    registerGoal(match, shot, ball.shooter ? ball.shooter.name : 'DARIO FLINT');
    ball.x = PITCH.x + PITCH.w - 8; ball.y = Math.max(PITCH.y + 30, Math.min(PITCH.y + PITCH.h - 30, ball.y));
  } else if (homeScored && saved) {
    keeper.diving = 1; keeper.diveDir = ball.y > keeper.y ? 1 : -1;
    registerMiss(match, shot, shot.reachM ?? 2.4, 'FIX → curl it');
    match.momentum = Math.max(10, match.momentum - 8);
    ball.x = PITCH.x + PITCH.w - 60;
  } else {
    // Conceded (Wolves score on us): rare in R1, clock keeps running.
    match.scoreAway += 1;
    match.banner = { title: 'WOLVES SCORE — 1–3', sub: 'DRAKE MARR finishes the counter', kind: 'concede', until: performance.now() + 3000 };
    match.phase = 'goal';
    ball.x = PITCH.x + 8;
  }
  ball.special = null;
}

export function listSpecialShots() {
  return SPECIAL_SHOTS;
}
