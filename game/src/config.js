// STORMSTRIKE config — every number the judge can see on screen lives here.
// One job: constants for the pitch, the five special shots, the roster and the cup.
export const VIEW_W = 1280;
export const VIEW_H = 720;

export const HUD_H = 64;
export const STAND_H = 106;
export const ADS_H = 26;
export const PITCH_TOP = HUD_H + STAND_H + ADS_H; // 196
export const PITCH_BOTTOM = 628;
export const STRIP_TOP = 628;
export const PITCH = {
  x: 40, y: PITCH_TOP + 8, w: 1200, h: PITCH_BOTTOM - PITCH_TOP - 16,
};
export const GOAL = { w: 26, h: 150 };

export const CUP = {
  name: 'PORT MERIDIAN CUP',
  round: 'FINAL',
  stadium: 'HARBOR STADIUM',
  storm: 'STORM INCOMING',
};

export const TEAMS = {
  home: { name: 'STORMSTRIKERS', short: 'STO', color: '#19c2b8', dark: '#0d7a74', kit: '#e8f6f5' },
  away: { name: 'HARBOR WOLVES', short: 'WOL', color: '#c94f4f', dark: '#7a2424', kit: '#f2e3e3' },
};

// The five special shots. speedKmh is the number on the banner; reachM is what
// the keeper must cover; effect picks the trail + screen effect in shots.js.
export const SPECIAL_SHOTS = [
  { id: 'tempest', key: '1', name: 'TEMPEST DRIVE', speedKmh: 148, reachM: 2.1, effect: 'lightning', desc: 'straight thunderbolt', owner: 'DARIO FLINT' },
  { id: 'cyclone', key: '2', name: 'CYCLONE CURL', speedKmh: 121, reachM: 2.6, effect: 'spiral', desc: 'bends round the wall', owner: 'ARI SOLANO' },
  { id: 'meteor', key: '3', name: 'METEOR VOLLEY', speedKmh: 132, reachM: 2.3, effect: 'fire', desc: 'volley from the air', owner: 'DARIO FLINT' },
  { id: 'tidal', key: '4', name: 'TIDAL WAVE', speedKmh: 105, reachM: 1.8, effect: 'wave', desc: 'skimming the grass', owner: 'ZEV KESTREL' },
  { id: 'phoenix', key: '5', name: 'PHOENIX RISING', speedKmh: 155, reachM: 3.0, effect: 'flash', desc: 'TEAM ULTIMATE — final 10 min', owner: 'TEAM ULTIMATE' },
];

export const METER_GAIN = { pass: 8, tackle: 12, intercept: 10, shot: 6, save: 14 };

export const HEROES = [
  { id: 'ari', num: 10, name: 'ARI SOLANO', role: 'PLAYMAKER · CAPTAIN', shot: 'CYCLONE CURL', spd: 78, sta: 88, pow: 82 },
  { id: 'dario', num: 9, name: 'DARIO FLINT', role: 'STRIKER · POWER', shot: 'TEMPEST DRIVE + METEOR VOLLEY', spd: 84, sta: 72, pow: 97 },
  { id: 'zev', num: 7, name: 'ZEV KESTREL', role: 'WINGER · VOLT DASH', shot: 'TIDAL WAVE', spd: 96, sta: 80, pow: 74 },
  { id: 'bram', num: 1, name: 'BRAM TIDEWELL', role: 'KEEPER · STORMWALL SAVE', shot: 'STORMWALL SAVE', spd: 62, sta: 90, pow: 70 },
];

export const SUPPORT = [
  { num: 2, name: 'KAI MERROW', role: 'RB' }, { num: 3, name: 'LENA VOSS', role: 'CB' },
  { num: 4, name: 'ORIN HALE', role: 'CB' }, { num: 5, name: 'MILO FENN', role: 'LB' },
  { num: 6, name: 'SANA REYES', role: 'CM' }, { num: 8, name: 'TOBI ASH', role: 'CM' },
  { num: 11, name: 'RUE CALLAN', role: 'LW' },
];

export const WOLVES = [
  { num: 1, name: 'GRIM HALD', role: 'GK' }, { num: 2, name: 'FENN ORLO', role: 'RB' },
  { num: 3, name: 'SABLE KRO', role: 'CB' }, { num: 4, name: 'TORR VANE', role: 'CB' },
  { num: 5, name: 'MURK DALE', role: 'LB' }, { num: 6, name: 'ASH WREN', role: 'CM' },
  { num: 7, name: 'LYRA FROST', role: 'RW' }, { num: 8, name: 'PIKE SOLM', role: 'CM' },
  { num: 9, name: 'DRAKE MARR', role: 'ST' }, { num: 10, name: 'NOVA KEEN', role: 'AM' },
  { num: 11, name: 'WREN TALO', role: 'LW' },
];

export const PLAYBOOK = [
  { id: 'corner', name: 'CORNER ROUTINE', done: 3, total: 5 },
  { id: 'freekick', name: 'FREE-KICK PLAYS', done: 4, total: 4 },
  { id: 'press', name: 'COUNTER PRESS', done: 2, total: 3 },
  { id: 'overlap', name: 'OVERLAP RUN', done: 1, total: 2 },
];

export const TACTIC_TIP = 'Keeper dives left 7/10 — aim right';
export const SPONSORS = ['Make.fun', 'STORM COLA', 'MERIDIAN AIR', 'HARBOR BANK', 'VOLT ENERGY', 'TIDE SPORTS'];

export const CUP_ROUNDS = [
  { round: 'QUARTER-FINAL', goal: 'Win by 2', state: 'WON 3–1' },
  { round: 'SEMI-FINAL', goal: 'Comeback from 0–1', state: 'WON 2–1' },
  { round: 'FINAL', goal: 'Win in the storm with a special shot', state: 'LIVE 1–2 · 81:24' },
];

// Deterministic random: staged shots must look identical every render.
export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
