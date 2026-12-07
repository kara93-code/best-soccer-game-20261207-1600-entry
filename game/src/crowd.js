// STORMSTRIKE crowd — one job: the stands. Three zones (home / neutral / away),
// each with its own reaction; a Mexican wave travels when momentum rises; a goal
// makes the home end explode and the away end go quiet.
import { HUD_H, STAND_H, VIEW_W, mulberry32 } from './config.js';

const ZONES = [
  { id: 'home', label: 'STORMSTRIKERS', x0: 0.02, x1: 0.40, base: '#19c2b8' },
  { id: 'neutral', label: 'NEUTRAL', x0: 0.41, x1: 0.60, base: '#e8c33a' },
  { id: 'away', label: 'WOLVES', x0: 0.61, x1: 0.98, base: '#c94f4f' },
];

const FAN_SKINS = ['#f2c09a', '#e8b088', '#d99a6c', '#b97a4e'];
const FAN_HAIRS = ['#241a10', '#14100c', '#4a2f16', '#d8a93b', '#8a8f96'];

export function createCrowd(seed = 20261207) {
  const rng = mulberry32(seed);
  const dots = [];
  for (const z of ZONES) {
    const n = 150;
    for (let i = 0; i < n; i++) {
      // Per-fan variation, seeded once so it never flickers between frames.
      const propRoll = rng();
      dots.push({
        zone: z.id,
        x: VIEW_W * (z.x0 + rng() * (z.x1 - z.x0)),
        y: HUD_H + 14 + rng() * (STAND_H - 30),
        r: 2.5 + rng() * 2.5,
        shade: rng(),
        phase: rng() * Math.PI * 2,
        standing: false,
        skin: FAN_SKINS[Math.floor(rng() * FAN_SKINS.length)],
        hair: FAN_HAIRS[Math.floor(rng() * FAN_HAIRS.length)],
        hat: rng() < 0.22, // cap in the zone colour
        prop: propRoll < 0.06 ? 'scarf' : propRoll < 0.09 ? 'flag' : null,
        scale: 0.85 + rng() * 0.3,
      });
    }
  }
  return {
    dots, zones: ZONES,
    wave: 0, // wave position 0..1 travelling across the stands
    waveOn: false,
    confetti: [], // {x, y, vx, vy, color, size}
    explode: 0, // seconds left of the goal explosion
  };
}

export function crowdReact(crowd, kind, match) {
  if (kind === 'goal') {
    crowd.explode = 3.5;
    for (let i = 0; i < 160; i++) {
      crowd.confetti.push({
        x: 60 + Math.random() * (VIEW_W - 120),
        y: HUD_H + 10 + Math.random() * 30,
        vx: (Math.random() - 0.5) * 90, vy: 30 + Math.random() * 90,
        color: ['#19c2b8', '#e8f6f5', '#e8c33a', '#ffffff'][i % 4],
        size: 3 + Math.random() * 4,
      });
    }
  }
  if (kind === 'save') crowd.waveOn = true;
  if (kind === 'wave') crowd.waveOn = true;
}

export function stepCrowd(crowd, dt, match) {
  // The wave travels while momentum is high; it dies down when the crowd cools.
  if (match.momentum > 70 || crowd.waveOn) {
    crowd.wave += dt * 0.35;
    if (crowd.wave > 1.2) { crowd.wave = 0; crowd.waveOn = false; }
  }
  if (crowd.explode > 0) crowd.explode -= dt;
  for (const c of crowd.confetti) {
    c.x += c.vx * dt; c.y += c.vy * dt; c.vy += 40 * dt;
  }
  crowd.confetti = crowd.confetti.filter((c) => c.y < HUD_H + STAND_H + 90);
  // Standing: home fans stand when we score or momentum is high; away fans sit
  // down (heads bowed) when we score.
  const homeUp = crowd.explode > 0 || match.momentum > 75;
  const awayDown = crowd.explode > 0;
  for (const d of crowd.dots) {
    if (d.zone === 'home') d.standing = homeUp;
    else if (d.zone === 'away') d.standing = !awayDown && match.momentum > 60;
    else d.standing = crowd.wave > 0 && Math.abs(d.x / VIEW_W - crowd.wave) < 0.06;
  }
}

export function zoneLabelAt(x) {
  for (const z of ZONES) if (x >= VIEW_W * z.x0 && x <= VIEW_W * z.x1) return z.label;
  return 'NEUTRAL';
}
