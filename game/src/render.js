// Chase-view renderer: perspective-projected basin, patchwork farms, the
// strip, seeding rings inside cloud tops, rain shafts and the storm wall —
// drawn far to near so the valley occludes honestly.
import { WORLD, clamp } from './config.js';
import { terrainHeight, terrainColour, farmsteads, scatterTrees, ringOf } from './world.js';

const STEADS = farmsteads();
const TREES = scatterTrees();

export function makeCamera(s, mode) {
  const back = mode === 'cockpit' ? 0 : 36;
  const up = mode === 'cockpit' ? 2.4 : 11;
  return {
    x: s.x - Math.sin(s.heading) * back,
    z: s.z - Math.cos(s.heading) * back,
    alt: s.alt + up,
    heading: s.heading,
    pitch: s.pitch * 0.55 - 0.06,
    roll: s.roll * 0.3,
  };
}

export function projector(cam, w, h) {
  const f = h * 1.15;
  const cosH = Math.cos(cam.heading), sinH = Math.sin(cam.heading);
  return function project(x, z, alt) {
    const dx = x - cam.x, dz = z - cam.z;
    const rx = dx * cosH - dz * sinH;
    const rz = dx * sinH + dz * cosH;
    if (rz < 7) return null;
    const dy = alt - cam.alt;
    let sx = w / 2 + (rx / rz) * f;
    let sy = h * 0.52 - (dy / rz) * f + Math.tan(cam.pitch) * f;
    const cx = sx - w / 2, cy = sy - h * 0.52;
    const cr = Math.cos(cam.roll), sr = Math.sin(cam.roll);
    sx = w / 2 + cx * cr - cy * sr;
    sy = h * 0.52 + cx * sr + cy * cr;
    return { x: sx, y: sy, depth: rz, scale: f / rz };
  };
}

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16);
  const r = clamp(((n >> 16) & 255) * k, 0, 255);
  const g = clamp(((n >> 8) & 255) * k, 0, 255);
  const b = clamp((n & 255) * k, 0, 255);
  return `rgb(${r | 0},${g | 0},${b | 0})`;
}

export function drawSky(ctx, w, h, cam, s) {
  const horizon = h * 0.52 + Math.tan(cam.pitch) * h * 1.15;
  const dusk = clamp((s.clock - 17 * 60) / 150, 0, 1);
  const sky = ctx.createLinearGradient(0, 0, 0, Math.max(horizon, 1));
  sky.addColorStop(0, dusk > 0.6 ? '#2b3a5e' : '#2e5d8f');
  sky.addColorStop(0.55, dusk > 0.6 ? '#7a6a8a' : '#6f9ec4');
  sky.addColorStop(0.85, '#d9b98a');
  sky.addColorStop(1, '#e8c491');
  ctx.fillStyle = sky;
  ctx.fillRect(0, 0, w, Math.max(horizon + 2, 1));
  const haze = ctx.createLinearGradient(0, Math.max(horizon, 0), 0, h);
  haze.addColorStop(0, '#c9b083');
  haze.addColorStop(1, '#8a7a52');
  ctx.fillStyle = haze;
  ctx.fillRect(0, Math.max(horizon, 0), w, h);
  // Low sun in the west, the light the whole valley is judged by.
  const sunX = w * 0.16 - Math.sin(cam.heading + Math.PI / 2) * w * 0.25;
  const sunY = horizon - h * (0.3 - dusk * 0.16);
  const halo = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.42);
  halo.addColorStop(0, 'rgba(255,214,150,0.95)');
  halo.addColorStop(0.25, 'rgba(255,190,120,0.45)');
  halo.addColorStop(1, 'rgba(255,190,120,0)');
  ctx.fillStyle = halo;
  ctx.fillRect(0, 0, w, Math.max(horizon, 1));
  ctx.fillStyle = '#ffe3ae';
  ctx.beginPath(); ctx.arc(sunX, sunY, h * 0.032, 0, Math.PI * 2); ctx.fill();
  // Rim hills silhouette, two ridges deep.
  for (const [amp, tone, phase] of [[0.16, 'rgba(90,96,110,0.55)', 0], [0.1, 'rgba(70,78,88,0.75)', 2.1]]) {
    ctx.fillStyle = tone;
    ctx.beginPath();
    ctx.moveTo(0, horizon);
    for (let x = 0; x <= w; x += 24) {
      const t = x / w + cam.heading * 0.85 + phase;
      const y = horizon - h * amp * (0.45 + 0.55 * Math.abs(Math.sin(t * 4.7) * Math.cos(t * 2.1)));
      ctx.lineTo(x, y);
    }
    ctx.lineTo(w, horizon);
    ctx.closePath(); ctx.fill();
  }
  return horizon;
}

export function drawTerrain(ctx, w, h, cam, project, s) {
  const step = 190, range = 24;
  const cx = Math.round(cam.x / step), cz = Math.round(cam.z / step);
  const cells = [];
  for (let iz = -4; iz < range; iz++) {
    for (let ix = -range; ix < range; ix++) {
      const gx = (cx + ix) * step, gz = (cz + iz) * step;
      const corners = [
        { x: gx, z: gz }, { x: gx + step, z: gz },
        { x: gx + step, z: gz + step }, { x: gx, z: gz + step },
      ].map((c) => ({ ...c, alt: terrainHeight(c.x, c.z) }));
      const pts = corners.map((c) => project(c.x, c.z, c.alt));
      if (pts.some((p) => !p)) continue;
      const depth = pts.reduce((sum, p) => sum + p.depth, 0) / 4;
      if (depth > 6800) continue;
      const midH = corners.reduce((sum, c) => sum + c.alt, 0) / 4;
      const slope = Math.max(...corners.map((c) => c.alt)) - Math.min(...corners.map((c) => c.alt));
      cells.push({ pts, depth, midH, slope, gx: gx + step / 2, gz: gz + step / 2 });
    }
  }
  cells.sort((a, b) => b.depth - a.depth);
  for (const cell of cells) {
    const fog = clamp(1 - cell.depth / 6400, 0.3, 1);
    const tone = terrainColour(cell.gx, cell.gz, cell.midH, s.farms);
    ctx.fillStyle = shade(tone, (0.98 + clamp(cell.slope / 260, 0, 0.4)) * fog + (1 - fog) * 0.45);
    ctx.beginPath();
    ctx.moveTo(cell.pts[0].x, cell.pts[0].y);
    for (let i = 1; i < 4; i++) ctx.lineTo(cell.pts[i].x, cell.pts[i].y);
    ctx.closePath(); ctx.fill();
  }
}

function drawBox(ctx, project, x, z, baseAlt, wdt, dep, hgt, rot, wall, roof) {
  const c = Math.cos(rot), sn = Math.sin(rot);
  const corner = (lx, lz, alt) => project(x + lx * c - lz * sn, z + lx * sn + lz * c, alt);
  const b = [corner(-wdt, -dep, baseAlt), corner(wdt, -dep, baseAlt), corner(wdt, dep, baseAlt), corner(-wdt, dep, baseAlt)];
  const t = [corner(-wdt, -dep, baseAlt + hgt), corner(wdt, -dep, baseAlt + hgt), corner(wdt, dep, baseAlt + hgt), corner(-wdt, dep, baseAlt + hgt)];
  if (b.some((p) => !p) || t.some((p) => !p)) return;
  const face = (pts, fill) => {
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fill();
  };
  face([b[1], b[2], t[2], t[1]], shade(wall, 0.78));
  face([b[2], b[3], t[3], t[2]], shade(wall, 0.62));
  face(t, roof);
}

export function drawStripAndFarms(ctx, project, s) {
  // Valmere Strip: pale gravel, threshold bars, windsock, fuel drums.
  const sx = WORLD.stripX, sz = WORLD.stripZ;
  const quad = (pts, fill) => {
    if (pts.some((p) => !p)) return;
    ctx.fillStyle = fill; ctx.beginPath();
    ctx.moveTo(pts[0].x, pts[0].y);
    for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
    ctx.closePath(); ctx.fill();
  };
  quad([project(sx - 46, sz - 620, 4), project(sx + 46, sz - 620, 4),
    project(sx + 46, sz + 620, 4), project(sx - 46, sz + 620, 4)], '#c9b489');
  for (let i = -5; i <= 5; i++) {
    quad([project(sx - 4, sz + i * 110, 5), project(sx + 4, sz + i * 110, 5),
      project(sx + 4, sz + i * 110 + 46, 5), project(sx - 4, sz + i * 110 + 46, 5)], '#f4ecd8');
  }
  const sock = project(sx + 90, sz - 300, 26);
  const sockBase = project(sx + 90, sz - 300, 4);
  if (sock && sockBase) {
    ctx.strokeStyle = '#e8e2d2'; ctx.lineWidth = Math.max(1, sock.scale * 2);
    ctx.beginPath(); ctx.moveTo(sockBase.x, sockBase.y); ctx.lineTo(sock.x, sock.y); ctx.stroke();
    ctx.fillStyle = '#e06a2c';
    ctx.beginPath();
    ctx.moveTo(sock.x, sock.y);
    ctx.lineTo(sock.x + sock.scale * 46, sock.y + sock.scale * 5);
    ctx.lineTo(sock.x, sock.y + sock.scale * 11);
    ctx.closePath(); ctx.fill();
  }
  for (const stead of STEADS) {
    const base = terrainHeight(stead.x, stead.z);
    const probe = project(stead.x, stead.z, base);
    if (!probe || probe.depth > 5600) continue;
    drawBox(ctx, project, stead.x, stead.z, base, 30, 20, 17, stead.rot, stead.barnTone, '#5e4a3a');
    drawBox(ctx, project, stead.x + 52, stead.z + 18, terrainHeight(stead.x + 52, stead.z + 18),
      9, 9, 42, 0, '#b9b2a2', '#8a8272'); // silo
  }
  for (const tree of TREES) {
    const p = project(tree.x, tree.z, tree.h + tree.size);
    const q = project(tree.x, tree.z, tree.h);
    if (!p || !q || p.depth > 4200) continue;
    ctx.strokeStyle = 'rgba(74,58,40,0.9)';
    ctx.lineWidth = Math.max(1, p.scale * 2.4);
    ctx.beginPath(); ctx.moveTo(q.x, q.y); ctx.lineTo(p.x, p.y); ctx.stroke();
    ctx.fillStyle = tree.tone > 0.5 ? 'rgba(86,110,58,0.92)' : 'rgba(70,96,52,0.92)';
    ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(1.4, p.scale * tree.size * 0.62), 0, Math.PI * 2); ctx.fill();
  }
}

// Clouds, their seeding rings, rain shafts and — once you have made one —
// the storm wall. Stage is colour: white, grey, bruised, black-green.
export function drawClouds(ctx, project, s) {
  const sorted = [...s.clouds].sort((a, b) =>
    Math.hypot(b.x - s.x, b.z - s.z) - Math.hypot(a.x - s.x, a.z - s.z));
  for (const cloud of sorted) {
    const centre = project(cloud.x, cloud.z, cloud.base + 120);
    if (!centre || centre.depth > 9000) continue;
    const stageTone = ['rgba(252,248,240,0.92)', 'rgba(226,226,228,0.94)',
      'rgba(148,152,168,0.95)', 'rgba(62,72,78,0.97)'][cloud.stage];
    const darkTone = ['rgba(214,206,192,0.9)', 'rgba(176,180,190,0.92)',
      'rgba(104,110,130,0.94)', 'rgba(38,48,52,0.97)'][cloud.stage];
    // Rain shaft first, so the cloud body caps it.
    if (cloud.rainLeft > 0.05) {
      const groundAlt = terrainHeight(cloud.x, cloud.z);
      const topL = project(cloud.x - cloud.radius * 0.55, cloud.z, cloud.base);
      const topR = project(cloud.x + cloud.radius * 0.55, cloud.z, cloud.base);
      const botL = project(cloud.x - cloud.radius * 0.72, cloud.z, groundAlt);
      const botR = project(cloud.x + cloud.radius * 0.72, cloud.z, groundAlt);
      if (topL && topR && botL && botR) {
        const grad = ctx.createLinearGradient(0, topL.y, 0, botL.y);
        grad.addColorStop(0, 'rgba(150,180,205,0.28)');
        grad.addColorStop(1, 'rgba(150,180,205,0.04)');
        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.moveTo(topL.x, topL.y); ctx.lineTo(topR.x, topR.y);
        ctx.lineTo(botR.x, botR.y); ctx.lineTo(botL.x, botL.y);
        ctx.closePath(); ctx.fill();
        ctx.strokeStyle = 'rgba(190,215,235,0.35)';
        ctx.lineWidth = 1;
        for (let i = 0; i < 14; i++) {
          const t = (i + ((s.time * 2 + cloud.seed) % 1)) / 14;
          const x1 = topL.x + (topR.x - topL.x) * t;
          const x2 = botL.x + (botR.x - botL.x) * t;
          ctx.beginPath(); ctx.moveTo(x1, topL.y); ctx.lineTo(x2, botL.y); ctx.stroke();
        }
      }
    }
    for (const puff of cloud.puffs) {
      const p = project(cloud.x + puff.dx * cloud.radius, cloud.z + puff.dz * cloud.radius,
        cloud.base + 110 + puff.dy + cloud.stage * 55);
      if (!p) continue;
      const r = Math.min(165, Math.max(3, p.scale * cloud.radius * puff.r * 0.58 * (1 + cloud.stage * 0.13)));
      const grad = ctx.createRadialGradient(p.x, p.y - r * 0.35, r * 0.15, p.x, p.y, r);
      grad.addColorStop(0, stageTone);
      grad.addColorStop(1, darkTone);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.ellipse(p.x, p.y, r * 1.35, r * 0.72, 0, 0, Math.PI * 2);
      ctx.fill();
    }
    // Lightning inside stage 3, brief and honest.
    if (cloud.stage >= 3 && Math.sin(s.time * 2.7 + cloud.seed * 9) > 0.965) {
      const a = project(cloud.x, cloud.z, cloud.base + 60);
      const b = project(cloud.x + 60, cloud.z, terrainHeight(cloud.x, cloud.z));
      if (a && b) {
        ctx.strokeStyle = 'rgba(255,244,190,0.95)';
        ctx.lineWidth = 2.4;
        ctx.beginPath();
        ctx.moveTo(a.x, a.y);
        ctx.lineTo((a.x + b.x) / 2 + 14, (a.y + b.y) / 2);
        ctx.lineTo((a.x + b.x) / 2 - 8, (a.y + b.y) * 0.72);
        ctx.lineTo(b.x, b.y);
        ctx.stroke();
      }
    }
    // The seeding ring, with its price tag floating beside it.
    const ring = ringOf(cloud);
    const rp = project(ring.x, ring.z, ring.alt);
    if (rp && rp.depth < 6200) {
      const armed = s.armedRing === cloud;
      ctx.strokeStyle = cloud.stage >= 3 ? '#e04a3a' : armed ? '#ffe27a' : '#f0b93e';
      ctx.lineWidth = armed ? 5 : 3.4;
      ctx.beginPath();
      ctx.ellipse(rp.x, rp.y, Math.max(4, rp.scale * ring.radius),
        Math.max(3, rp.scale * ring.radius * 0.42), 0, 0, Math.PI * 2);
      ctx.stroke();
      if (rp.depth < 3400) {
        const farm = cloud.farmIndex >= 0 ? s.farms[cloud.farmIndex] : null;
        const label = farm
          ? `${cloud.kind.short} · ${farm.name} ${Math.round(farm.moisture)}% · ${cloud.kind.rainMm}mm`
          : `${cloud.kind.short} · open country`;
        ctx.font = `600 ${Math.max(10, Math.min(15, rp.scale * 26))}px system-ui, sans-serif`;
        ctx.textAlign = 'center';
        const tw = ctx.measureText(label).width;
        ctx.fillStyle = 'rgba(12,22,34,0.66)';
        ctx.fillRect(rp.x - tw / 2 - 6, rp.y - rp.scale * ring.radius * 0.42 - 24, tw + 12, 19);
        ctx.fillStyle = '#ffe9b8';
        ctx.fillText(label, rp.x, rp.y - rp.scale * ring.radius * 0.42 - 10);
      }
    }
  }
}
