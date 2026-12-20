// The Valmere Basin: a patchwork valley floor ringed by dry hills, a river
// that has given up, and clouds that drift in from the sea-breeze side.
// Terrain is a deterministic heightfield so every screenshot is the same valley.
import { WORLD, FARMS, CLOUD_KINDS, clamp } from './config.js';

// Seeded pseudo-random so the valley, its trees and its clouds are identical
// on every load and in every screenshot.
export function rng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s * 1664525 + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

// Hills rise toward the basin rim; the floor stays farm-flat near the strip
// and the river line so landings and low passes read honestly.
export function terrainHeight(x, z) {
  const d = Math.hypot(x, z - 1200);
  const rim = clamp((d - 3400) / 2200, 0, 1);
  const hills = rim * rim * 620;
  const rolling = Math.sin(x * 0.00042 + 1.7) * Math.cos(z * 0.00036) * 46
    + Math.sin((x + z) * 0.00019) * 30;
  const riverCut = -Math.exp(-Math.pow((x - riverCentreX(z)) / 260, 2)) * 22;
  const stripFlat = clamp(Math.hypot(x - WORLD.stripX, z - WORLD.stripZ) / 900, 0, 1);
  return Math.max(2, (hills + rolling * (0.25 + rim) + riverCut) * (0.08 + 0.92 * stripFlat));
}

export function riverCentreX(z) {
  return Math.sin(z * 0.00055 + 0.6) * 850 - 200;
}

// Patchwork fields: colour is a hash of the field cell, greener where a farm
// has already drunk, straw-dry where it still waits.
const FIELD_TONES = ['#d3b96e', '#c8a95e', '#dec27c', '#bfa45f', '#d0b468', '#b39b58'];
export function terrainColour(x, z, h, farms) {
  if (h > 430) return '#7d7a6e'; // bare rock on the rim
  if (h > 260) return '#8a855f'; // dry scrub
  const cell = Math.floor(x / 420) * 73856093 ^ Math.floor(z / 420) * 19349663;
  let tone = FIELD_TONES[Math.abs(cell) % FIELD_TONES.length];
  for (const f of farms) {
    const d = Math.hypot(x - f.x, z - f.z);
    if (d < 620 && f.moisture > 55) tone = f.moisture > 80 ? '#5d8a44' : '#7d9a4c';
  }
  if (Math.abs(x - riverCentreX(z)) < 90) return '#6d8b8a'; // the thin river
  return tone;
}

// Farmsteads: a barn, a silo and a windmill per farm, placed once.
export function farmsteads() {
  const r = rng(20261220);
  return FARMS.map((f) => ({
    farm: f,
    x: f.x + (r() - 0.5) * 260,
    z: f.z + (r() - 0.5) * 260,
    rot: r() * Math.PI,
    barnTone: ['#9c4a38', '#8a5a3a', '#7d6a4a', '#93503c'][Math.floor(r() * 4)],
  }));
}

export function scatterTrees() {
  const r = rng(77123);
  const trees = [];
  for (let i = 0; i < 340; i++) {
    const x = (r() - 0.5) * 9800;
    const z = -3200 + r() * 9200;
    const h = terrainHeight(x, z);
    if (h < 14 || h > 520) continue;
    trees.push({ x, z, h, size: 14 + r() * 22, tone: r() });
  }
  return trees;
}

// Clouds are born over the dry farms (that is the cruelty of the job: the
// rain is always almost there) and drift slowly east on the sea breeze.
export function makeClouds() {
  const r = rng(4451);
  const clouds = [];
  FARMS.forEach((farm, i) => {
    const kind = CLOUD_KINDS[i % CLOUD_KINDS.length];
    clouds.push({
      id: i,
      kind,
      farmIndex: i,
      x: farm.x + (r() - 0.5) * 700,
      z: farm.z + (r() - 0.5) * 500,
      base: WORLD.cloudBase + r() * 180,
      radius: 330 + r() * 260,
      stage: 0,
      seededBy: null, // 'you' | 'marta'
      rainLeft: 0,
      growth: 0, // 0..1 toward the next stage
      puffs: Array.from({ length: 9 }, () => ({
        dx: (r() - 0.5) * 1.5, dz: (r() - 0.5) * 1.1,
        dy: (r() - 0.5) * 90, r: 0.34 + r() * 0.4,
      })),
      seed: r() * 100,
    });
  });
  // Two spare clouds over open country: rain with nobody to pay for it,
  // unless you are desperate for lift on the way home.
  for (let i = 0; i < 2; i++) {
    clouds.push({
      id: 14 + i, kind: CLOUD_KINDS[(i * 2 + 1) % CLOUD_KINDS.length], farmIndex: -1,
      x: -600 + i * 1600, z: 800 + i * 1500, base: WORLD.cloudBase + 120,
      radius: 420, stage: 0, seededBy: null, rainLeft: 0, growth: 0,
      puffs: Array.from({ length: 9 }, () => ({
        dx: (r() - 0.5) * 1.5, dz: (r() - 0.5) * 1.1, dy: (r() - 0.5) * 90, r: 0.34 + r() * 0.4,
      })),
      seed: r() * 100,
    });
  }
  return clouds;
}

// The seeding ring hangs inside the cloud top: thread it and the flare rack
// is armed. Gold while unseeded, white while raining, red in the storm wall.
export function ringOf(cloud) {
  return { x: cloud.x, z: cloud.z, alt: cloud.base + 130, radius: 95 };
}
