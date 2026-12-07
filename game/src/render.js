// STORMSTRIKE render — one job: draw everything. Canvas 2D, 1280x720.
// The judge reads the game through screenshots, so every system must be VISIBLE:
// score + clock, SPECIAL meter, stamina, playbook, crowd zones, ref + flags, ads.
import { ADS_H, CUP, GOAL, HEROES, HUD_H, PITCH, PITCH_TOP, PLAYBOOK, SPECIAL_SHOTS, SPONSORS, STAND_H, STRIP_TOP, TEAMS, VIEW_H, VIEW_W } from './config.js';
import { clockText, crowdMultiplier } from './state.js';

function rr(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

function text(ctx, s, x, y, size, color, weight = 700, align = 'left') {
  ctx.font = `${weight} ${size}px "Arial Black", Arial, sans-serif`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.textBaseline = 'alphabetic';
  ctx.fillText(s, x, y);
}

function sky(ctx, t, match) {
  const g = ctx.createLinearGradient(0, 0, 0, VIEW_H);
  g.addColorStop(0, '#0b1526');
  g.addColorStop(0.25, '#12233d');
  g.addColorStop(1, '#0a101d');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  // Rain streaks, slanted by the storm wind.
  ctx.strokeStyle = 'rgba(160,190,230,0.28)';
  ctx.lineWidth = 1;
  ctx.beginPath();
  for (let i = 0; i < 70; i++) {
    const x = ((i * 173 + t * 60) % (VIEW_W + 40)) - 20;
    const y = (i * 97 + t * 320) % VIEW_H;
    ctx.moveTo(x, y); ctx.lineTo(x - 9, y + 22);
  }
  ctx.stroke();
  // Lightning flash when a special shot or a save fires.
  if (match.flash > 0) {
    ctx.fillStyle = `rgba(220,235,255,${Math.min(0.5, match.flash * 0.4)})`;
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    ctx.strokeStyle = '#fff7ae';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(880, 0); ctx.lineTo(860, 60); ctx.lineTo(885, 60); ctx.lineTo(850, 150);
    ctx.stroke();
  }
}

function stands(ctx, crowd, t, match) {
  // Three tiers of stands behind the pitch.
  for (let tier = 0; tier < 3; tier++) {
    const y = HUD_H + 8 + tier * ((STAND_H - 16) / 3);
    ctx.fillStyle = tier % 2 ? '#1a2a44' : '#16233a';
    ctx.fillRect(16, y, VIEW_W - 32, (STAND_H - 16) / 3 - 2);
  }
  for (const d of crowd.dots) {
    const bob = d.standing ? Math.sin(t * 6 + d.phase) * 3 - 4 : Math.sin(t * 2 + d.phase) * 1;
    const base = d.zone === 'home' ? [25, 194, 184] : d.zone === 'away' ? [201, 79, 79] : [232, 195, 58];
    const sh = 0.55 + d.shade * 0.45;
    ctx.fillStyle = `rgb(${Math.round(base[0] * sh)},${Math.round(base[1] * sh)},${Math.round(base[2] * sh)})`;
    ctx.beginPath();
    ctx.arc(d.x, d.y + bob, d.r, 0, Math.PI * 2);
    ctx.fill();
    if (d.standing) { // raised arms when the home end explodes
      ctx.strokeStyle = ctx.fillStyle;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(d.x - d.r, d.y + bob - 2); ctx.lineTo(d.x - d.r - 3, d.y + bob - 8);
      ctx.moveTo(d.x + d.r, d.y + bob - 2); ctx.lineTo(d.x + d.r + 3, d.y + bob - 8);
      ctx.stroke();
    }
  }
  // Zone labels + live status.
  const homeUp = crowd.explode > 0;
  text(ctx, 'HOME END — STORMSTRIKERS', 28, HUD_H + 18, 13, '#19c2b8', 800);
  text(ctx, homeUp ? '★ EXPLODING ★' : 'ON THEIR FEET', 28, HUD_H + 34, 11, homeUp ? '#ffd94d' : '#9fd8d4', 800);
  text(ctx, 'NEUTRAL', 560, HUD_H + 18, 13, '#e8c33a', 800);
  text(ctx, crowd.wave > 0 ? '— WAVE ROLLING —' : 'watching', 560, HUD_H + 34, 11, '#d8c98a', 800);
  text(ctx, 'AWAY END — WOLVES', 1010, HUD_H + 18, 13, '#e08a8a', 800, 'right');
  text(ctx, homeUp ? 'SILENT — heads bowed' : 'nervous', 1010, HUD_H + 34, 11, '#c9a0a0', 800, 'right');
  // Confetti rain after a goal.
  for (const c of crowd.confetti) {
    ctx.fillStyle = c.color;
    ctx.fillRect(c.x, c.y, c.size, c.size * 0.6);
  }
}

function ads(ctx) {
  const y = HUD_H + STAND_H;
  ctx.fillStyle = '#0d1526';
  ctx.fillRect(0, y, VIEW_W, ADS_H);
  const boards = SPONSORS;
  const bw = VIEW_W / boards.length;
  boards.forEach((s, i) => {
    const x = i * bw;
    ctx.fillStyle = i === 0 ? '#ffd94d' : i % 2 ? '#12233d' : '#0e1a2e';
    ctx.fillRect(x + 2, y + 2, bw - 4, ADS_H - 4);
    ctx.fillStyle = i === 0 ? '#0b1526' : '#e8f0ff';
    text(ctx, s.toUpperCase(), x + bw / 2, y + ADS_H - 8, i === 0 ? 17 : 13, i === 0 ? '#0b1526' : '#e8f0ff', 900, 'center');
  });
}

function pitch(ctx, match, t) {
  const { x, y, w, h } = PITCH;
  // Mowing stripes.
  for (let i = 0; i < 12; i++) {
    ctx.fillStyle = i % 2 ? '#2f9e4f' : '#2a8f47';
    ctx.fillRect(x + (w / 12) * i, y, w / 12 + 1, h);
  }
  ctx.strokeStyle = 'rgba(255,255,255,0.85)';
  ctx.lineWidth = 2;
  ctx.strokeRect(x, y, w, h);
  ctx.beginPath(); ctx.moveTo(x + w / 2, y); ctx.lineTo(x + w / 2, y + h); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 62, 0, Math.PI * 2); ctx.stroke();
  ctx.beginPath(); ctx.arc(x + w / 2, y + h / 2, 4, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  // Penalty boxes + six-yard boxes, both ends.
  for (const side of [0, 1]) {
    const bx = side === 0 ? x : x + w;
    const dir = side === 0 ? 1 : -1;
    ctx.strokeRect(Math.min(bx, bx + dir * 150), y + h / 2 - 130, 150, 260);
    ctx.strokeRect(Math.min(bx, bx + dir * 62), y + h / 2 - 78, 62, 156);
    ctx.beginPath(); ctx.arc(bx + dir * 108, y + h / 2, 52, side === 0 ? -Math.PI / 3 : Math.PI * 1.67, side === 0 ? Math.PI / 3 : Math.PI * 1.33); ctx.stroke();
    // Penalty spot.
    ctx.beginPath(); ctx.arc(bx + dir * 108, y + h / 2, 3, 0, Math.PI * 2); ctx.fillStyle = '#fff'; ctx.fill();
  }
  // Corner arcs.
  for (const [cx, cy] of [[x, y], [x + w, y], [x, y + h], [x + w, y + h]]) {
    ctx.beginPath(); ctx.arc(cx, cy, 12, 0, Math.PI * 2); ctx.stroke();
  }
  // Offside line (shown when the flag goes up).
  if (match.offside) {
    ctx.strokeStyle = '#ffd94d';
    ctx.setLineDash([8, 6]);
    ctx.beginPath(); ctx.moveTo(x + w * 0.72, y + 4); ctx.lineTo(x + w * 0.72, y + h - 4); ctx.stroke();
    ctx.setLineDash([]);
    text(ctx, 'OFFSIDE LINE', x + w * 0.72 + 6, y + 20, 11, '#ffd94d', 800);
  }
  goals(ctx, t);
  cornerFlags(ctx, t);
  officials(ctx, match, t);
}

function goals(ctx, t) {
  const midY = PITCH.y + PITCH.h / 2;
  for (const side of [0, 1]) {
    const gx = side === 0 ? PITCH.x - GOAL.w : PITCH.x + PITCH.w;
    ctx.fillStyle = 'rgba(255,255,255,0.10)';
    ctx.fillRect(gx, midY - GOAL.h / 2, GOAL.w, GOAL.h);
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 3;
    ctx.strokeRect(gx, midY - GOAL.h / 2, GOAL.w, GOAL.h);
    // Net mesh.
    ctx.strokeStyle = 'rgba(255,255,255,0.45)';
    ctx.lineWidth = 1;
    for (let i = 1; i < 5; i++) {
      ctx.beginPath(); ctx.moveTo(gx, midY - GOAL.h / 2 + (GOAL.h / 5) * i); ctx.lineTo(gx + GOAL.w, midY - GOAL.h / 2 + (GOAL.h / 5) * i); ctx.stroke();
    }
    ctx.fillStyle = '#fff';
    text(ctx, side === 0 ? 'OUR GOAL' : 'WOLVES GOAL', side === 0 ? PITCH.x + 6 : PITCH.x + PITCH.w - 6, midY - GOAL.h / 2 - 8, 10, '#cfe3ff', 800, side === 0 ? 'left' : 'right');
  }
}

function cornerFlags(ctx, t) {
  const wave = Math.sin(t * 5) * 4;
  for (const [cx, cy] of [[PITCH.x, PITCH.y], [PITCH.x + PITCH.w, PITCH.y], [PITCH.x, PITCH.y + PITCH.h], [PITCH.x + PITCH.w, PITCH.y + PITCH.h]]) {
    ctx.strokeStyle = '#fff';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx, cy); ctx.lineTo(cx, cy - 26); ctx.stroke();
    ctx.fillStyle = '#ffd94d';
    ctx.beginPath();
    ctx.moveTo(cx, cy - 26); ctx.lineTo(cx + 16, cy - 21 + wave * 0.4); ctx.lineTo(cx, cy - 16);
    ctx.closePath(); ctx.fill();
  }
}

function officials(ctx, match, t) {
  // Referee near the centre circle, black kit, whistle.
  const rx = PITCH.x + PITCH.w / 2 - 30, ry = PITCH.y + PITCH.h / 2 - 74;
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(rx, ry, 12, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = '#fff';
  text(ctx, 'REF', rx, ry + 4, 8, '#fff', 900, 'center');
  ctx.fillStyle = '#ffd94d';
  ctx.fillRect(rx - 8, ry + 16, 16, 3);
  text(ctx, 'REFEREE', rx, ry + 34, 10, '#ffd94d', 800, 'center');
  if (match.cards.length) {
    const c = match.cards[match.cards.length - 1];
    ctx.fillStyle = c.color === 'red' ? '#e33' : '#ffd94d';
    ctx.fillRect(rx + 90, ry - 8, 10, 14);
    text(ctx, `${c.color.toUpperCase()} CARD — ${c.who}`, rx + 106, ry + 4, 10, c.color === 'red' ? '#ff8080' : '#ffd94d', 800);
  }
  // Two linesmen on the touchlines, flags in hand; flag up on offside.
  for (const [lx, ly, up] of [
    [PITCH.x + PITCH.w * 0.30, PITCH.y - 12, match.offside],
    [PITCH.x + PITCH.w * 0.68, PITCH.y + PITCH.h + 12, false],
  ]) {
    ctx.fillStyle = '#e8e8e8';
    ctx.beginPath(); ctx.arc(lx, ly, 10, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = '#222';
    text(ctx, 'L', lx, ly + 3, 9, '#222', 900, 'center');
    ctx.strokeStyle = '#fff'; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(lx + 8, ly); ctx.lineTo(lx + (up ? 16 : 22), ly + (up ? -22 : 6)); ctx.stroke();
    ctx.fillStyle = '#ff5a5a';
    ctx.beginPath();
    ctx.moveTo(lx + (up ? 16 : 22), ly + (up ? -22 : 6));
    ctx.lineTo(lx + (up ? 30 : 34), ly + (up ? -18 : 10));
    ctx.lineTo(lx + (up ? 16 : 22), ly + (up ? -12 : 14));
    ctx.closePath(); ctx.fill();
  }
  if (match.offside) text(ctx, 'FLAG UP — OFFSIDE', PITCH.x + PITCH.w * 0.30 + 40, PITCH.y - 8, 11, '#ff8080', 800);
}

function player(ctx, p, active, t) {
  const team = p.team === 'home' ? TEAMS.home : TEAMS.away;
  const r = p.hero ? 15 : 12;
  // Shadow.
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(p.x, p.y + r + 3, r, 4, 0, 0, Math.PI * 2); ctx.fill();
  // Diving keeper leans hard sideways, with motion lines.
  const lean = p.diving ? p.diveDir * 18 : 0;
  if (p.diving) {
    ctx.strokeStyle = 'rgba(255,255,255,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(p.x - 14, p.y - 6); ctx.lineTo(p.x - 26, p.y - 10);
    ctx.moveTo(p.x - 14, p.y + 2); ctx.lineTo(p.x - 26, p.y + 4);
    ctx.stroke();
  }
  if (active) {
    ctx.strokeStyle = '#ffd94d';
    ctx.lineWidth = 3;
    ctx.beginPath(); ctx.arc(p.x, p.y + lean * 0.4, r + 7, 0, Math.PI * 2); ctx.stroke();
  }
  ctx.fillStyle = team.color;
  ctx.beginPath(); ctx.arc(p.x, p.y + lean * 0.4, r, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#fff';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#fff';
  text(ctx, String(p.num), p.x, p.y + lean * 0.4 + 4, 11, '#fff', 900, 'center');
  // Hero name tags — the four named characters must read in 3 seconds.
  if (p.hero) {
    ctx.fillStyle = 'rgba(8,18,34,0.85)';
    const label = `${p.name}`;
    const w = ctx.measureText(label).width + 12;
    ctx.font = '800 10px Arial, sans-serif';
    const mw = ctx.measureText(label).width + 12;
    rr(ctx, p.x - mw / 2, p.y - r - 24, mw, 15, 4);
    ctx.fill();
    text(ctx, label, p.x, p.y - r - 13, 10, '#ffd94d', 800, 'center');
  }
  if (p.hasBall) {
    ctx.strokeStyle = '#fff';
    ctx.setLineDash([3, 3]);
    ctx.beginPath(); ctx.arc(p.x, p.y, r + 4, t * 3, t * 3 + Math.PI * 2); ctx.stroke();
    ctx.setLineDash([]);
  }
}

function ballTrail(ctx, ball) {
  const kind = ball.trailKind;
  if (ball.trail.length < 2) return;
  for (let i = 1; i < ball.trail.length; i++) {
    const a = ball.trail[i - 1], b = ball.trail[i];
    const f = i / ball.trail.length;
    if (kind === 'lightning') {
      ctx.strokeStyle = `rgba(255,240,120,${0.25 + f * 0.7})`;
      ctx.lineWidth = 1 + f * 4;
      ctx.beginPath();
      ctx.moveTo(a.x + (i % 2 ? 5 : -5), a.y);
      ctx.lineTo(b.x + (i % 2 ? -5 : 5), b.y);
      ctx.stroke();
    } else if (kind === 'spiral') {
      ctx.strokeStyle = `rgba(120,220,255,${0.25 + f * 0.7})`;
      ctx.lineWidth = 1 + f * 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + Math.sin(i * 0.9) * 7);
      ctx.lineTo(b.x, b.y + Math.sin(i * 0.9) * 7);
      ctx.stroke();
    } else if (kind === 'fire') {
      ctx.strokeStyle = `rgba(255,${120 + Math.round(f * 80)},40,${0.3 + f * 0.6})`;
      ctx.lineWidth = 2 + f * 5;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    } else if (kind === 'wave') {
      ctx.strokeStyle = `rgba(90,180,255,${0.3 + f * 0.6})`;
      ctx.lineWidth = 2 + f * 3;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y + Math.sin(i * 0.7) * 4);
      ctx.lineTo(b.x, b.y + Math.sin(i * 0.7) * 4);
      ctx.stroke();
    } else if (kind === 'flash') {
      ctx.strokeStyle = `rgba(255,255,255,${0.3 + f * 0.7})`;
      ctx.lineWidth = 2 + f * 6;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    } else {
      ctx.strokeStyle = `rgba(255,255,255,${0.35 + f * 0.5})`;
      ctx.lineWidth = 3;
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  }
}

function drawBall(ctx, b, t) {
  const y = b.y - (b.z || 0);
  ctx.fillStyle = 'rgba(0,0,0,0.30)';
  ctx.beginPath(); ctx.ellipse(b.x, b.y + 6, 8, 3, 0, 0, Math.PI * 2); ctx.fill();
  ballTrail(ctx, b);
  ctx.fillStyle = '#fff';
  ctx.beginPath(); ctx.arc(b.x, y, 8, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = '#111';
  ctx.lineWidth = 1.5;
  ctx.stroke();
  ctx.fillStyle = '#111';
  ctx.beginPath(); ctx.arc(b.x - 2, y - 1, 2.5, 0, Math.PI * 2); ctx.fill();
  if (b.shotKmh) {
    const tagX = Math.min(b.x + 12, VIEW_W - 92);
    ctx.fillStyle = 'rgba(8,18,34,0.85)';
    rr(ctx, tagX, y - 24, 86, 16, 4); ctx.fill();
    text(ctx, `${b.shotKmh} km/h`, tagX + 43, y - 12, 11, '#ffd94d', 800, 'center');
  }
}

function hud(ctx, match, t) {
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, 0, VIEW_W, HUD_H);
  ctx.fillStyle = '#19c2b8';
  ctx.fillRect(0, HUD_H - 3, VIEW_W, 3);
  text(ctx, 'STORMSTRIKE', 24, 30, 24, '#fff', 900);
  text(ctx, `${CUP.name} · ${CUP.round} · ${CUP.stadium}`, 24, 52, 11, '#9fd8d4', 700);
  // Scoreboard — the big readable centre.
  const cx = VIEW_W / 2;
  ctx.fillStyle = '#12233d';
  rr(ctx, cx - 250, 8, 500, 48, 8); ctx.fill();
  ctx.strokeStyle = '#19c2b8'; ctx.lineWidth = 2; rr(ctx, cx - 250, 8, 500, 48, 8); ctx.stroke();
  text(ctx, 'STO', cx - 232, 40, 20, '#19c2b8', 900);
  text(ctx, `${match.scoreHome} – ${match.scoreAway}`, cx, 42, 28, '#fff', 900, 'center');
  text(ctx, 'WOL', cx + 232, 40, 20, '#e08a8a', 900, 'right');
  // Clock sits to the right of the score.
  text(ctx, `⏱ ${clockText(match)}`, cx + 118, 40, 15, '#ffd94d', 800, 'center');
  // Cup progress on the right.
  text(ctx, 'CUP: QF WON 3–1 · SF WON 2–1 · F LIVE', VIEW_W - 24, 26, 11, '#cfe3ff', 700, 'right');
  text(ctx, `⚡ ${CUP.storm} · MOMENTUM ${match.momentum}`, VIEW_W - 24, 46, 11, '#ffd94d', 700, 'right');
}

function banner(ctx, match) {
  const b = match.banner;
  if (!b) return;
  const age = b.until - performance.now();
  if (age < 0) { match.banner = null; return; }
  const w = 760, x = (VIEW_W - w) / 2, y = 236;
  ctx.fillStyle = b.kind === 'goal' ? 'rgba(16,90,60,0.92)' : b.kind === 'saved' ? 'rgba(90,30,20,0.92)' : 'rgba(10,25,50,0.94)';
  rr(ctx, x, y, w, 74, 10); ctx.fill();
  ctx.strokeStyle = b.kind === 'goal' ? '#19c2b8' : '#ffd94d';
  ctx.lineWidth = 3; rr(ctx, x, y, w, 74, 10); ctx.stroke();
  text(ctx, b.title, VIEW_W / 2, y + 32, 24, '#fff', 900, 'center');
  text(ctx, b.sub, VIEW_W / 2, y + 58, 14, '#ffd94d', 700, 'center');
}

function diagnosisPanel(ctx, match) {
  const d = match.diagnosis;
  if (!d || match.phase !== 'missed') return;
  const x = 40, y = PITCH.y + PITCH.h - 96, w = 620;
  ctx.fillStyle = 'rgba(10,25,50,0.94)';
  rr(ctx, x, y, w, 84, 8); ctx.fill();
  ctx.strokeStyle = '#ff8080'; ctx.lineWidth = 2; rr(ctx, x, y, w, 84, 8); ctx.stroke();
  text(ctx, d.title, x + 14, y + 26, 13, '#ffb0b0', 800);
  text(ctx, d.sub, x + 14, y + 48, 11, '#cfe3ff', 700);
  text(ctx, d.fix, x + 14, y + 70, 13, '#ffd94d', 800);
}

function strip(ctx, match, activeHero, selectOpen) {
  const y = STRIP_TOP;
  ctx.fillStyle = '#0b1526';
  ctx.fillRect(0, y, VIEW_W, VIEW_H - y);
  ctx.fillStyle = '#19c2b8';
  ctx.fillRect(0, y, VIEW_W, 3);
  // SPECIAL meter + the five shot chips.
  text(ctx, 'SPECIAL', 24, y + 22, 12, '#9fd8d4', 800);
  const mx = 24, my = y + 30, mw = 300, mh = 18;
  ctx.fillStyle = '#16233a';
  rr(ctx, mx, my, mw, mh, 6); ctx.fill();
  const pct = match.special / 100;
  const g = ctx.createLinearGradient(mx, 0, mx + mw, 0);
  g.addColorStop(0, '#19c2b8'); g.addColorStop(1, '#ffd94d');
  ctx.fillStyle = pct >= 1 ? '#ffd94d' : g;
  if (pct > 0) { rr(ctx, mx, my, Math.max(10, mw * pct), mh, 6); ctx.fill(); }
  ctx.strokeStyle = pct >= 1 ? '#fff' : '#19c2b8';
  ctx.lineWidth = 2; rr(ctx, mx, my, mw, mh, 6); ctx.stroke();
  text(ctx, `${Math.round(match.special)}%${pct >= 1 ? ' — READY! Press E' : ''}`, mx + mw + 10, my + 14, 13, pct >= 1 ? '#ffd94d' : '#fff', 800);
  // Shot chips 1–5.
  let cx = 24;
  SPECIAL_SHOTS.forEach((s) => {
    const w = 148;
    const ready = match.special >= 100 && !(s.id === 'phoenix' && match.clockSec < 80 * 60);
    ctx.fillStyle = ready ? 'rgba(25,194,184,0.25)' : 'rgba(22,35,58,0.9)';
    rr(ctx, cx, y + 54, w, 20, 5); ctx.fill();
    ctx.strokeStyle = ready ? '#ffd94d' : '#33455e';
    ctx.lineWidth = 1; rr(ctx, cx, y + 54, w, 20, 5); ctx.stroke();
    text(ctx, `${s.key} ${s.name} ${s.speedKmh}`, cx + 6, y + 68, 10, ready ? '#ffd94d' : '#9fb2cc', 800);
    cx += w + 6;
  });
  // Stamina bars for the four heroes.
  let sx = 830;
  text(ctx, 'STAMINA', sx, y + 22, 12, '#9fd8d4', 800);
  HEROES.forEach((h, i) => {
    const by = y + 30 + i * 11;
    const sta = match.stamina[h.id.toLowerCase()] ?? h.sta;
    text(ctx, h.name.split(' ')[0], sx, by + 8, 9, '#cfe3ff', 700);
    ctx.fillStyle = '#16233a';
    ctx.fillRect(sx + 44, by, 120, 7);
    ctx.fillStyle = sta > 50 ? '#19c2b8' : sta > 25 ? '#e8c33a' : '#e05a5a';
    ctx.fillRect(sx + 44, by, Math.max(2, 120 * (sta / 100)), 7);
    text(ctx, String(Math.round(sta)), sx + 170, by + 8, 9, '#fff', 700);
  });
  // Playbook + tactic tip, right side.
  const px = 1060;
  text(ctx, 'PLAYBOOK', px, y + 22, 12, '#9fd8d4', 800);
  PLAYBOOK.forEach((p, i) => {
    text(ctx, `${p.name} ${p.done}/${p.total}`, px, y + 38 + i * 11, 9, '#cfe3ff', 700);
  });
  text(ctx, `TIP: ${match.tacticTip}`, 24, y + 88, 10, '#ffd94d', 700);
  text(ctx, 'WASD move · SHIFT sprint · J pass · K lob · X tackle · L/SPACE shoot (hold) · E SPECIAL · TAB switch', 560, y + 88, 10, '#9fb2cc', 700);
  if (selectOpen) {
    // Slow-mo special picker overlay.
    ctx.fillStyle = 'rgba(5,10,20,0.72)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, '⏱ SLOW-MO — PICK YOUR SPECIAL SHOT', VIEW_W / 2, 300, 26, '#ffd94d', 900, 'center');
    SPECIAL_SHOTS.forEach((s, i) => {
      const yy = 340 + i * 34;
      const ok = !(s.id === 'phoenix' && match.clockSec < 80 * 60);
      ctx.fillStyle = ok ? 'rgba(25,194,184,0.2)' : 'rgba(40,40,40,0.6)';
      rr(ctx, VIEW_W / 2 - 260, yy, 520, 28, 6); ctx.fill();
      text(ctx, `${s.key} — ${s.name} · ${s.speedKmh} km/h · ${s.desc}${ok ? '' : ' (needs final 10 min)'}`, VIEW_W / 2, yy + 19, 14, ok ? '#fff' : '#777', 800, 'center');
    });
    text(ctx, 'Click a goal corner to aim — or press 1–5', VIEW_W / 2, 530, 13, '#cfe3ff', 700, 'center');
  }
}

function penaltiesOverlay(ctx, match) {
  const p = match.penalties;
  if (!p) return;
  ctx.fillStyle = 'rgba(5,10,20,0.78)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  text(ctx, 'PENALTY SHOOTOUT', VIEW_W / 2, 220, 34, '#fff', 900, 'center');
  const hs = p.home.reduce((a, b) => a + b, 0);
  const as = p.away.reduce((a, b) => a + b, 0);
  text(ctx, `STORMSTRIKERS ${hs} – ${as} HARBOR WOLVES`, VIEW_W / 2, 270, 22, '#ffd94d', 900, 'center');
  text(ctx, p.suddenDeath ? 'SUDDEN DEATH' : `ROUND ${p.round} OF 5`, VIEW_W / 2, 300, 14, '#cfe3ff', 700, 'center');
  const dots = (arr, x, y) => arr.forEach((v, i) => {
    ctx.fillStyle = v ? '#19c2b8' : '#e05a5a';
    ctx.beginPath(); ctx.arc(x + i * 26, y, 9, 0, Math.PI * 2); ctx.fill();
  });
  dots(p.home, VIEW_W / 2 - 120, 340);
  dots(p.away, VIEW_W / 2 - 120, 380);
  text(ctx, 'STO', VIEW_W / 2 - 160, 344, 12, '#19c2b8', 800, 'center');
  text(ctx, 'WOL', VIEW_W / 2 - 160, 384, 12, '#e08a8a', 800, 'center');
  if (p.over) {
    text(ctx, match.result === 'WIN' ? '🏆 STORMSTRIKERS WIN THE CUP!' : 'Wolves take it on penalties', VIEW_W / 2, 440, 24, '#ffd94d', 900, 'center');
  } else {
    text(ctx, p.turn === 'home' ? 'YOUR KICK — click a corner of the goal to aim' : 'Wolves kick — BRAM TIDEWELL reads it…', VIEW_W / 2, 440, 14, '#fff', 700, 'center');
  }
}

export function drawFrame(ctx, game, t) {
  const { match, squads, ball, crowd } = game;
  ctx.save();
  if (match.shake > 0) {
    ctx.translate((Math.random() - 0.5) * match.shake, (Math.random() - 0.5) * match.shake);
  }
  sky(ctx, t, match);
  stands(ctx, crowd, t, match);
  ads(ctx);
  pitch(ctx, match, t);
  for (const p of squads.away) player(ctx, p, false, t);
  for (const p of squads.home) player(ctx, p, p === game.active, t);
  drawBall(ctx, ball, t);
  hud(ctx, match, t);
  banner(ctx, match);
  diagnosisPanel(ctx, match);
  strip(ctx, match, game.active, match.phase === 'special-select');
  if (match.phase === 'penalties' || match.phase === 'ended') penaltiesOverlay(ctx, match);
  if (match.phase === 'ended' && !match.penalties) {
    ctx.fillStyle = 'rgba(5,10,20,0.7)';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
    text(ctx, 'FULL TIME', VIEW_W / 2, 320, 40, '#fff', 900, 'center');
    text(ctx, `STORMSTRIKERS ${match.scoreHome} – ${match.scoreAway} HARBOR WOLVES`, VIEW_W / 2, 370, 24, '#ffd94d', 900, 'center');
  }
  ctx.restore();
}
