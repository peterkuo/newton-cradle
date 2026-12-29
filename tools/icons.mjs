// Procedural Newton's Cradle studio icon generator (180, 192, 512 PNG, zero external deps).
import { deflateSync, crc32 } from 'node:zlib';
import { mkdirSync, writeFileSync } from 'node:fs';

function u32(n) {
  const b = Buffer.alloc(4);
  b.writeUInt32BE(n >>> 0);
  return b;
}

function chunk(type, data) {
  const input = Buffer.concat([Buffer.from(type), data]);
  return Buffer.concat([u32(data.length), input, u32(crc32(input))]);
}

const clamp01 = v => (v < 0 ? 0 : v > 1 ? 1 : v);
const smoothstep = (e0, e1, x) => {
  const t = clamp01((x - e0) / (e1 - e0));
  return t * t * (3 - 2 * t);
};
const mix = (a, b, t) => a + (b - a) * t;

function segDist(px, py, ax, ay, bx, by) {
  const vx = bx - ax, vy = by - ay;
  const wx = px - ax, wy = py - ay;
  const len2 = vx * vx + vy * vy || 1e-9;
  const t = clamp01((wx * vx + wy * vy) / len2);
  return Math.hypot(px - (ax + t * vx), py - (ay + t * vy));
}

function roundBoxDist(px, py, cx, cy, hx, hy, r) {
  const dx = Math.abs(px - cx) - hx + r;
  const dy = Math.abs(py - cy) - hy + r;
  return Math.hypot(Math.max(dx, 0), Math.max(dy, 0)) + Math.min(Math.max(dx, dy), 0) - r;
}

function renderPixel(u, v) {
  // Warm studio stone background with soft radial lighting
  const rg = Math.hypot(u - 0.5, (v - 0.42) * 0.95);
  let r = mix(225, 178, clamp01(rg * 1.18));
  let g = mix(219, 172, clamp01(rg * 1.18));
  let b = mix(210, 163, clamp01(rg * 1.18));

  const railY = 0.22;
  const baseY = 0.80;
  const R = 0.068;
  const L = 0.40;
  const anchors = [-0.24, -0.10, 0.04, 0.18].map(x => 0.52 + x);
  const angles = [-0.52, 0.0, 0.0, 0.0];
  const balls = anchors.map((ax, i) => ({
    ax,
    x: ax + Math.sin(angles[i]) * L,
    y: railY + Math.cos(angles[i]) * L
  }));

  // Soft shadow on walnut base / backdrop
  const baseShadow = smoothstep(0.06, -0.02, roundBoxDist(u, v, 0.50, baseY + 0.025, 0.36, 0.048, 0.024));
  r = mix(r, r * 0.72, baseShadow * 0.45);
  g = mix(g, g * 0.71, baseShadow * 0.45);
  b = mix(b, b * 0.70, baseShadow * 0.45);

  // Chrome arch frame (top rail + left/right posts)
  const postL = segDist(u, v, 0.19, railY + 0.02, 0.19, baseY - 0.03);
  const postR = segDist(u, v, 0.83, railY + 0.02, 0.83, baseY - 0.03);
  const topBar = segDist(u, v, 0.19, railY, 0.83, railY);
  const frameD = Math.min(postL, postR, topBar);
  const frameA = smoothstep(0.015, 0.008, frameD);
  if (frameA > 0) {
    const sheen = 0.5 + 0.5 * Math.cos((v - railY) * 28.0);
    const fr = mix(110, 238, sheen);
    const fg = mix(114, 240, sheen);
    const fb = mix(118, 244, sheen);
    r = mix(r, fr, frameA);
    g = mix(g, fg, frameA);
    b = mix(b, fb, frameA);
  }

  // Taut suspension wires
  for (const ball of balls) {
    const wd = segDist(u, v, ball.ax, railY + 0.01, ball.x, ball.y - R * 0.85);
    const wa = smoothstep(0.007, 0.002, wd);
    if (wa > 0) {
      r = mix(r, 86, wa * 0.82);
      g = mix(g, 89, wa * 0.82);
      b = mix(b, 93, wa * 0.82);
    }
  }

  // Walnut plinth base
  const bd = roundBoxDist(u, v, 0.51, baseY, 0.35, 0.044, 0.02);
  const ba = smoothstep(0.006, -0.003, bd);
  if (ba > 0) {
    const grain = 0.5 + 0.5 * Math.sin(u * 46 + Math.sin(v * 90) * 1.4);
    const topBevel = smoothstep(baseY - 0.025, baseY - 0.044, v);
    const wr = mix(64, 92, grain * 0.55) + topBevel * 34;
    const wg = mix(42, 60, grain * 0.55) + topBevel * 26;
    const wb = mix(29, 41, grain * 0.55) + topBevel * 18;
    r = mix(r, wr, ba);
    g = mix(g, wg, ba);
    b = mix(b, wb, ba);
  }

  // Mirror chrome steel spheres
  for (let i = 0; i < balls.length; i++) {
    const ball = balls[i];
    const dx = (u - ball.x) / R;
    const dy = (v - ball.y) / R;
    const d2 = dx * dx + dy * dy;
    const sa = smoothstep(1.03, 0.94, Math.sqrt(d2));
    if (sa > 0) {
      const nz = Math.sqrt(Math.max(0, 1 - Math.min(1, d2)));
      // Studio reflection bands + softbox highlight + walnut bottom bounce
      const rx = dx * nz * 1.5;
      const ry = dy;
      let env = ry < -0.15 ? mix(185, 248, smoothstep(-0.15, -0.75, ry)) : mix(52, 135, smoothstep(0.05, -0.18, ry));
      if (ry > 0.25) env = mix(env, 92, smoothstep(0.25, 0.85, ry));
      // Softbox specular
      const spec = Math.pow(Math.max(0, -dx * 0.36 - dy * 0.58 + nz * 0.73), 18);
      // Neighbor dark reflection accent
      let neighbor = 0;
      if (i > 0 && dx < -0.25) neighbor += smoothstep(-0.25, -0.78, dx) * 0.42;
      if (i < balls.length - 1 && dx > 0.25) neighbor += smoothstep(0.25, 0.78, dx) * 0.42;
      const fres = Math.pow(1 - nz, 3) * 55;
      const sr = clamp01((env * (1 - neighbor) + spec * 135 + fres) / 255) * 255;
      const sg = clamp01((env * (1 - neighbor) * 1.005 + spec * 133 + fres) / 255) * 255;
      const sb = clamp01((env * (1 - neighbor) * 1.02 + spec * 128 + fres * 1.04) / 255) * 255;
      r = mix(r, sr, sa);
      g = mix(g, sg, sa);
      b = mix(b, sb, sa);
    }
  }

  return [Math.round(clamp01(r / 255) * 255), Math.round(clamp01(g / 255) * 255), Math.round(clamp01(b / 255) * 255)];
}

mkdirSync('icons', { recursive: true });
for (const n of [180, 192, 512]) {
  const data = Buffer.alloc((n * 3 + 1) * n);
  for (let y = 0; y < n; y++) {
    const rowOff = y * (n * 3 + 1);
    data[rowOff] = 0;
    const v = (y + 0.5) / n;
    for (let x = 0; x < n; x++) {
      const u = (x + 0.5) / n;
      const [r, g, b] = renderPixel(u, v);
      const off = rowOff + 1 + x * 3;
      data[off] = r;
      data[off + 1] = g;
      data[off + 2] = b;
    }
  }
  const png = Buffer.concat([
    Buffer.from('89504e470d0a1a0a', 'hex'),
    chunk('IHDR', Buffer.concat([u32(n), u32(n), Buffer.from([8, 2, 0, 0, 0])])),
    chunk('IDAT', deflateSync(data)),
    chunk('IEND', Buffer.alloc(0))
  ]);
  writeFileSync('icons/app-' + n + '.png', png);
}
