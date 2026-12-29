// Deterministic Hertzian multi-sphere physics & state-machine invariant check (Silent-on-Pass).
import assert from 'node:assert/strict';

const BALL_COUNT = 5;
const R_BALL = 0.22;
const SPACING = 0.4432;
const Y_RAIL = 1.46;
const L_WIRE = 1.22;
const G_ACCEL = 78.0;
const K_HERTZ = 2200000.0;
const C_HERTZ = 20.0;
const AIR_DRAG_LIN = 0.022;
const AIR_DRAG_QUAD = 0.0045;

function createSim() {
  const anchorX = new Float64Array(BALL_COUNT);
  for (let i = 0; i < BALL_COUNT; i++) anchorX[i] = (i - 2) * SPACING;
  const theta = new Float64Array(BALL_COUNT);
  const omega = new Float64Array(BALL_COUNT);
  const alphaAcc = new Float64Array(BALL_COUNT);
  const locked = new Int32Array(BALL_COUNT).fill(-1);

  function computeAcc(out) {
    for (let i = 0; i < BALL_COUNT; i++) {
      if (locked[i] !== -1) { out[i] = 0; continue; }
      const w = omega[i];
      out[i] = -(G_ACCEL / L_WIRE) * Math.sin(theta[i]) - AIR_DRAG_LIN * w - AIR_DRAG_QUAD * w * Math.abs(w);
    }
    const diam = 2 * R_BALL;
    for (let i = 0; i < BALL_COUNT - 1; i++) {
      const s1 = Math.sin(theta[i]), c1 = Math.cos(theta[i]);
      const s2 = Math.sin(theta[i + 1]), c2 = Math.cos(theta[i + 1]);
      const dx = (anchorX[i + 1] + L_WIRE * s2) - (anchorX[i] + L_WIRE * s1);
      const dy = (Y_RAIL - L_WIRE * c2) - (Y_RAIL - L_WIRE * c1);
      const dist = Math.hypot(dx, dy);
      const delta = diam - dist;
      if (delta > 0 && dist > 1e-8) {
        assert.ok(delta < R_BALL * 0.45, `Excessive sphere penetration delta=${delta}`);
        const nx = dx / dist, ny = dy / dist;
        const rel = (L_WIRE * c1 * omega[i] - L_WIRE * c2 * omega[i + 1]) * nx +
          (L_WIRE * s1 * omega[i] - L_WIRE * s2 * omega[i + 1]) * ny;
        const sq = Math.sqrt(delta);
        const force = Math.max(0, K_HERTZ * delta * sq + C_HERTZ * sq * rel);
        if (locked[i] === -1) out[i] -= (force * (nx * c1 + ny * s1)) / L_WIRE;
        if (locked[i + 1] === -1) out[i + 1] += (force * (nx * c2 + ny * s2)) / L_WIRE;
      }
    }
  }

  function step(dt) {
    const substeps = Math.max(16, Math.ceil(dt / 0.00020));
    const h = dt / substeps;
    const halfH = 0.5 * h;
    const nextA = new Float64Array(BALL_COUNT);
    computeAcc(alphaAcc);
    for (let s = 0; s < substeps; s++) {
      for (let i = 0; i < BALL_COUNT; i++) {
        if (locked[i] === -1) theta[i] += omega[i] * h + alphaAcc[i] * (halfH * h);
      }
      computeAcc(nextA);
      for (let i = 0; i < BALL_COUNT; i++) {
        if (locked[i] === -1) {
          omega[i] += (alphaAcc[i] + nextA[i]) * halfH;
          alphaAcc[i] = nextA[i];
        }
      }
    }
    for (let i = 0; i < BALL_COUNT; i++) {
      assert.ok(Number.isFinite(theta[i]) && Number.isFinite(omega[i]), 'NaN/Infinity in state');
    }
  }

  function totalEnergy() {
    let e = 0;
    for (let i = 0; i < BALL_COUNT; i++) {
      const v = L_WIRE * omega[i];
      e += 0.5 * v * v + G_ACCEL * L_WIRE * (1 - Math.cos(theta[i]));
    }
    return e;
  }

  return { theta, omega, locked, step, totalEnergy };
}

// 1. Verify N-in -> N-out momentum transfer for N = 1, 2, 3, 4
for (const n of [1, 2, 3, 4]) {
  const sim = createSim();
  const dropAngle = -0.50;
  for (let i = 0; i < n; i++) sim.theta[i] = dropAngle;
  const e0 = sim.totalEnergy();

  // Advance quarter-period + transit (~0.39s) to reach peak excursion on the right
  let peakRight = new Float64Array(BALL_COUNT);
  for (let f = 0; f < 28; f++) {
    sim.step(1 / 60);
    for (let i = 0; i < BALL_COUNT; i++) {
      if (sim.theta[i] > peakRight[i]) peakRight[i] = sim.theta[i];
    }
  }
  const e1 = sim.totalEnergy();
  assert.ok(e1 <= e0 * 1.001, `Energy increased unexpectedly for N=${n}: ${e1} > ${e0}`);

  // Expect rightmost N spheres (indices 5-n .. 4) to swing out strongly (> 0.43 rad),
  // and remaining leftmost spheres (0 .. 4-n) to stay near rest (< 0.06 rad peak right swing)
  for (let i = BALL_COUNT - n; i < BALL_COUNT; i++) {
    assert.ok(peakRight[i] > 0.43, `N=${n}: expected sphere ${i} to fly out, got peak=${peakRight[i].toFixed(3)}`);
  }
  for (let i = 0; i < BALL_COUNT - n; i++) {
    assert.ok(peakRight[i] < 0.06, `N=${n}: expected sphere ${i} to stay put, got peak=${peakRight[i].toFixed(3)}`);
  }
}

// 2. Asymmetric dual-side drop: 1 left (-0.50) + 2 right (+0.50) -> 2 fly left, 1 flies right
{
  const sim = createSim();
  sim.theta[0] = -0.50;
  sim.theta[3] = 0.50;
  sim.theta[4] = 0.50;
  const e0 = sim.totalEnergy();
  let minLeft = new Float64Array(BALL_COUNT);
  let maxRight = new Float64Array(BALL_COUNT);
  for (let f = 0; f < 30; f++) {
    sim.step(1 / 60);
    if (f > 14) {
      for (let i = 0; i < BALL_COUNT; i++) {
        if (sim.theta[i] < minLeft[i]) minLeft[i] = sim.theta[i];
        if (sim.theta[i] > maxRight[i]) maxRight[i] = sim.theta[i];
      }
    }
  }
  assert.ok(sim.totalEnergy() <= e0 * 1.001, 'Dual collision energy conservation violated');
  assert.ok(minLeft[0] < -0.42 && minLeft[1] < -0.42, 'Expected 2 spheres to rebound left');
  assert.ok(maxRight[4] > 0.40 && maxRight[3] < 0.20, 'Expected 1 dominant sphere to rebound right');
}

// 3. Deterministic seeded fuzz + rapid mid-swing catch & release + background spike clamp
{
  let seed = 0x517cc1b7;
  const rand = () => {
    seed ^= seed << 13;
    seed ^= seed >>> 17;
    seed ^= seed << 5;
    return (seed >>> 0) / 4294967296;
  };
  const sim = createSim();
  for (let round = 0; round < 40; round++) {
    const sideLeft = rand() < 0.5;
    const count = 1 + Math.floor(rand() * 4);
    const ang = sideLeft ? -(0.12 + rand() * 0.42) : (0.12 + rand() * 0.42);
    if (sideLeft) {
      const bound = Math.min(ang, sim.theta[count]);
      for (let i = 0; i < count; i++) {
        sim.locked[i] = 1;
        sim.theta[i] = bound;
        sim.omega[i] = 0;
      }
    } else {
      const start = BALL_COUNT - count;
      const bound = Math.max(ang, sim.theta[start - 1]);
      for (let i = start; i < BALL_COUNT; i++) {
        sim.locked[i] = 1;
        sim.theta[i] = bound;
        sim.omega[i] = 0;
      }
    }
    sim.step(0.016);
    sim.locked.fill(-1);
    for (let k = 0; k < 15; k++) sim.step(0.016);
  }
  // Calm reset check
  sim.theta.fill(0);
  sim.omega.fill(0);
  sim.step(0.016);
  assert.equal(sim.totalEnergy(), 0);
}

console.log('PASS state-test newton-cradle: N=1..4 momentum transfer, asymmetric dual collision, 40-round catch/release fuzz');
