// STORMSTRIKE input — one job: keyboard + mouse. Every control is labelled on
// the HUD strip; nothing the player needs is hidden in a menu.
import { PITCH, VIEW_H, VIEW_W } from './config.js';

export function createInput() {
  return {
    keys: new Set(),
    mouse: { x: 0, y: 0, down: false },
    power: 0, // 0..1 while the shoot button is held
    powering: false,
    aim: null, // {x, y} clicked point in the goal
  };
}

export function bindInput(input, canvas, handlers) {
  const keymap = {
    KeyW: 'up', ArrowUp: 'up', KeyS: 'down', ArrowDown: 'down',
    KeyA: 'left', ArrowLeft: 'left', KeyD: 'right', ArrowRight: 'right',
    ShiftLeft: 'sprint', ShiftRight: 'sprint',
  };
  window.addEventListener('keydown', (e) => {
    if (e.code === 'Tab') { e.preventDefault(); handlers.switchPlayer(); return; }
    if (e.code === 'KeyJ') { handlers.pass('short'); return; }
    if (e.code === 'KeyK') { handlers.pass('lob'); return; }
    if (e.code === 'KeyX') { handlers.tackle(); return; }
    if (e.code === 'KeyE') { handlers.toggleSpecial(); return; }
    if (e.code === 'KeyL' || e.code === 'Space') {
      if (!input.powering) { input.powering = true; input.power = 0; }
      e.preventDefault();
      return;
    }
    if (/^[1-5]$/.test(e.key)) { handlers.pickSpecial(e.key); return; }
    const dir = keymap[e.code];
    if (dir) { input.keys.add(dir); e.preventDefault(); }
  });
  window.addEventListener('keyup', (e) => {
    const dir = keymap[e.code];
    if (dir) input.keys.delete(dir);
    if (e.code === 'KeyL' || e.code === 'Space') {
      if (input.powering) { handlers.shoot(input.power); input.powering = false; input.power = 0; }
    }
  });
  canvas.addEventListener('mousemove', (e) => {
    const r = canvas.getBoundingClientRect();
    input.mouse.x = ((e.clientX - r.left) / r.width) * VIEW_W;
    input.mouse.y = ((e.clientY - r.top) / r.height) * VIEW_H;
  });
  canvas.addEventListener('mousedown', (e) => {
    const r = canvas.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * VIEW_W;
    const y = ((e.clientY - r.top) / r.height) * VIEW_H;
    input.mouse.down = true;
    handlers.click(x, y);
  });
  window.addEventListener('mouseup', () => { input.mouse.down = false; });
}

export function moveVector(input) {
  let dx = 0, dy = 0;
  if (input.keys.has('left')) dx -= 1;
  if (input.keys.has('right')) dx += 1;
  if (input.keys.has('up')) dy -= 1;
  if (input.keys.has('down')) dy += 1;
  const len = Math.hypot(dx, dy) || 1;
  return { x: dx / len, y: dy / len, moving: dx !== 0 || dy !== 0, sprint: input.keys.has('sprint') };
}

export function goalAimPoint(input) {
  // Clicking inside the right goal picks an aim corner; otherwise shoot centre.
  if (input.aim) return input.aim;
  return { x: PITCH.x + PITCH.w + 4, y: PITCH.y + PITCH.h / 2 + (Math.random() - 0.5) * 80 };
}
