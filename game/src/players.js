// STORMSTRIKE players — one job: who is on the pitch, where they stand, how they move.
// Home attacks right (toward the Wolves goal); away attacks left.
import { HEROES, PITCH, SUPPORT, WOLVES } from './config.js';

const HOME_SPOTS = { // formation spots as fractions of the pitch (x: 0 left → 1 right)
  bram: [0.04, 0.50], ari: [0.52, 0.50], dario: [0.74, 0.46], zev: [0.66, 0.16],
  'KAI MERROW': [0.24, 0.12], 'LENA VOSS': [0.20, 0.38], 'ORIN HALE': [0.20, 0.62],
  'MILO FENN': [0.24, 0.88], 'SANA REYES': [0.42, 0.34], 'TOBI ASH': [0.42, 0.66],
  'RUE CALLAN': [0.66, 0.84],
};
const AWAY_SPOTS = {
  'GRIM HALD': [0.96, 0.50], 'FENN ORLO': [0.76, 0.12], 'SABLE KRO': [0.80, 0.38],
  'TORR VANE': [0.80, 0.62], 'MURK DALE': [0.76, 0.88], 'ASH WREN': [0.58, 0.34],
  'LYRA FROST': [0.62, 0.14], 'PIKE SOLM': [0.58, 0.66], 'DRAKE MARR': [0.30, 0.46],
  'NOVA KEEN': [0.44, 0.50], 'WREN TALO': [0.62, 0.86],
};

function spotXY(spot) {
  return { x: PITCH.x + spot[0] * PITCH.w, y: PITCH.y + spot[1] * PITCH.h };
}

export function createSquads() {
  const home = [];
  for (const h of HEROES) {
    const s = spotXY(HOME_SPOTS[h.id]);
    home.push({ ...h, team: 'home', hero: true, x: s.x, y: s.y, hx: s.x, hy: s.y, vx: 0, vy: 0, stamina: h.sta, hasBall: false, diving: 0, diveDir: 0 });
  }
  for (const s of SUPPORT) {
    const p = spotXY(HOME_SPOTS[s.name]);
    home.push({ ...s, team: 'home', hero: false, x: p.x, y: p.y, hx: p.x, hy: p.y, vx: 0, vy: 0, stamina: 80, hasBall: false, diving: 0, diveDir: 0 });
  }
  const away = [];
  for (const w of WOLVES) {
    const p = spotXY(AWAY_SPOTS[w.name]);
    away.push({ ...w, team: 'away', hero: false, x: p.x, y: p.y, hx: p.x, hy: p.y, vx: 0, vy: 0, stamina: 80, hasBall: false, diving: 0, diveDir: 0 });
  }
  return { home, away };
}

export function nearestPlayer(players, x, y) {
  let best = null; let bd = Infinity;
  for (const p of players) {
    const d = (p.x - x) ** 2 + (p.y - y) ** 2;
    if (d < bd) { bd = d; best = p; }
  }
  return best;
}

export function nearestTeammateInDirection(players, from, dx, dy) {
  let best = null; let bd = Infinity;
  const len = Math.hypot(dx, dy) || 1;
  const nx = dx / len, ny = dy / len;
  for (const p of players) {
    if (p === from) continue;
    const rx = p.x - from.x, ry = p.y - from.y;
    const along = rx * nx + ry * ny;
    if (along < 30) continue; // must be roughly ahead
    const side = Math.abs(rx * ny - ry * nx);
    const score = along + side * 2;
    if (score < bd) { bd = score; best = p; }
  }
  return best;
}

// Simple AI: outfield players drift back to their spot, then chase the ball when
// it is near their zone; the keeper shadows the ball's y on his line.
export function stepPlayerAI(p, ball, dt, isActive, isKeeper) {
  const speed = (p.spd ?? 70) / 70 * 95 * dt;
  let tx = p.hx, ty = p.hy;
  const db = Math.hypot(ball.x - p.x, ball.y - p.y);
  if (isKeeper) {
    tx = p.hx; ty = PITCH.y + PITCH.h / 2 + (ball.y - (PITCH.y + PITCH.h / 2)) * 0.55;
    tx = Math.max(PITCH.x + 14, Math.min(PITCH.x + 44, tx));
  } else if (ball.owner && ball.owner.team === p.team) {
    // Support run: push upfield from your spot. Teammates must NEVER swarm
    // the carrier — a swarm leaves nobody ahead to pass to.
    const dir = p.team === 'home' ? 1 : -1;
    tx = p.hx + dir * 70; ty = p.hy;
  } else if (!isActive && db < 220) {
    tx = ball.x; ty = ball.y;
  }
  const dx = tx - p.x, dy = ty - p.y;
  const d = Math.hypot(dx, dy);
  if (d > 2) {
    const s = Math.min(speed, d);
    p.x += (dx / d) * s; p.y += (dy / d) * s;
  }
  // Keep everyone inside the pitch.
  p.x = Math.max(PITCH.x + 10, Math.min(PITCH.x + PITCH.w - 10, p.x));
  p.y = Math.max(PITCH.y + 10, Math.min(PITCH.y + PITCH.h - 10, p.y));
}

export function keeperDive(keeper, ballY, dir) {
  keeper.diving = 1;
  keeper.diveDir = dir; // -1 up, +1 down
  keeper.vy = dir * 260;
}

export function playerLabel(p) {
  return `${p.num} ${p.name}`;
}
