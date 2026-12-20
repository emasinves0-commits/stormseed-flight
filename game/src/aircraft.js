// The Cirrus M-4 in chase view, Marta's red Kestrel-2 where she really is,
// and the lit cockpit you fly from when you press C.
import { clamp } from './config.js';

// A high-wing seeding plane seen from behind-above: cream fuselage, teal
// cheatline, silver-iodide racks under both wings, spray boom on the tail.
export function drawPlane(ctx, w, h, s, opts = {}) {
  const cx = w / 2, cy = h * 0.68;
  const scale = (opts.scale || 1) * Math.min(w, h) / 1080;
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(-s.roll * 0.55);
  ctx.scale(scale, scale);
  const pitchSquash = 1 - Math.abs(s.pitch) * 0.5;
  ctx.scale(1, pitchSquash);

  // Propeller disc, blurred by throttle.
  ctx.fillStyle = `rgba(30,34,40,${0.1 + s.throttle * 0.16})`;
  ctx.beginPath(); ctx.ellipse(0, -118, 86, 13, 0, 0, Math.PI * 2); ctx.fill();
  ctx.strokeStyle = 'rgba(30,34,40,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath(); ctx.ellipse(0, -118, 86, 13, 0, 0, Math.PI * 2); ctx.stroke();

  // Wings with flare racks: nine tubes, empties shown hollow.
  for (const side of [-1, 1]) {
    const grad = ctx.createLinearGradient(0, -46, side * 300, 6);
    grad.addColorStop(0, '#f2ead6');
    grad.addColorStop(1, '#d8c9a4');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(side * 26, -52);
    ctx.lineTo(side * 302, -26);
    ctx.lineTo(side * 302, 2);
    ctx.lineTo(side * 30, 16);
    ctx.closePath(); ctx.fill();
    ctx.fillStyle = '#1f6f6b';
    ctx.fillRect(side > 0 ? 258 : -302, -28, 44, 30); // teal wingtips
    // Flare tubes under the wing.
    for (let i = 0; i < 5; i++) {
      const idx = side < 0 ? i : i + 5;
      if (idx > 8) break;
      const tx = side * (86 + i * 42);
      const loaded = idx < s.charges;
      ctx.fillStyle = loaded ? '#e8a33d' : 'rgba(70,70,70,0.55)';
      ctx.beginPath(); ctx.ellipse(tx, 22, 11, 6, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = 'rgba(40,40,40,0.6)'; ctx.lineWidth = 1.4; ctx.stroke();
    }
    // Wing struts.
    ctx.strokeStyle = 'rgba(90,80,60,0.85)'; ctx.lineWidth = 4;
    ctx.beginPath(); ctx.moveTo(side * 30, 34); ctx.lineTo(side * 150, -14); ctx.stroke();
  }

  // Fuselage tapering to the tail, canopy glass catching the dusk.
  const body = ctx.createLinearGradient(-34, 0, 34, 0);
  body.addColorStop(0, '#d9cba8');
  body.addColorStop(0.5, '#f6efdc');
  body.addColorStop(1, '#c4b28c');
  ctx.fillStyle = body;
  ctx.beginPath();
  ctx.moveTo(0, -128);
  ctx.bezierCurveTo(34, -96, 36, -30, 24, 52);
  ctx.bezierCurveTo(16, 104, 8, 138, 0, 146);
  ctx.bezierCurveTo(-8, 138, -16, 104, -24, 52);
  ctx.bezierCurveTo(-36, -30, -34, -96, 0, -128);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1f6f6b';
  ctx.fillRect(-25, 30, 50, 9); // cheatline
  const glass = ctx.createLinearGradient(0, -84, 0, -18);
  glass.addColorStop(0, '#bfe0ea');
  glass.addColorStop(1, '#3d6d86');
  ctx.fillStyle = glass;
  ctx.beginPath(); ctx.ellipse(0, -52, 21, 34, 0, 0, Math.PI * 2); ctx.fill();
  ctx.fillStyle = 'rgba(255,255,255,0.55)';
  ctx.beginPath(); ctx.ellipse(-7, -66, 6, 15, -0.4, 0, Math.PI * 2); ctx.fill();

  // Tail feathers and the seeding boom.
  ctx.fillStyle = '#e6d9b8';
  ctx.beginPath();
  ctx.moveTo(-96, 128); ctx.lineTo(96, 128); ctx.lineTo(78, 148); ctx.lineTo(-78, 148);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#1f6f6b';
  ctx.beginPath();
  ctx.moveTo(0, 96); ctx.lineTo(10, 150); ctx.lineTo(-10, 150);
  ctx.closePath(); ctx.fill();
  ctx.strokeStyle = 'rgba(60,60,60,0.8)'; ctx.lineWidth = 3;
  ctx.beginPath(); ctx.moveTo(-70, 158); ctx.lineTo(70, 158); ctx.stroke();
  for (let i = -3; i <= 3; i++) {
    ctx.fillStyle = '#888';
    ctx.fillRect(i * 20 - 2, 158, 4, 9);
  }
  // Gear legs when down.
  if (s.gear) {
    ctx.strokeStyle = '#4a4234'; ctx.lineWidth = 6;
    for (const side of [-1, 1]) {
      ctx.beginPath(); ctx.moveTo(side * 22, 44); ctx.lineTo(side * 52, 96); ctx.stroke();
      ctx.fillStyle = '#26262a';
      ctx.beginPath(); ctx.ellipse(side * 54, 104, 13, 17, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = '#c9c2b2';
      ctx.beginPath(); ctx.arc(side * 54, 104, 5, 0, Math.PI * 2); ctx.fill();
    }
  }
  // Rain sheen / hail dents: hull damage you can see.
  if (s.hull < 70) {
    ctx.fillStyle = 'rgba(90,90,96,0.5)';
    for (let i = 0; i < (70 - s.hull) / 6; i++) {
      ctx.beginPath();
      ctx.arc(Math.sin(i * 37.7) * 180, -20 + (i % 5) * 22, 4 + (i % 3) * 2, 0, Math.PI * 2);
      ctx.fill();
    }
  }
  ctx.restore();
}

// Marta Vane's Kestrel-2, drawn where she actually is in the valley.
export function drawRival(ctx, project, s) {
  const m = s.marta;
  const p = project(m.x, m.z, m.alt);
  if (!p || p.depth > 7000) return;
  const sc = clamp(p.scale * 15, 0.14, 1.0);
  ctx.save();
  ctx.translate(p.x, p.y);
  ctx.scale(sc, sc);
  ctx.fillStyle = '#b03a30';
  ctx.beginPath();
  ctx.moveTo(0, -34); ctx.lineTo(7, 26); ctx.lineTo(-7, 26);
  ctx.closePath(); ctx.fill();
  ctx.fillStyle = '#8e2c24';
  ctx.fillRect(-62, -6, 124, 11);
  ctx.fillRect(-24, 24, 48, 7);
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath(); ctx.ellipse(0, -12, 5, 10, 0, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
  if (p.depth < 4200) {
    ctx.font = '600 11px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const label = `MARTA VANE · ${Math.round(m.progress * 100)}% to her cloud`;
    const tw = ctx.measureText(label).width;
    ctx.fillStyle = 'rgba(40,10,8,0.66)';
    ctx.fillRect(p.x - tw / 2 - 6, p.y - 34 * sc - 22, tw + 12, 17);
    ctx.fillStyle = '#ffb9a8';
    ctx.fillText(label, p.x, p.y - 34 * sc - 10);
  }
}

// Cockpit: glareshield, six lit gauges, the ring reticle. Instruments are
// live values, not decoration.
export function drawCockpit(ctx, w, h, s, gauges) {
  const baseY = h * 0.8;
  const panel = ctx.createLinearGradient(0, baseY, 0, h);
  panel.addColorStop(0, '#2c2f33');
  panel.addColorStop(1, '#17191c');
  ctx.fillStyle = panel;
  ctx.beginPath();
  ctx.moveTo(0, h);
  ctx.lineTo(0, baseY + 30);
  ctx.quadraticCurveTo(w / 2, baseY - 46, w, baseY + 30);
  ctx.lineTo(w, h);
  ctx.closePath(); ctx.fill();
  // Windscreen pillars.
  ctx.fillStyle = '#22252a';
  ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(w * 0.09, 0); ctx.lineTo(w * 0.2, baseY + 20); ctx.lineTo(0, baseY + 40); ctx.closePath(); ctx.fill();
  ctx.beginPath(); ctx.moveTo(w, 0); ctx.lineTo(w * 0.91, 0); ctx.lineTo(w * 0.8, baseY + 20); ctx.lineTo(w, baseY + 40); ctx.closePath(); ctx.fill();
  // Nose and prop arc.
  ctx.fillStyle = '#e9dfc4';
  ctx.beginPath(); ctx.ellipse(w / 2, baseY + 6, w * 0.07, 26, 0, Math.PI, Math.PI * 2); ctx.fill();
  ctx.fillStyle = `rgba(30,34,40,${0.08 + s.throttle * 0.14})`;
  ctx.beginPath(); ctx.ellipse(w / 2, baseY - 8, w * 0.16, 30, 0, 0, Math.PI * 2); ctx.fill();

  const r = Math.min(w, h) * 0.044;
  const gy = baseY + (h - baseY) * 0.44;
  gauges.forEach((g, i) => {
    const gx = w * (0.17 + i * 0.105);
    ctx.fillStyle = '#101216';
    ctx.beginPath(); ctx.arc(gx, gy, r, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = g.warn ? '#e04a3a' : '#c9b98a';
    ctx.lineWidth = 2.4; ctx.stroke();
    for (let t = 0; t <= 10; t++) {
      const a = Math.PI * 0.75 + t / 10 * Math.PI * 1.5;
      ctx.strokeStyle = 'rgba(240,230,205,0.8)'; ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(gx + Math.cos(a) * r * 0.8, gy + Math.sin(a) * r * 0.8);
      ctx.lineTo(gx + Math.cos(a) * r * 0.94, gy + Math.sin(a) * r * 0.94);
      ctx.stroke();
    }
    const frac = clamp((g.value - g.min) / (g.max - g.min), 0, 1);
    const a = Math.PI * 0.75 + frac * Math.PI * 1.5;
    ctx.strokeStyle = g.warn ? '#ff6a55' : '#ffd97a'; ctx.lineWidth = 3;
    ctx.beginPath(); ctx.moveTo(gx, gy);
    ctx.lineTo(gx + Math.cos(a) * r * 0.78, gy + Math.sin(a) * r * 0.78); ctx.stroke();
    ctx.fillStyle = '#f0e6cd';
    ctx.font = `700 ${Math.max(10, r * 0.42)}px system-ui, sans-serif`;
    ctx.textAlign = 'center';
    ctx.fillText(g.text, gx, gy + r * 0.52);
    ctx.font = `600 ${Math.max(8, r * 0.3)}px system-ui, sans-serif`;
    ctx.fillStyle = '#b8ab8a';
    ctx.fillText(g.label, gx, gy + r * 1.32);
  });
  // Flare rack indicator lamps.
  for (let i = 0; i < 9; i++) {
    const lx = w * 0.795 + (i % 3) * 22, ly = gy - 26 + Math.floor(i / 3) * 22;
    ctx.fillStyle = i < s.charges ? '#ffb84d' : '#3a3d42';
    ctx.beginPath(); ctx.arc(lx, ly, 7, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#c9b98a'; ctx.lineWidth = 1.2; ctx.stroke();
  }
  ctx.fillStyle = '#b8ab8a';
  ctx.font = '600 10px system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('FLARES', w * 0.795 + 22, gy + 44);
}
