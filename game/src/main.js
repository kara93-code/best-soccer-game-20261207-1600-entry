// STORMSTRIKE main — one job: run the match. Game loop, live play, the special
// picker, penalties, and the four staged screenshot scenes (?shot=cover|buildup|
// curl|goal). The game boots straight into playable football — no menu screen.
import { GOAL, PITCH, SPECIAL_SHOTS, VIEW_H, VIEW_W } from './config.js';
import { addMeter, canSpecial, clockText, createMatch, penaltyKick, phoenixAvailable, registerMiss, spendStamina, startPenalties, styleScore } from './state.js';
import { createBall, passBall, shootBall, specialShot, stepBall } from './shots.js';
import { createCrowd, crowdReact, stepCrowd } from './crowd.js';
import { createSquads, nearestPlayer, nearestTeammateInDirection, stepPlayerAI } from './players.js';
import { bindInput, createInput, goalAimPoint, moveVector } from './input.js';
import { createAudio } from './audio.js';
import { drawFrame } from './render.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');

function fitCanvas() {
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = VIEW_W * dpr;
  canvas.height = VIEW_H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
}

export function createGame() {
  const match = createMatch();
  const squads = createSquads();
  const ball = createBall();
  const crowd = createCrowd();
  const input = createInput();
  const audio = createAudio();
  const ari = squads.home.find((p) => p.id === 'ari');
  const game = {
    match, squads, ball, crowd, input, audio,
    active: ari, t: 0, frozen: false, staged: null,
    pendingSpecial: null, // shot picked in slow-mo, waiting for an aim click
    passChain: [],
    lastGoalAt: 0,
  };
  ball.owner = ari; ari.hasBall = true;
  ball.x = ari.x + 16; ball.y = ari.y + 8;
  return game;
}

function resetKickoff(game, homePossession) {
  const { match, squads, ball } = game;
  const fresh = createSquads();
  squads.home.splice(0, squads.home.length, ...fresh.home);
  squads.away.splice(0, squads.away.length, ...fresh.away);
  const ari = squads.home.find((p) => p.id === 'ari');
  game.active = ari;
  ball.owner = homePossession ? ari : squads.away.find((p) => p.num === 10);
  ball.owner.hasBall = true;
  ball.x = ball.owner.x + 16; ball.y = ball.owner.y + 8;
  ball.vx = 0; ball.vy = 0; ball.z = 0; ball.vz = 0; ball.curve = 0;
  ball.trail = []; ball.special = null; ball.shotKmh = 0;
  match.phase = 'play';
  match.timeScale = 1;
}

function handlers(game) {
  const { match, squads, ball, input, audio, crowd } = game;
  return {
    switchPlayer() {
      if (match.phase !== 'play') return;
      const out = squads.home.filter((p) => p.num !== 1);
      const i = out.indexOf(game.active);
      game.active = out[(i + 1) % out.length];
      audio.click();
    },
    pass(kind) {
      if (match.phase !== 'play' || !ball.owner || ball.owner.team !== 'home') return;
      const from = ball.owner;
      const mv = moveVector(input);
      const dir = mv.moving ? mv : { x: 1, y: 0 };
      const to = nearestTeammateInDirection(squads.home, from, dir.x, dir.y);
      if (!to) return;
      game.passChain.push({ x: from.x, y: from.y }, { x: to.x, y: to.y });
      if (game.passChain.length > 8) game.passChain.splice(0, 2);
      passBall(ball, from, to, kind);
      addMeter(match, 'pass', from.name);
      if (from.id === 'ari') addMeter(match, 'pass', 'ARI SOLANO'); // captain feeds the meter fastest
      audio.kick(0.4);
      game.active = to;
    },
    tackle() {
      if (match.phase !== 'play') return;
      const me = game.active;
      const foe = nearestPlayer(squads.away, me.x, me.y);
      if (!foe || Math.hypot(foe.x - me.x, foe.y - me.y) > 46) return;
      if (ball.owner === foe) {
        const hard = Math.random() < 0.18;
        ball.owner = me; me.hasBall = true; foe.hasBall = false;
        ball.x = me.x + 16; ball.y = me.y + 8;
        addMeter(match, 'tackle', me.name);
        match.tackles += 1;
        if (hard) {
          match.cards.push({ color: 'yellow', who: me.name });
          match.banner = { title: 'YELLOW CARD — hard tackle', sub: `${me.name} walks a fine line now · free-kick Wolves`, kind: 'saved', until: performance.now() + 3000 };
          audio.whistle(1);
        } else {
          audio.kick(0.6);
        }
      }
    },
    shoot(power) {
      if (match.phase !== 'play' || !ball.owner || ball.owner.team !== 'home') return;
      const from = ball.owner;
      const aim = goalAimPoint(input);
      const kmh = shootBall(ball, from, aim.x, aim.y, Math.max(0.25, power), match, from.id);
      spendStamina(match, from.id, 6 + power * 10);
      addMeter(match, 'shot', from.name);
      audio.kick(power);
      match.shake = 4;
    },
    toggleSpecial() {
      if (match.phase === 'play' && canSpecial(match)) {
        match.phase = 'special-select';
        match.timeScale = 0.15; // slow-mo while you pick
        audio.whoosh();
      } else if (match.phase === 'special-select') {
        match.phase = 'play';
        match.timeScale = 1;
      }
    },
    pickSpecial(key) {
      if (match.phase !== 'special-select') return;
      const shot = SPECIAL_SHOTS.find((s) => s.key === key);
      if (!shot) return;
      if (shot.id === 'phoenix' && !phoenixAvailable(match)) return;
      game.pendingSpecial = shot;
      match.banner = { title: `${shot.name} ${shot.speedKmh} km/h — CLICK A GOAL CORNER TO AIM`, sub: `${shot.owner} · ${shot.desc}`, kind: 'special', until: performance.now() + 5000 };
      audio.click();
    },
    click(x, y) {
      if (match.phase === 'penalties' && match.penalties && !match.penalties.over) {
        penaltyClick(game, x, y);
        return;
      }
      if (match.phase === 'special-select' && game.pendingSpecial) {
        const from = ball.owner;
        if (!from) return;
        const shot = game.pendingSpecial;
        game.pendingSpecial = null;
        match.phase = 'play';
        match.timeScale = 1;
        specialShot(ball, from, shot, x, y, match);
        spendStamina(match, from.id, 18);
        match.shake = shot.id === 'phoenix' ? 14 : 9;
        match.flash = shot.effect === 'flash' || shot.effect === 'lightning' ? 1.2 : 0.5;
        crowdReact(crowd, 'wave', match);
        audio.whoosh();
        return;
      }
      if (match.phase === 'play') {
        // Click a teammate to switch to them; click the goal to shoot at it.
        const near = nearestPlayer(squads.home, x, y);
        if (near && Math.hypot(near.x - x, near.y - y) < 26) { game.active = near; return; }
        if (ball.owner && ball.owner.team === 'home' && x > PITCH.x + PITCH.w - 160) {
          input.aim = { x, y };
          handlers(game).shoot(0.8);
          input.aim = null;
        }
      }
    },
  };
}

function penaltyClick(game, x, y) {
  const { match } = game;
  const p = match.penalties;
  if (!p || p.turn !== 'home') return;
  const midY = PITCH.y + PITCH.h / 2;
  const corner = y < midY ? -1 : 1;
  // The keeper dives left 7 times in 10 (the tip is real). Aim away from the dive.
  const dive = Math.random() < 0.7 ? -1 : 1;
  const scored = corner !== dive || Math.random() < 0.25;
  penaltyKick(match, scored, true);
  match.banner = { title: scored ? 'PENALTY SCORED!' : 'SAVED BY GRIM HALD', sub: `Penalties ${p.home.reduce((a, b) => a + b, 0)}–${p.away.reduce((a, b) => a + b, 0)}`, kind: scored ? 'goal' : 'saved', until: performance.now() + 2500 };
  if (!p.over) {
    p.turn = 'away';
    setTimeout(() => {
      if (match.phase !== 'penalties' || p.over) return;
      // Wolves kick: Bram Tidewell reads it — his Stormwall Save lifts the save rate.
      const bramSave = Math.random() < 0.42;
      penaltyKick(match, !bramSave, false);
      if (bramSave) crowdReact(game.crowd, 'wave', match);
      if (!p.over) { p.turn = 'home'; p.round = Math.max(p.home.length, p.away.length); }
    }, 1100);
  }
}

function stepLive(game, dt) {
  const { match, squads, ball, crowd, input } = game;
  const ts = match.timeScale;
  const sdt = dt * ts;
  // Match clock — accelerated, 90:00 ends the match.
  if (match.phase === 'play' || match.phase === 'goal' || match.phase === 'missed') {
    match.clockSec += sdt * match.clockRate;
    if (match.clockSec >= 90 * 60) {
      match.clockSec = 90 * 60;
      if (match.scoreHome === match.scoreAway) startPenalties(match);
      else { match.phase = 'ended'; match.result = match.scoreHome > match.scoreAway ? 'WIN' : 'LOSS'; }
    }
  }
  if (match.shake > 0) match.shake = Math.max(0, match.shake - dt * 22);
  if (match.flash > 0) match.flash = Math.max(0, match.flash - dt * 2.2);
  if (match.phase === 'goal' || match.phase === 'missed') {
    // After the banner, back to kickoff.
    if (!match.banner || performance.now() > match.banner.until) {
      resetKickoff(game, match.phase === 'goal' && match.scoreHome > 1);
    }
  }
  // Active player movement.
  const me = game.active;
  if (match.phase === 'play' && me) {
    const mv = moveVector(input);
    const base = (me.spd ?? 75) / 70 * 150;
    const speed = base * (mv.sprint ? 1.45 : 1) * sdt;
    if (mv.moving) {
      me.x += mv.x * speed; me.y += mv.y * speed;
      if (mv.sprint) spendStamina(match, me.id, sdt * 4);
    }
    me.x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, me.x));
    me.y = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.h - 10, me.y));
    if (input.powering) input.power = Math.min(1, input.power + dt * 1.4);
    // Ball sticks to its owner.
    if (ball.owner === me) { ball.x = me.x + 16; ball.y = me.y + 8; }
  }
  // AI for everyone else.
  const keeper = squads.away.find((p) => p.num === 1);
  for (const p of squads.home) {
    if (p !== game.active) stepPlayerAI(p, ball, sdt, false, p.num === 1);
  }
  for (const p of squads.away) stepPlayerAI(p, ball, sdt, false, p.num === 1);
  // Opponent tackle: the nearest outfield Wolf sometimes nicks the ball off
  // our carrier when he gets tight. Rare enough to stay fair (~1 in 3 per
  // second spent within 34px), and never by the keeper.
  if (match.phase === 'play' && ball.owner && ball.owner.team === 'home') {
    const carrier = ball.owner;
    const foe = nearestPlayer(squads.away, carrier.x, carrier.y);
    if (foe && foe.num !== 1 && Math.hypot(foe.x - carrier.x, foe.y - carrier.y) < 34
      && Math.random() < sdt * 0.35) {
      ball.owner = foe; foe.hasBall = true; carrier.hasBall = false;
      ball.x = foe.x + 16; ball.y = foe.y + 8;
      match.log.push(`${foe.name} tackles ${carrier.name}`);
    }
  }
  // Ball pickup: the intended receiver traps a pass at any speed; anyone else
  // takes a loose ball only once it has slowed down.
  let trapped = false;
  if (!ball.owner) {
    const target = ball.target;
    if (target && Math.hypot(target.x - ball.x, target.y - ball.y) < 34) {
      ball.owner = target; target.hasBall = true;
      ball.vx = 0; ball.vy = 0; ball.curve = 0; ball.wasShot = false; ball.target = null;
      if (target.team === 'home') game.active = target;
      trapped = true;
    }
  }
  if (!trapped && !ball.owner && (Math.abs(ball.vx) + Math.abs(ball.vy)) < 120) {
    const all = [...squads.home, ...squads.away];
    const near = nearestPlayer(all, ball.x, ball.y);
    if (near && Math.hypot(near.x - ball.x, near.y - ball.y) < 22) {
      ball.owner = near; near.hasBall = true;
      ball.vx = 0; ball.vy = 0; ball.curve = 0;
      if (near.team === 'away') addMeter(match, 'intercept', near.name);
      else game.active = near;
    }
  }
  stepBall(ball, sdt, match, keeper);
  if (match.phase === 'goal' && match.banner && match.banner.kind === 'goal') crowdReact(crowd, 'goal', match);
  stepCrowd(crowd, dt, match);
  // Stamina slowly recovers when a hero is off the ball.
  for (const h of ['ari', 'dario', 'zev', 'bram']) {
    match.stamina[h] = Math.min(100, match.stamina[h] + dt * 0.6);
  }
}

// ---- Staged screenshot scenes (deterministic; gameplay frozen) ----

function trailLine(x0, y0, x1, y1, n) {
  const pts = [];
  for (let i = 0; i <= n; i++) pts.push({ x: x0 + ((x1 - x0) * i) / n, y: y0 + ((y1 - y0) * i) / n, z: 0 });
  return pts;
}

function stageCover(game) {
  const { match, squads, ball, crowd } = game;
  match.clockSec = 81 * 60 + 24; match.scoreHome = 1; match.scoreAway = 2;
  match.special = 100; match.momentum = 82;
  const dario = squads.home.find((p) => p.id === 'dario');
  dario.x = 880; dario.y = 400;
  const ari = squads.home.find((p) => p.id === 'ari');
  ari.x = 760; ari.y = 300;
  const zev = squads.home.find((p) => p.id === 'zev');
  zev.x = 700; zev.y = 520;
  const keeper = squads.away.find((p) => p.num === 1);
  keeper.x = PITCH.x + PITCH.w - 30; keeper.y = PITCH.y + PITCH.h / 2 - 46;
  keeper.diving = 1; keeper.diveDir = -1;
  ball.owner = null; ball.free = true;
  ball.x = 1064; ball.y = 330; ball.z = 42; ball.vx = 620; ball.vy = -60; ball.vz = 0;
  ball.trailKind = 'lightning'; ball.shotKmh = 148; ball.shooter = dario;
  ball.trail = trailLine(896, 392, 1064, 330, 22);
  match.banner = { title: 'TEMPEST DRIVE 148 km/h', sub: 'DARIO FLINT — KEEPER REACH 2.1 m BEATEN', kind: 'goal', until: performance.now() + 60000 };
  match.shake = 3; match.flash = 0.5;
  crowd.explode = 2; crowd.wave = 0.2;
}

function stageBuildup(game) {
  const { match, squads, ball } = game;
  match.clockSec = 84 * 60 + 10; match.scoreHome = 1; match.scoreAway = 2;
  match.special = 82; match.momentum = 64;
  const ari = squads.home.find((p) => p.id === 'ari');
  const sana = squads.home.find((p) => p.name === 'SANA REYES');
  const zev = squads.home.find((p) => p.id === 'zev');
  ari.x = 640; ari.y = 330;
  sana.x = 520; sana.y = 430;
  // ZEV at y 330, not 250: the banner (y 236..310) covers anything at 250,
  // and the ball at his feet must stay visible below it.
  zev.x = 830; zev.y = 330;
  game.active = zev;
  ball.owner = zev; zev.hasBall = true;
  ball.x = zev.x + 16; ball.y = zev.y + 8;
  ball.trailKind = 'pass';
  ball.trail = [...trailLine(536, 422, 640, 330, 8), ...trailLine(656, 322, 830, 330, 8)];
  game.passChain = [{ x: 536, y: 422 }, { x: 640, y: 330 }, { x: 830, y: 330 }];
  match.banner = { title: 'BUILD THE MOVE — 3 PASSES, METER +24', sub: 'SANA → ARI → ZEV · next pass +8 SPECIAL', kind: 'special', until: performance.now() + 60000 };
}

function stageCurl(game) {
  const { match, squads, ball, crowd } = game;
  match.clockSec = 86 * 60 + 47; match.scoreHome = 1; match.scoreAway = 2;
  match.special = 100; match.momentum = 74;
  const ari = squads.home.find((p) => p.id === 'ari');
  ari.x = 900; ari.y = 470;
  // The wall: four Wolves jumping in front of the free kick.
  const wall = squads.away.filter((p) => ['SABLE KRO', 'TORR VANE', 'ASH WREN', 'PIKE SOLM'].includes(p.name));
  // Spaced 26px apart: the new body sprites are ~22px wide and must not merge.
  wall.forEach((w, i) => { w.x = 1010 + i * 26; w.y = 330 + (i % 2) * 44; });
  const keeper = squads.away.find((p) => p.num === 1);
  keeper.x = PITCH.x + PITCH.w - 30; keeper.y = PITCH.y + PITCH.h / 2 + 52;
  keeper.diving = 1; keeper.diveDir = 1;
  ball.owner = null; ball.free = true;
  ball.x = 1085; ball.y = 300; ball.z = 58; ball.vx = 480; ball.vy = -90; ball.vz = 0;
  ball.trailKind = 'spiral'; ball.shotKmh = 121; ball.shooter = ari; ball.curve = -260;
  ball.trail = trailLine(916, 462, 1085, 300, 22).map((p, i) => ({ ...p, y: p.y + Math.sin(i * 0.9) * 10 }));
  match.banner = { title: 'CYCLONE CURL 121 km/h — SLOW-MO ×0.25', sub: 'ARI SOLANO bends it round the wall', kind: 'special', until: performance.now() + 60000 };
  match.timeScale = 0.25;
  crowd.wave = 0.55;
}

function stageGoal(game) {
  const { match, squads, ball, crowd } = game;
  match.clockSec = 89 * 60 + 59; match.scoreHome = 2; match.scoreAway = 2;
  match.special = 0; match.momentum = 96;
  const dario = squads.home.find((p) => p.id === 'dario');
  dario.x = 1010; dario.y = 420;
  const keeper = squads.away.find((p) => p.num === 1);
  keeper.x = PITCH.x + PITCH.w - 30; keeper.y = PITCH.y + PITCH.h / 2 + 70;
  keeper.diving = 1; keeper.diveDir = 1;
  ball.owner = null; ball.free = true;
  ball.x = PITCH.x + PITCH.w - 4; ball.y = PITCH.y + PITCH.h / 2 - 30; ball.z = 10;
  ball.vx = 0; ball.vy = 0;
  ball.trailKind = 'lightning'; ball.shotKmh = 148; ball.shooter = dario;
  ball.trail = trailLine(1026, 412, 1228, 320, 18);
  // The banner number comes from the same styleScore() the live goal path
  // uses (registerGoal), so staged and live can never disagree: at momentum
  // 96 the crowd multiplier is 1.576, so 148 km/h scores +233.
  const { pts, formula } = styleScore(match, SPECIAL_SHOTS.find((s) => s.id === 'tempest'));
  match.banner = { title: 'GOAL! DARIO FLINT — TEMPEST DRIVE', sub: `GOAL +${pts} = ${formula} · 2–2 at 89:59`, kind: 'goal', until: performance.now() + 60000 };
  crowdReact(crowd, 'goal', match);
  crowd.explode = 3.5;
}

function applyStage(game, name) {
  game.staged = name;
  game.frozen = true;
  if (name === 'cover') stageCover(game);
  else if (name === 'buildup') stageBuildup(game);
  else if (name === 'curl') stageCurl(game);
  else if (name === 'goal') stageGoal(game);
}

function boot() {
  fitCanvas();
  const game = createGame();
  const h = handlers(game);
  bindInput(game.input, canvas, h);
  const params = new URLSearchParams(location.search);
  const shot = params.get('shot');
  if (shot) applyStage(game, shot);
  window.addEventListener('resize', fitCanvas);
  let last = performance.now();
  let paints = 0;
  function frame(now) {
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    game.t += dt;
    if (!game.frozen) stepLive(game, dt);
    else stepCrowd(game.crowd, dt, game.match);
    drawFrame(ctx, game, game.t);
    paints += 1;
    if (paints >= 2 && !window.__shotReady) window.__shotReady = true;
    requestAnimationFrame(frame);
  }
  requestAnimationFrame(frame);
  // Expose a tiny debug handle for the harness smoke test.
  window.__stormstrike = game;
}

boot();
