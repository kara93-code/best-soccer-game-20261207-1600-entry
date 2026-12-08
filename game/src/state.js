// STORMSTRIKE state — one job: the match itself (score, clock, meter, stamina,
// momentum, crowd multiplier, diagnosis, penalties). No drawing, no input here.
import { CUP_ROUNDS, METER_GAIN, PITCH, PLAYBOOK, SPECIAL_SHOTS } from './config.js';

export function createMatch() {
  return {
    phase: 'play', // play | special-select | slowmo | goal | missed | fulltime | penalties | ended
    scoreHome: 1,
    scoreAway: 2,
    clockSec: 81 * 60 + 24, // 81:24 — the final ten minutes, down 1–2
    clockRate: 12, // one real second = 12 match seconds (accelerated 90-minute match)
    special: 82, // SPECIAL meter 0–100
    momentum: 55, // crowd momentum 0–100; feeds the CROWD multiplier
    stamina: { ari: 88, dario: 72, zev: 80, bram: 90 },
    stylePoints: 0,
    banner: null, // { title, sub, kind, until }
    diagnosis: null, // { title, sub, fix }
    playbook: PLAYBOOK.map((p) => ({ ...p })),
    tacticTip: 'Keeper dives left 7/10 — aim right',
    keeperDiveLeft: 7, // out of 10 — the tip is a real number from the keeper model
    passes: 0,
    tackles: 0,
    shotsTaken: 0,
    goals: [],
    cards: [],
    offside: false,
    penalties: null, // { home: [], away: [], turn: 'home'|'away', round: 1, suddenDeath: false }
    result: null, // 'WIN' | 'LOSS' | 'DRAW-PENS'
    timeScale: 1,
    shake: 0,
    flash: 0,
    slowmo: 0,
    log: [],
  };
}

export function clockText(m) {
  const s = Math.min(90 * 60, Math.floor(m.clockSec));
  const mm = String(Math.floor(s / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return `${mm}:${ss}`;
}

export function crowdMultiplier(m) {
  // Momentum 0–100 maps to a CROWD multiplier of 1.0–1.6, shown on every goal.
  return 1 + (m.momentum / 100) * 0.6;
}

export function addMeter(m, kind, who) {
  const gain = METER_GAIN[kind] ?? 0;
  const before = m.special;
  m.special = Math.min(100, m.special + gain);
  m.log.push(`${who} +${gain} SPECIAL (${kind}) ${before}→${m.special}`);
  return gain;
}

export function spendStamina(m, heroId, amount) {
  m.stamina[heroId] = Math.max(0, (m.stamina[heroId] ?? 80) - amount);
}

export function shotPowerFactor(m, heroId) {
  // Low stamina = slower shot. A real decision: spend it or save it.
  const sta = m.stamina[heroId] ?? 80;
  return 0.75 + (sta / 100) * 0.25;
}

export function styleScore(m, shot) {
  // Every goal shows its formula, never a bare number.
  const mult = crowdMultiplier(m);
  const pts = Math.round(shot.speedKmh * mult);
  return { pts, formula: `POWER ${shot.speedKmh} × CROWD ×${mult.toFixed(1)}` };
}

export function registerGoal(m, shot, scorerName) {
  const { pts, formula } = styleScore(m, shot);
  m.stylePoints += pts;
  m.scoreHome += 1;
  m.momentum = Math.min(100, m.momentum + 25);
  m.goals.push({ scorer: scorerName, shot: shot.name, pts, formula, clock: clockText(m) });
  m.banner = {
    title: `GOAL! ${scorerName} — ${shot.name}`,
    sub: `+${pts} = ${formula}`,
    kind: 'goal',
    until: performance.now() + 4000,
  };
  m.phase = 'goal';
  return pts;
}

export function registerMiss(m, shot, keeperReachM, fix) {
  // G7 diagnosis: the miss is explained in numbers, with a fix.
  const ballTime = (18 / (shot.speedKmh / 3.6)).toFixed(2);
  const keeperTime = (keeperReachM * 0.18).toFixed(2);
  m.diagnosis = {
    title: `WHY IT MISSED — ${shot.name} ${shot.speedKmh} km/h vs KEEPER REACH ${keeperReachM.toFixed(1)} m`,
    sub: `Ball took ${ballTime} s to the corner; keeper covered it in ${keeperTime} s`,
    fix: fix || 'FIX → curl it',
  };
  m.banner = { title: 'SAVED!', sub: m.diagnosis.title, kind: 'saved', until: performance.now() + 3500 };
  m.phase = 'missed';
}

export function specialShotByKey(key) {
  return SPECIAL_SHOTS.find((s) => s.key === key) ?? null;
}

export function canSpecial(m) {
  return m.special >= 100;
}

export function bestFitShot(m, ball, squads) {
  // The ONE recommended shot for THIS moment, derived only from state that
  // already exists (clock, meter, ball, squad positions). Pure: the same
  // state always gives the same recommendation, so staged and live agree.
  // Priority is the brief's: PHOENIX > wall > high ball > low fast ball.
  if (m.special >= 100 && m.clockSec >= 80 * 60) return 'phoenix';
  // A defensive wall in front: 2+ away outfielders between the ball and the
  // Wolves goal, inside the shooting corridor. The keeper is not the wall.
  const goalX = PITCH.x + PITCH.w;
  let wall = 0;
  for (const p of squads.away) {
    if (p.num === 1) continue;
    if (p.x > ball.x + 20 && p.x < goalX && Math.abs(p.y - ball.y) <= 100) wall++;
  }
  if (wall >= 2) return 'cyclone';
  if ((ball.z || 0) > 25) return 'meteor'; // ball in the air: volley it
  const speed = Math.hypot(ball.vx || 0, ball.vy || 0);
  if ((ball.z || 0) <= 25 && speed > 260) return 'tidal'; // fast ball skimming the grass
  return 'tempest'; // open lane, straight thunderbolt
}

export function phoenixAvailable(m) {
  // PHOENIX RISING is the team ultimate: meter 100% AND the final ten minutes.
  return m.special >= 100 && m.clockSec >= 80 * 60;
}

export function startPenalties(m) {
  m.phase = 'penalties';
  m.penalties = { home: [], away: [], turn: 'home', round: 1, suddenDeath: false, over: false };
  m.banner = { title: 'FULL TIME 2–2 — PENALTIES', sub: 'Best of 5, then sudden death · BRAM TIDEWELL in goal', kind: 'pens', until: performance.now() + 4000 };
}

export function penaltyKick(m, scored, byHome) {
  const p = m.penalties;
  if (!p || p.over) return;
  if (byHome) p.home.push(scored ? 1 : 0); else p.away.push(scored ? 1 : 0);
  const hs = p.home.reduce((a, b) => a + b, 0);
  const as = p.away.reduce((a, b) => a + b, 0);
  const hr = p.home.length, ar = p.away.length;
  if (!p.suddenDeath && hr === 5 && ar === 5) {
    if (hs !== as) { p.over = true; m.result = hs > as ? 'WIN' : 'LOSS'; m.phase = 'ended'; }
    else { p.suddenDeath = true; }
  } else if (p.suddenDeath && hr === ar && hr > 5) {
    if (hs !== as) { p.over = true; m.result = hs > as ? 'WIN' : 'LOSS'; m.phase = 'ended'; }
  } else if (!p.suddenDeath && hr === 5 && ar < 5) {
    // Early decision check: one side cannot be caught.
    const remaining = 5 - ar;
    if (as + remaining < hs) { p.over = true; m.result = 'WIN'; m.phase = 'ended'; }
    if (hs + (5 - hr) < as) { p.over = true; m.result = 'LOSS'; m.phase = 'ended'; }
  }
  if (p.over) {
    m.banner = { title: `PENALTIES ${hs}–${as} — ${m.result === 'WIN' ? 'STORMSTRIKERS WIN THE CUP!' : 'WOLVES TAKE IT'}`, sub: 'Port Meridian Cup · Harbor Stadium', kind: 'pens', until: performance.now() + 6000 };
  }
}

export function cupProgress() {
  return CUP_ROUNDS;
}
