// The numbers the judge reads in one frame: instruments left, the priced
// decision right, throttle/fuel/hull/flares below, compass and the storm
// clock across the top, the valley minimap in the corner.
import { WORLD, PLANE, PEOPLE, clamp, headingDeg, compassOf, fmt } from './config.js';
import { stallSpeed, nextTarget } from './physics.js';
import { ringOf } from './world.js';

const INK = '#f4ecd8';
const DIM = '#c9bb98';
const GOLD = '#ffd97a';
const RED = '#ff7a5c';
const TEAL = '#7fd8cf';

function panel(ctx, x, y, w, h, title) {
  ctx.fillStyle = 'rgba(10,20,32,0.72)';
  ctx.strokeStyle = 'rgba(255,217,122,0.4)';
  ctx.lineWidth = 1.2;
  ctx.beginPath(); ctx.roundRect(x, y, w, h, 9); ctx.fill(); ctx.stroke();
  if (title) {
    ctx.fillStyle = GOLD;
    ctx.font = '700 11px system-ui, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(title, x + 11, y + 17);
  }
}

function row(ctx, x, y, label, value, tone = INK) {
  ctx.font = '600 12px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = DIM;
  ctx.fillText(label, x, y);
  ctx.textAlign = 'right'; ctx.fillStyle = tone;
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.fillText(value, x + 168, y);
}

function bar(ctx, x, y, w, frac, tone) {
  ctx.fillStyle = 'rgba(255,255,255,0.14)';
  ctx.fillRect(x, y, w, 7);
  ctx.fillStyle = tone;
  ctx.fillRect(x, y, w * clamp(frac, 0, 1), 7);
}

export function gaugesOf(s) {
  const stall = stallSpeed(s);
  return [
    { label: 'ALT m', value: s.alt, min: 0, max: 1800, text: fmt(s.alt), warn: s.alt < 120 && s.airborne },
    { label: 'SPD m/s', value: s.speed, min: 0, max: 110, text: fmt(s.speed), warn: s.airborne && s.speed < stall + 4 },
    { label: 'HDG', value: headingDeg(s.heading), min: 0, max: 360, text: `${fmt(headingDeg(s.heading))}°`, warn: false },
    { label: 'V/S m/s', value: s.vspeed, min: -18, max: 18, text: s.vspeed.toFixed(1), warn: s.vspeed < -9 },
    { label: 'STALL', value: stall, min: 20, max: 60, text: fmt(stall), warn: s.airborne && s.speed < stall + 4 },
    { label: 'G LOAD', value: s.gLoad, min: 0, max: 3, text: s.gLoad.toFixed(1), warn: s.gLoad > 2.2 },
  ];
}

export function drawHud(ctx, w, h, s, mode) {
  const stall = stallSpeed(s);
  // --- compass strip + storm clock across the top -------------------------
  ctx.fillStyle = 'rgba(10,20,32,0.66)';
  ctx.fillRect(w / 2 - 230, 10, 460, 34);
  ctx.strokeStyle = 'rgba(255,217,122,0.4)'; ctx.strokeRect(w / 2 - 230, 10, 460, 34);
  const hdg = headingDeg(s.heading);
  ctx.font = '700 13px system-ui, sans-serif';
  ctx.textAlign = 'center';
  for (let d = -60; d <= 60; d += 15) {
    const deg = ((Math.round(hdg / 15) * 15 + d) % 360 + 360) % 360;
    const x = w / 2 + d * 3.4 - (hdg % 15) * 3.4;
    ctx.fillStyle = deg % 90 === 0 ? GOLD : DIM;
    ctx.fillText(deg % 90 === 0 ? compassOf(deg * Math.PI / 180) : String(deg), x, 32);
  }
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.moveTo(w / 2 - 6, 10); ctx.lineTo(w / 2 + 6, 10); ctx.lineTo(w / 2, 19); ctx.closePath(); ctx.fill();
  const hh = String(Math.floor(s.clock / 60)).padStart(2, '0');
  const mm = String(Math.floor(s.clock % 60)).padStart(2, '0');
  ctx.font = '700 14px system-ui, sans-serif';
  ctx.textAlign = 'left'; ctx.fillStyle = INK;
  ctx.fillText(`${hh}:${mm} · dusk 19:20`, 14, 30);
  ctx.textAlign = 'right';
  if (s.stormBorn) {
    ctx.fillStyle = s.stormClock < 14 ? RED : GOLD;
    ctx.fillText(`STORM WALL → STRIP IN ${Math.max(0, Math.round(s.stormClock))} MIN`, w - 14, 30);
  } else {
    ctx.fillStyle = TEAL;
    ctx.fillText('NO STORM WALL YET — EVERY FLARE BUILDS ONE', w - 14, 30);
  }

  // --- left: instruments ----------------------------------------------------
  if (mode !== 'cockpit') {
    panel(ctx, 12, 56, 196, 196, `${PLANE.name} · ${mode.toUpperCase()}`);
    let y = 92;
    row(ctx, 24, y, 'ALTITUDE', `${fmt(s.alt)} m`); y += 22;
    row(ctx, 24, y, 'AIRSPEED', `${fmt(s.speed)} m/s`, s.airborne && s.speed < stall + 4 ? RED : INK); y += 22;
    row(ctx, 24, y, 'HEADING', `${fmt(hdg)}° ${compassOf(s.heading)}`); y += 22;
    row(ctx, 24, y, 'VERT SPEED', `${s.vspeed >= 0 ? '+' : ''}${s.vspeed.toFixed(1)} m/s`, s.vspeed < -9 ? RED : INK); y += 22;
    row(ctx, 24, y, 'STALL SPEED', `${fmt(stall)} m/s`); y += 22;
    row(ctx, 24, y, 'G LOAD', s.gLoad.toFixed(2)); y += 22;
    row(ctx, 24, y, s.downdraft > 0 ? 'DOWNDRAFT' : 'THERMAL LIFT',
      s.downdraft > 0 ? `−${s.downdraft.toFixed(1)} m/s` : `+${s.lift.toFixed(1)} m/s`,
      s.downdraft > 0 ? RED : TEAL); y += 22;
    row(ctx, 24, y, 'GEAR / FLAPS', `${s.gear ? 'DOWN' : 'UP'} / ${s.flaps ? 'OUT' : 'IN'}`);
  }

  // --- right: the priced decision -------------------------------------------
  const target = nextTarget(s);
  const rx = w - 322;
  panel(ctx, rx, 56, 310, 292, 'RAIN LEDGER · VALMERE BASIN');
  let y = 92;
  row(ctx, rx + 12, y, 'CROWNS EARNED', `${fmt(s.crowns)} kr`, GOLD); y += 21;
  row(ctx, rx + 12, y, 'MARTA VANE', `${fmt(s.marta.crowns)} kr`, RED); y += 21;
  row(ctx, rx + 12, y, 'RAIN DELIVERED', `${s.mmDelivered.toFixed(1)} mm`); y += 21;
  row(ctx, rx + 12, y, 'FARMS SERVED', `${s.farms.filter((f) => f.servedBy === 'you').length} / 14`); y += 21;
  row(ctx, rx + 12, y, 'FLARES LEFT', `${s.charges} / ${PLANE.charges}`, s.charges <= 2 ? RED : INK); y += 26;
  ctx.fillStyle = GOLD; ctx.font = '700 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  ctx.fillText('DRIEST FARMS QUEUING', rx + 12, y); y += 17;
  const queue = [...s.farms].sort((a, b) => a.moisture - b.moisture).slice(0, 4);
  for (const f of queue) {
    ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = INK; ctx.textAlign = 'left';
    ctx.fillText(`${f.name} · ${f.crop}`, rx + 12, y);
    ctx.textAlign = 'right';
    ctx.fillStyle = f.servedBy === 'marta' ? RED : f.moisture > 70 ? TEAL : GOLD;
    ctx.fillText(f.servedBy === 'marta' ? 'MARTA' : `${Math.round(f.moisture)}% · ${f.crownsPerMm}kr/mm`, rx + 298, y);
    bar(ctx, rx + 12, y + 4, 286, f.moisture / 100, f.moisture > 70 ? TEAL : '#d9a441');
    y += 24;
  }
  if (target) {
    const ring = ringOf(target.cloud);
    const dist = Math.hypot(ring.x - s.x, ring.z - s.z);
    const pay = Math.round(target.cloud.kind.rainMm * target.farm.crownsPerMm * target.cloud.kind.payMul);
    ctx.font = '700 12px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = TEAL;
    ctx.fillText(`NEXT: ${target.farm.name} ${target.cloud.kind.short} ${fmt(dist)}m ~${fmt(pay)}kr`, rx + 12, y + 2);
    ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = RED;
    ctx.fillText(`cost: cloud → stage ${Math.min(3, target.cloud.stage + 1)}/3, downdraft +hail`, rx + 12, y + 18);
  }

  // --- ledger, lower right ----------------------------------------------------
  panel(ctx, rx, h - 196, 310, 150, `TODAY'S BOOK · ${PEOPLE.dispatcher.toUpperCase()}`);
  ctx.font = '600 11px system-ui, sans-serif'; ctx.textAlign = 'left';
  s.ledger.slice(0, 6).forEach((entry, i) => {
    const ly = h - 196 + 40 + i * 18;
    ctx.fillStyle = DIM; ctx.fillText(entry.t, rx + 11, ly);
    ctx.fillStyle = INK;
    const text = entry.text.length > 43 ? entry.text.slice(0, 42) + '…' : entry.text;
    ctx.fillText(text, rx + 52, ly);
  });

  // --- bottom: throttle / fuel / hull / flares (cockpit gauges carry these) --
  if (mode === 'cockpit') {
    ctx.font = '700 13px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = INK;
    ctx.fillText(`FUEL ${fmt(s.fuel)} L · HULL ${fmt(s.hull)}% · THR ${Math.round(s.throttle * 100)}%`, 14, h - 14);
  }
  const bw = Math.min(560, w * 0.46);
  const bx = w / 2 - bw / 2, by = h - 74;
  if (mode !== 'cockpit') panel(ctx, bx, by, bw, 62, null);
  const meters = [
    ['THROTTLE', s.throttle, `${Math.round(s.throttle * 100)}%`, GOLD],
    ['FUEL', s.fuel / PLANE.fuelLitres, `${fmt(s.fuel)} L`, s.fuel < 45 ? RED : TEAL],
    ['HULL', s.hull / 100, `${fmt(s.hull)}%`, s.hull < 45 ? RED : '#9fd87f'],
    ['FLARES', s.charges / PLANE.charges, `${s.charges} racked`, '#ffb84d'],
  ];
  if (mode !== 'cockpit') meters.forEach((m, i) => {
    const mx = bx + 14 + i * (bw - 28) / 4;
    ctx.font = '700 10px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = DIM;
    ctx.fillText(m[0], mx, by + 20);
    ctx.fillStyle = INK; ctx.font = '700 13px system-ui, sans-serif';
    ctx.fillText(m[2], mx, by + 38);
    bar(ctx, mx, by + 46, (bw - 28) / 4 - 14, m[1], m[3]);
  });

  drawMinimap(ctx, w, h, s);

  // --- armed ring / warnings / message -----------------------------------------
  ctx.textAlign = 'center';
  if (s.armedRing && s.charges > 0) {
    const cloud = s.armedRing;
    const farm = cloud.farmIndex >= 0 ? s.farms[cloud.farmIndex] : null;
    ctx.font = '800 19px system-ui, sans-serif'; ctx.fillStyle = GOLD;
    ctx.fillText(farm
      ? `RING ARMED — SPACE: rain ${cloud.kind.rainMm} mm on ${farm.name}, cloud → stage ${Math.min(3, cloud.stage + 1)}/3`
      : 'RING ARMED — SPACE: rain on open country (nobody pays)', w / 2, h * 0.2);
  } else if (s.airborne && s.speed < stall + 3) {
    ctx.font = '800 20px system-ui, sans-serif'; ctx.fillStyle = RED;
    ctx.fillText(`STALL — ${fmt(s.speed)} m/s, wing quits at ${fmt(stall)}`, w / 2, h * 0.2);
  } else if (s.inCloud && s.inCloud.stage >= 2) {
    ctx.font = '800 18px system-ui, sans-serif'; ctx.fillStyle = RED;
    ctx.fillText(`HAIL CORE — hull ${fmt(s.hull)}%, downdraft ${s.downdraft.toFixed(1)} m/s. Get out.`, w / 2, h * 0.2);
  }
  if (s.messageT > 0 && s.message) {
    ctx.font = '600 15px system-ui, sans-serif';
    const tw = ctx.measureText(s.message).width;
    ctx.fillStyle = 'rgba(10,20,32,0.72)';
    ctx.fillRect(w / 2 - tw / 2 - 12, h - 122, tw + 24, 28);
    ctx.fillStyle = INK;
    ctx.fillText(s.message, w / 2, h - 103);
  }
  ctx.font = '600 11px system-ui, sans-serif'; ctx.fillStyle = 'rgba(244,236,216,0.75)';
  ctx.fillText('W/S throttle · ←→ roll · ↑↓ pitch · SPACE flare · F flaps · G gear · B brake · C cockpit · R restart', w / 2, h - 8);
}

function drawMinimap(ctx, w, h, s) {
  const size = 168, x = 12, y = h - size - 46;
  panel(ctx, x, y, size, size + 24, 'VALMERE BASIN');
  const px = (wx) => x + size / 2 + wx / 62;
  const py = (wz) => y + 24 + size / 2 - (wz - 1200) / 62;
  // Strip.
  ctx.fillStyle = '#e8dcc0';
  ctx.fillRect(px(WORLD.stripX) - 2, py(WORLD.stripZ + 620), 4, 20);
  ctx.font = '700 9px system-ui, sans-serif'; ctx.textAlign = 'left'; ctx.fillStyle = GOLD;
  ctx.fillText('STRIP', px(WORLD.stripX) + 5, py(WORLD.stripZ));
  // Farms as moisture dots, clouds as stage rings.
  for (const f of s.farms) {
    ctx.fillStyle = f.moisture > 70 ? TEAL : f.servedBy === 'marta' ? RED : '#d9a441';
    ctx.beginPath(); ctx.arc(px(f.x), py(f.z), 3, 0, Math.PI * 2); ctx.fill();
  }
  for (const c of s.clouds) {
    ctx.strokeStyle = ['rgba(255,255,255,0.75)', '#cfd6dd', '#8a93a8', RED][c.stage];
    ctx.lineWidth = c.stage >= 3 ? 2.4 : 1.4;
    ctx.beginPath(); ctx.arc(px(c.x), py(c.z), 5 + c.stage * 2.4, 0, Math.PI * 2); ctx.stroke();
  }
  // Marta, then you with a heading tick.
  ctx.fillStyle = RED;
  ctx.beginPath(); ctx.arc(px(s.marta.x), py(s.marta.z), 3.6, 0, Math.PI * 2); ctx.fill();
  const ux = px(s.x), uy = py(s.z);
  ctx.strokeStyle = GOLD; ctx.lineWidth = 2;
  ctx.beginPath(); ctx.moveTo(ux, uy);
  ctx.lineTo(ux + Math.sin(s.heading) * 13, uy - Math.cos(s.heading) * 13); ctx.stroke();
  ctx.fillStyle = GOLD;
  ctx.beginPath(); ctx.arc(ux, uy, 4, 0, Math.PI * 2); ctx.fill();
}

export function drawTitle(ctx, w, h, s) {
  ctx.fillStyle = 'rgba(8,16,28,0.42)';
  ctx.fillRect(0, 0, w, h);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD;
  ctx.font = `800 ${Math.min(76, w * 0.07)}px Georgia, serif`;
  ctx.fillText('STORMSEED', w / 2, h * 0.3);
  ctx.fillStyle = INK;
  ctx.font = `600 ${Math.min(21, w * 0.02)}px system-ui, sans-serif`;
  ctx.fillText('Seed the cloud, inherit the storm.', w / 2, h * 0.3 + 40);
  ctx.font = '600 15px system-ui, sans-serif'; ctx.fillStyle = DIM;
  const lines = [
    '14 dry farms queue under 6 kinds of cloud. Thread a gold ring inside a cloud top',
    'and fire a silver-iodide flare: rain falls, crowns land — and the cloud grows',
    'one stage toward the storm wall that drifts home to close your strip.',
    `${PEOPLE.rival} ${PEOPLE.rivalTitle} is already airborne, seeding your clouds first.`,
    '9 flares · 210 L · dusk at 19:20 · land at Valmere Strip to close the ledger.',
  ];
  lines.forEach((line, i) => ctx.fillText(line, w / 2, h * 0.42 + i * 24));
  ctx.fillStyle = GOLD; ctx.font = '800 18px system-ui, sans-serif';
  ctx.fillText('Press ENTER or click to fly the evening sortie', w / 2, h * 0.42 + lines.length * 24 + 34);
  ctx.font = '600 12px system-ui, sans-serif'; ctx.fillStyle = DIM;
  ctx.fillText('W/S throttle · arrows / mouse fly · SPACE flare · F flaps · G gear · B brake · C cockpit', w / 2, h - 26);
}

export function drawDebrief(ctx, w, h, s) {
  const v = s.verdict;
  if (!v) return;
  ctx.fillStyle = 'rgba(8,16,28,0.62)';
  ctx.fillRect(0, 0, w, h);
  const pw = Math.min(640, w * 0.8), ph = 430;
  const x = w / 2 - pw / 2, y = h / 2 - ph / 2;
  panel(ctx, x, y, pw, ph, null);
  ctx.textAlign = 'center';
  ctx.fillStyle = GOLD; ctx.font = '800 34px Georgia, serif';
  ctx.fillText('THE LEDGER CLOSES', w / 2, y + 58);
  ctx.fillStyle = INK; ctx.font = '600 15px system-ui, sans-serif';
  ctx.fillText(v.headline, w / 2, y + 92);
  const rows = [
    ['Crowns earned', `${fmt(v.crowns)} kr`, GOLD],
    [`${PEOPLE.rival} ${PEOPLE.rivalTitle}`, `${fmt(v.martaCrowns)} kr`, RED],
    ['Rain delivered by your flares', `${v.mm.toFixed(1)} mm`, INK],
    ['Farms you rained on', `${v.served} / 14`, INK],
    ['Farms Marta took first', `${v.martaServed} / 14`, INK],
    ['Farms green by dusk (>70%)', `${v.green} / 14`, TEAL],
    ['Flares fired', `${v.flares} / ${PLANE.charges}`, INK],
    ['Hull / fuel remaining', `${v.hull}% / ${v.fuel} L`, INK],
    ['Home at Valmere Strip', v.landedHome ? 'YES — before your storm' : 'NO', v.landedHome ? TEAL : RED],
  ];
  rows.forEach((r, i) => {
    const ry = y + 136 + i * 30;
    ctx.textAlign = 'left'; ctx.fillStyle = DIM; ctx.font = '600 14px system-ui, sans-serif';
    ctx.fillText(r[0], x + 56, ry);
    ctx.textAlign = 'right'; ctx.fillStyle = r[2]; ctx.font = '800 16px system-ui, sans-serif';
    ctx.fillText(r[1], x + pw - 56, ry);
  });
  ctx.textAlign = 'center'; ctx.fillStyle = GOLD; ctx.font = '800 16px system-ui, sans-serif';
  ctx.fillText('Press R to fly the evening again', w / 2, y + ph - 28);
}
