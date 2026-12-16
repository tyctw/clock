import React, { useEffect, useRef } from 'react';

export const foldDuration = 1900;
export const burstTime = 2320;
const tau = Math.PI * 2;
const clamp = (n: number) => Math.min(1, Math.max(0, n));
const ease = (n: number) => { const t = clamp(n); return t * t * (3 - 2 * t); };
type Context = CanvasRenderingContext2D;
type Point = [number, number];

function glow(ctx: Context, x: number, y: number, size: number, color: string) {
  const gradient = ctx.createRadialGradient(x, y, 0, x, y, size);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, color.slice(0, 7) + '00');
  ctx.fillStyle = gradient;
  ctx.fillRect(x - size, y - size, size * 2, size * 2);
}

function star(ctx: Context, x: number, y: number, r: number, color: string) {
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r * 1.5);
  ctx.quadraticCurveTo(x, y, x + r, y);
  ctx.quadraticCurveTo(x, y, x, y + r * 1.5);
  ctx.quadraticCurveTo(x, y, x - r, y);
  ctx.quadraticCurveTo(x, y, x, y - r * 1.5);
  ctx.fill();
}

function letter(ctx: Context, size: number, message: string) {
  ctx.save();
  ctx.scale(size / 480, size / 480);
  ctx.strokeStyle = '#c99767';
  ctx.lineWidth = 1;
  ctx.setLineDash([5, 4]);
  ctx.strokeRect(-226, -142, 452, 284);
  ctx.fillStyle = '#aa6939';
  ctx.font = 'bold 16px "Noto Sans TC", sans-serif';
  ctx.fillText('給正在努力的你', -201, -98);
  star(ctx, 190, -106, 14, '#e7ab5c');
  star(ctx, 172, -92, 6, '#e7ab5c');
  ctx.font = '600 ' + (message.length > 64 ? 21 : message.length > 34 ? 24 : 28) + 'px "Noto Sans TC", sans-serif';
  ctx.fillStyle = '#313660';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const lines = [''];
  for (const char of message.replace(/\s+/g, ' ')) {
    if (ctx.measureText(lines[lines.length - 1] + char).width > 409) lines.push('');
    lines[lines.length - 1] += char;
  }
  lines.forEach((line, i) => ctx.fillText(line, 0, 16 + (i - (lines.length - 1) / 2) * 35));
  ctx.restore();
}

// Fold two corner flaps around their diagonals, then bend the keel and both wings.
// Coordinates are in paper lengths. The camera banks as the plane turns.
function paper(ctx: Context, size: number, t: number, roll: number, message: string) {
  const corners = ease((t - .38) / .33);
  const crease = ease((t - .63) / .32);
  const bank = crease * (.8 + roll);
  const fin = .14;
  const half = .325;
  const project = (x: number, y: number, z: number): Point => [
    size * (x + .48 * y * Math.sin(bank)),
    size * (y * Math.cos(bank) - z * Math.sin(bank)),
  ];
  const nose = project(.5, 0, 0);
  const tail = project(-.5, 0, -fin * Math.sin(crease * Math.PI / 2));

  const face = (points: Point[], first: string, second: string) => {
    const paint = ctx.createLinearGradient(-size * .45, -size * .2, size * .25, size * .15);
    paint.addColorStop(0, first);
    paint.addColorStop(1, second);
    ctx.fillStyle = paint;
    ctx.beginPath();
    points.forEach(([x, y]) => ctx.lineTo(x, y));
    ctx.closePath();
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,248,211,' + (.85 * crease) + ')';
    ctx.lineWidth = Math.max(.45, size * .003);
    ctx.stroke();
  };

  ctx.save();
  ctx.lineJoin = 'round';
  glow(ctx, 0, 0, size * .74, '#ffb26345');
  ctx.shadowColor = '#ff964a';
  ctx.shadowBlur = Math.min(24, size * .06) * crease;
  if (corners === 0) {
    const edge = size * half;
    const sheet = ctx.createLinearGradient(-size / 2, -edge, size / 2, edge);
    sheet.addColorStop(0, '#fffdf4');
    sheet.addColorStop(1, '#ffedda');
    ctx.fillStyle = sheet;
    ctx.fillRect(-size / 2, -edge, size, edge * 2);
    letter(ctx, size, message);
    ctx.restore();
    return;
  }
  for (const side of [-1, 1]) {
    const y = side * half;
    const root = side * fin * Math.cos(crease * 1.48);
    const hinge = project(-.5, root, 0);
    const wing = project(-.5 - .06 * crease, root + side * (half - fin + .08 * crease), .08 * crease);
    if (corners < 1) {
      const fold = clamp(corners * 2);
      const u = (1 - Math.cos(fold * Math.PI)) / 2;
      const tip = project(.5 - u * half, y * (1 - u), Math.sin(fold * Math.PI) * half);
      const bend = .675 * y * (1 - Math.cos(clamp(corners * 2 - 1) * Math.PI)) / (1 + y * y);
      const corner = project(.5 - half - bend * y, y - bend, 0);
      face([nose, wing, corner], '#fff7e3', '#ffefdb');
      if (fold < 1) face([nose, corner, tip], '#fff8e8', u > .5 ? '#f7c590' : '#ffefdb');
    }
    face([nose, hinge, tail], crease > .1 ? '#8c5aa0' : '#fff7e3', crease > .1 ? '#ffb483' : '#ffefdb');
    face([nose, hinge, wing], crease > .1 ? (side < 0 ? '#fff5ce' : '#ffcbc5') : '#fff7e3', crease > .1 ? '#fff9de' : '#ffefdb');
  }
  if (t < .48) {
    ctx.shadowBlur = 0;
    ctx.globalAlpha *= 1 - ease((t - .32) / .16);
    letter(ctx, size, message);
  }
  ctx.restore();
}

// A continuous cubic flight path, expressed relative to the viewport.
const path: Point[][] = [
  [[.5, .43], [.29, .61], [.78, .55], [.79, .32]],
  [[.79, .32], [.8, .09], [.19, .12], [.23, .4]],
  [[.23, .4], [.25, .54], [.46, .44], [.5, .245]],
];
function flight(t: number, w: number, h: number): Point {
  const f = clamp(t) * path.length;
  const i = Math.min(path.length - 1, Math.floor(f));
  const u = f - i, v = 1 - u;
  const [a, b, c, d] = path[i];
  const cubic = (k: number) => a[k] * v ** 3 + 3 * b[k] * v * v * u + 3 * c[k] * v * u * u + d[k] * u ** 3;
  return [w * cubic(0), h * cubic(1)];
}

function trail(ctx: Context, t: number, w: number, h: number) {
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.lineCap = 'round';
  for (let line = -1; line <= 1; line++) {
    for (let i = 1; i <= 64; i++) {
      const time = t - i * .005;
      if (time <= 0 || time >= 1) continue;
      const [x, y] = flight(time, w, h);
      const [nextX, nextY] = flight(time + .005, w, h);
      const shift = (n: number) => line * Math.sin(n * 24) * Math.sin(i * .054) * 16;
      ctx.globalAlpha = (1 - i / 65) * (line ? .66 : .92);
      ctx.strokeStyle = line ? '#ffa960' : '#ffe5ae';
      ctx.lineWidth = line ? .85 : 2.5;
      ctx.beginPath();
      ctx.moveTo(x, y + shift(time));
      ctx.lineTo(nextX, nextY + shift(time + .005));
      ctx.stroke();
      if (line === 0 && i % 3 === 1) glow(ctx, x, y, 24, '#ff83356e');
      const seed = Math.floor(time * 215) + line * 73;
      const offset = Math.sin(seed * 77) * i * .68;
      star(ctx, x + offset, y + Math.cos(seed * 8) * i, i % 7 ? 2 : 6, line ? '#ffba80' : '#fff6c3');
    }
  }
  ctx.restore();
}

// Reuse a soft point of light for all the sparks of each color.
function makeSpark(color: string) {
  const sprite = document.createElement('canvas');
  sprite.width = sprite.height = 48;
  const ctx = sprite.getContext('2d')!;
  const g = ctx.createRadialGradient(24, 24, 0, 24, 24, 24);
  g.addColorStop(0, '#fffbee');
  g.addColorStop(.09, color);
  g.addColorStop(.25, color + '99');
  g.addColorStop(.5, color + '33');
  g.addColorStop(1, color + '00');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 48, 48);
  return sprite;
}

// A spiral of tiny points gathers around the letter and unwinds on launch.
function orbit(ctx: Context, sprite: HTMLCanvasElement, size: number, t: number, progress: number) {
  const light = ease((t - .16) / .5) * (1 - ease(progress / .22));
  if (!light) return;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  ctx.rotate(-.27);
  const radius = size * (.73 - .18 * ease(t) + progress * 2);
  for (let i = 0; i < 160; i++) {
    const angle = i * 2.4 + t * 2.8, offset = Math.sin(i * 485) * .12;
    const x = Math.cos(angle) * radius * (1 + offset);
    const y = Math.sin(angle) * radius * (.61 + offset);
    const intensity = (.5 + .5 * Math.cos(i * 2.4 - t * 3)) ** 2;
    const width = i % 9 ? 8 : 30;
    ctx.globalAlpha = light * (.18 + intensity * .8);
    ctx.drawImage(sprite, x - width / 2, y - width / 2, width, width);
    if (!(i % 9)) star(ctx, x, y, 5 + intensity * 5, '#fff7ce');
  }
  ctx.restore();
}

// Evaluate the same flight at a series of earlier times to leave sparkling
// trails. Impulse, air resistance and gravity are independent of frame rate.
function fireworks(ctx: Context, age: number, x: number, y: number, size: number,
  sprite: HTMLCanvasElement, heart = false) {
  if (age < 0 || age > 2.7) return;
  const count = heart ? 220 : 118;
  ctx.save();
  ctx.globalCompositeOperation = 'lighter';
  const flash = Math.exp(-age * 6);
  ctx.globalAlpha = flash * .64 + .32 * clamp(1.7 - age);
  ctx.drawImage(sprite, x - size * 2.5, y - size * 2.5, size * 5, size * 5);
  ctx.globalAlpha = flash;
  star(ctx, x, y, size * .6, '#fff5ce');
  ctx.drawImage(sprite, x - size * 1.7, y - 10, size * 3.4, 20);

  for (let i = 0; i < count; i++) {
    const a = i / count * tau;
    const jitter = Math.sin(i * 241);
    const r = size * (heart ? 1 + .026 * jitter : .27 + .95 * Math.abs(jitter));
    const dx = r * (heart ? Math.sin(a) ** 3 : Math.sin(a));
    const dy = r * (heart ? -(13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a) + 2) / 16 : Math.cos(a));
    const twinkle = .67 + .33 * Math.sin(i * 18 + age * 20);
    const fade = clamp(1.6 - age * (.62 + (i % 7) * .046));
    if (fade === 0) continue;
    const brightness = fade * (age < .5 ? 1 : twinkle);
    const speed = heart ? 4.5 : 2.4 + .52 * jitter;
    const gravity = size * (heart ? .035 : .17 + jitter * .05);
    const diameter = Math.min(size * .16, 24) * (.8 + .3 * jitter);
    const px = x + dx * (1 - Math.exp(-speed * age));
    const py = y + dy * (1 - Math.exp(-speed * age)) + gravity * age * age;
    ctx.globalAlpha = brightness;
    ctx.drawImage(sprite, px - diameter / 2, py - diameter / 2, diameter, diameter);
    if (i % 9 === 0) star(ctx, px, py, 2 + twinkle * 5, '#fff7cd');

    // Residual embers separate as the trails drift down.
    const steps = heart ? 8 : 16;
    for (let j = 1; j <= steps; j++) {
      const fraction = j / steps;
      const dt = fraction * (.36 + .18 * jitter);
      if (age < dt) break;
      const s = age - dt;
      const travel = 1 - Math.exp(-speed * s);
      const drift = fraction * Math.min(age, 1) * size * .13;
      const tx = x + dx * travel + Math.sin(i * j) * drift;
      const ty = y + dy * travel + gravity * s * s + Math.cos(i + j * 45) * drift;
      const width = diameter * (.48 - .29 * fraction);
      ctx.globalAlpha = brightness * (1 - fraction) * .69;
      ctx.drawImage(sprite, tx - width / 2, ty - width / 2, width, width);
    }
  }
  ctx.restore();
}

export function WishFlight({ message, flying }: { message: string; flying: boolean }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  const launch = useRef<number | null>(null);
  useEffect(() => { if (flying) launch.current = performance.now(); }, [flying]);

  useEffect(() => {
    const element = canvas.current!;
    const ctx = element.getContext('2d');
    if (!ctx) return;
    let width = 0, height = 0, frame = 0;
    const resize = () => {
      const ratio = Math.min(window.devicePixelRatio, 2);
      width = element.clientWidth;
      height = element.clientHeight;
      element.width = Math.round(width * ratio);
      element.height = Math.round(height * ratio);
      ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    };
    resize();
    window.addEventListener('resize', resize);
    const [gold, pink, blue, violet] = ['#ffad48', '#ff5991', '#56a5ff', '#c07bff'].map(makeSpark);
    const start = performance.now();
    const render = (now: number) => {
      const t = (now - start) / foldDuration;
      const progress = launch.current === null ? 0 : Math.max(0, (now - launch.current) / burstTime);
      const age = (progress - 1) * burstTime / 1000;
      const size = Math.min(width * .78, height * .87, 465);
      ctx.clearRect(0, 0, width, height);
      for (let i = 0; i < 105; i++) {
        const x = ((i * 137.51 + t * 2.4) % 100) * width / 100;
        const y = ((i * 9.83 + 100 - t * 8.1) % 100) * height / 100;
        const light = .52 + .48 * Math.sin(t * 6 + i);
        ctx.globalAlpha = light;
        star(ctx, x, y, i % 7 ? 1.4 : 4.5, i % 2 ? '#ffdc95' : '#dce6ff');
      }
      ctx.globalAlpha = 1;
      if (progress > 0 && progress < 1.33) trail(ctx, progress, width, height);
      if (progress < 1) {
        const [x, y] = flight(progress, width, height);
        const [nx, ny] = flight(progress + .004, width, height);
        const heading = Math.atan2(ny - y, nx - x);
        const tilt = -.38 * ease((t - .6) / .35);
        ctx.save();
        ctx.translate(x, y + (1 - ease(t * 5)) * 45);
        orbit(ctx, gold, size, t, progress);
        ctx.rotate(tilt + (heading - tilt) * ease((progress - .055) / .105));
        ctx.globalAlpha = ease(t * 6);
        const scale = (1 - .33 * ease((t - .66) / .34)) * (1 - .68 * ease(progress * 2) - .3 * ease((progress - .8) / .2));
        paper(ctx, size * scale, t, .36 * Math.sin(progress * 13), message);
        ctx.restore();
      }
      if (age >= 0) {
        const radius = Math.min(width * .265, height * .19);
        const portrait = width < height;
        const side = portrait ? radius * .55 : radius;
        fireworks(ctx, age, width * .5, height * .245, radius, gold, true);
        fireworks(ctx, age - .28, width * (portrait ? .12 : .19), height * .34, side, pink);
        fireworks(ctx, age - .51, width * (portrait ? .88 : .82), height * (portrait ? .33 : .25), side * 1.1, blue);
        fireworks(ctx, age - 1.18, width * .22, height * .13, side * .68, gold);
        fireworks(ctx, age - 1.45, width * .73, height * (portrait ? .12 : .38), side * .76, violet);
        fireworks(ctx, age - 2, width * .13, height * .41, side * .5, blue);
        fireworks(ctx, age - 2.16, width * .88, height * .18, side * .6, gold);
      }
      frame = requestAnimationFrame(render);
    };
    frame = requestAnimationFrame(render);
    return () => {
      cancelAnimationFrame(frame);
      window.removeEventListener('resize', resize);
    };
  }, [message]);
  return <canvas ref={canvas} aria-hidden="true" />;
}
