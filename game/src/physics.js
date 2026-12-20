// Flight model and the storm economy. Throttle, banked turns, stall, fuel,
// hull — and the one rule the valley runs on: rain is never free. Every flare
// walks its cloud up the storm ladder, and stage 3 drifts for home.
import { WORLD, PLANE, FARMS, STORM_STAGES, clamp } from './config.js';
import { terrainHeight, makeClouds, ringOf } from './world.js';

export function newSortie() {
  return {
    // Aircraft state. Heading 0 = north (+z), alt in metres, speed in m/s.
    x: WORLD.stripX, z: WORLD.stripZ - 500, alt: 14, heading: 0,
    speed: 0, pitch: 0, roll: 0, vspeed: 0, throttle: 0,
    gear: true, flaps: 0, brake: false, airborne: false, landed: false,
    fuel: PLANE.fuelLitres, hull: 100, charges: PLANE.charges,
    gLoad: 1, lift: 0, downdraft: 0, inCloud: null, armedRing: null,
    // The valley's books.
    farms: FARMS.map((f) => ({ ...f, rainedMm: 0, paid: 0, servedBy: null })),
    clouds: makeClouds(),
    crowns: 0, mmDelivered: 0, flaresFired: 0,
    ledger: [{ t: '17:40', text: 'Odile Brant: 14 farms dry, 9 flares racked. Marta Vane already airborne.' }],
    clock: 17 * 60 + 40, // minutes; dusk and the storm both arrive at 19:20
    stormClock: 100, // minutes until the wall reaches the strip, once born
    stormBorn: false,
    // Marta races you cloud to cloud; her progress bar is the honest clock.
    marta: { x: 1800, z: 400, alt: 980, heading: -0.6, target: 3, progress: 0.15, crowns: 0, seeded: 0 },
    message: 'Throttle up (W), rotate at 38 m/s, climb to the gold rings.',
    messageT: 8,
    over: false, verdict: null, time: 0,
  };
}

export const stallSpeed = (s) =>
  PLANE.stallBase + (PLANE.charges - s.charges) * 0.4 + (s.flaps ? -6 : 0)
  + (s.hull < 60 ? 3 : 0);

function log(s, text) {
  const hh = String(Math.floor(s.clock / 60)).padStart(2, '0');
  const mm = String(Math.floor(s.clock % 60)).padStart(2, '0');
  s.ledger.unshift({ t: `${hh}:${mm}`, text });
  s.ledger = s.ledger.slice(0, 7);
}

function say(s, text) { s.message = text; s.messageT = 6; }

// Fire a flare into the armed ring's cloud. This is the whole game in one
// function: rain falls, crowns land, and the cloud grows teeth.
export function fireFlare(s) {
  const cloud = s.armedRing;
  if (!cloud || s.charges <= 0 || s.over) return false;
  s.charges -= 1;
  s.flaresFired += 1;
  cloud.seededBy = 'you';
  cloud.stage = Math.min(3, cloud.stage + 1);
  cloud.rainLeft = cloud.kind.rainMm;
  cloud.growth = 0;
  const farm = cloud.farmIndex >= 0 ? s.farms[cloud.farmIndex] : null;
  if (cloud.stage >= 3 && !s.stormBorn) {
    s.stormBorn = true;
    log(s, `STORM WALL BORN over ${farm ? farm.name : 'open country'} — it drifts for Valmere Strip.`);
    say(s, 'Stage 3. That cloud is coming home with you. Land before it does.');
  } else if (farm) {
    log(s, `Flare into ${cloud.kind.short} over ${farm.name}: ${cloud.kind.rainMm} mm inbound, stage ${cloud.stage}/3.`);
    say(s, `Rain over ${farm.name}. The cloud is now stage ${cloud.stage} of 3.`);
  } else {
    log(s, `Flare into ${cloud.kind.short} over open country — nobody pays for this rain.`);
    say(s, 'Rain on empty fields. Odile pays only where a farm drinks.');
  }
  return true;
}

function martaStep(s, dt) {
  const m = s.marta;
  const cloud = s.clouds[m.target % s.clouds.length];
  if (!cloud || cloud.seededBy) { m.target += 1; m.progress = 0; return; }
  const dx = cloud.x - m.x, dz = cloud.z - m.z;
  const want = Math.atan2(dx, dz);
  let turn = want - m.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  m.heading += clamp(turn, -0.5 * dt, 0.5 * dt);
  m.x += Math.sin(m.heading) * 54 * dt;
  m.z += Math.cos(m.heading) * 54 * dt;
  m.alt += clamp((cloud.base + 130 - m.alt) * 0.4, -9, 9) * dt;
  m.progress = clamp(1 - Math.hypot(dx, dz) / 4200, 0, 1);
  if (Math.hypot(dx, dz) < 240 && Math.abs(m.alt - (cloud.base + 130)) < 90) {
    cloud.seededBy = 'marta';
    cloud.stage = Math.min(3, cloud.stage + 1);
    cloud.rainLeft = cloud.kind.rainMm;
    m.seeded += 1;
    const farm = cloud.farmIndex >= 0 ? s.farms[cloud.farmIndex] : null;
    if (farm) {
      const pay = Math.round(cloud.kind.rainMm * farm.crownsPerMm * cloud.kind.payMul);
      m.crowns += pay;
      farm.servedBy = 'marta';
      log(s, `Marta Vane seeded ${farm.name} first — ${pay} crowns of borrowed rain.`);
      say(s, `Marta took ${farm.name}. Her rain, her crowns, your storm.`);
    }
    if (cloud.stage >= 3 && !s.stormBorn) { s.stormBorn = true; log(s, 'Marta grew the storm wall. It still drifts for your strip.'); }
    m.target += 2;
    m.progress = 0;
  }
}

export function step(s, input, dt) {
  if (s.over) return;
  s.time += dt;
  s.clock += dt / 6; // one game minute per six real seconds
  if (s.messageT > 0) s.messageT -= dt;

  // --- controls -----------------------------------------------------------
  if (input.throttleUp) s.throttle = clamp(s.throttle + 0.55 * dt, 0, 1);
  if (input.throttleDown) s.throttle = clamp(s.throttle - 0.7 * dt, 0, 1);
  const rollTarget = (input.right ? 0.85 : 0) - (input.left ? 0.85 : 0) + (input.mouseRoll || 0);
  s.roll += (clamp(rollTarget, -1, 1) - s.roll) * Math.min(1, 3.2 * dt);
  const pitchTarget = (input.pitchUp ? 0.34 : 0) - (input.pitchDown ? 0.34 : 0) + (input.mousePitch || 0);
  s.pitch += (clamp(pitchTarget, -0.45, 0.45) - s.pitch) * Math.min(1, 2.6 * dt);

  // --- air ----------------------------------------------------------------
  const ground = terrainHeight(s.x, s.z);
  const agl = s.alt - ground;
  s.lift = 0; s.downdraft = 0; s.inCloud = null; s.armedRing = null;
  for (const cloud of s.clouds) {
    const d = Math.hypot(s.x - cloud.x, s.z - cloud.z);
    const stage = STORM_STAGES[cloud.stage];
    if (d < cloud.radius && s.alt > cloud.base - 260 && s.alt < cloud.base + 420) {
      s.inCloud = cloud;
      if (cloud.stage === 0) s.lift = Math.max(s.lift, cloud.kind.lift); // thermals under fair clouds
      s.downdraft = Math.max(s.downdraft, stage.downdraft);
      if (cloud.stage >= 2) { // hail and turbulence chew the airframe
        s.hull -= (cloud.kind.hail * 0.55 + stage.turbulence * 0.35) * dt;
        s.roll += Math.sin(s.time * 7.3 + cloud.seed) * 0.12 * dt * stage.turbulence;
      }
    }
    const ring = ringOf(cloud);
    if (Math.hypot(s.x - ring.x, s.z - ring.z) < ring.radius + 60
      && Math.abs(s.alt - ring.alt) < 85 && s.airborne) s.armedRing = cloud;
  }

  // --- flight -------------------------------------------------------------
  const thrust = s.throttle * 15.5;
  const drag = 0.0016 * s.speed * s.speed + (s.gear ? 0.9 : 0) + s.flaps * 1.1;
  const gravityAlong = -Math.sin(s.pitch) * 9.8 * (s.airborne ? 1 : 0);
  s.speed = clamp(s.speed + (thrust - drag + gravityAlong) * dt, 0, PLANE.maxSpeed + 30);
  if (!s.airborne) {
    s.speed = Math.max(0, s.speed - (s.brake ? 14 : 0) * dt);
    if (s.speed > 38 && s.pitch > 0.08) { s.airborne = true; say(s, 'Airborne. Gold rings sit inside the cloud tops — SPACE fires a flare.'); }
  }
  const stall = stallSpeed(s);
  const flying = s.airborne && s.speed > stall * 0.82;
  s.gLoad = 1 / Math.max(0.45, Math.cos(s.roll));
  if (s.airborne) {
    s.heading += Math.tan(s.roll) * 9.8 / Math.max(24, s.speed) * dt;
    const climb = Math.sin(s.pitch) * s.speed * (flying ? 1 : 0.25)
      + s.lift - s.downdraft - (s.speed < stall ? (stall - s.speed) * 0.55 : 0);
    s.vspeed += (climb - s.vspeed) * Math.min(1, 1.8 * dt);
    s.alt += s.vspeed * dt;
    s.alt = Math.min(s.alt, WORLD.ceiling);
  } else {
    s.vspeed = 0;
    s.alt = ground + 3;
  }
  s.x += Math.sin(s.heading) * s.speed * dt;
  s.z += Math.cos(s.heading) * s.speed * dt;
  const basinD = Math.hypot(s.x, s.z - 1200);
  if (basinD > WORLD.basinRadius + 900) { // the rim hills turn you back with a warning, not a wall
    s.heading += 0.35 * dt;
    if (s.messageT <= 0) say(s, 'The rim hills. The valley, the farms and the money are behind you.');
  }

  // Fuel burn is priced against throttle: racing Marta is thirsty work.
  if (s.throttle > 0.02) s.fuel = Math.max(0, s.fuel - (2.2 + s.throttle * 13) * dt / 6);
  if (s.fuel <= 0) { s.throttle = 0; if (s.messageT <= 0) say(s, 'Tanks dry. Glide for the strip — altitude is all you have left.'); }

  // --- clouds, rain, storm --------------------------------------------------
  for (const cloud of s.clouds) {
    cloud.x += 3.2 * dt; // sea breeze
    const stage = STORM_STAGES[cloud.stage];
    if (cloud.stage >= 3) { // the wall comes home
      const dx = WORLD.stripX - cloud.x, dz = WORLD.stripZ - cloud.z;
      const d = Math.max(1, Math.hypot(dx, dz));
      cloud.x += dx / d * stage.driftHome * dt;
      cloud.z += dz / d * stage.driftHome * dt;
    } else if (cloud.stage > 0) {
      cloud.growth += cloud.kind.growRate * dt / 95;
      if (cloud.growth >= 1) {
        cloud.growth = 0;
        cloud.stage = Math.min(3, cloud.stage + 1);
        if (cloud.stage >= 3 && !s.stormBorn) { s.stormBorn = true; log(s, 'A seeded cloud matured into the storm wall on its own.'); }
      }
    }
    if (cloud.rainLeft > 0) {
      const fall = Math.min(cloud.rainLeft, dt * 0.55);
      cloud.rainLeft -= fall;
      const farm = cloud.farmIndex >= 0 ? s.farms[cloud.farmIndex] : null;
      if (farm) {
        farm.moisture = clamp(farm.moisture + fall * 4.6, 0, 100);
        farm.rainedMm += fall;
        if (cloud.seededBy === 'you') {
          const pay = fall * farm.crownsPerMm * cloud.kind.payMul;
          farm.paid += pay; s.crowns += pay; s.mmDelivered += fall;
          farm.servedBy = 'you';
        }
      }
    }
  }
  if (s.stormBorn) {
    let nearest = Infinity;
    for (const c of s.clouds) if (c.stage >= 3) nearest = Math.min(nearest, Math.hypot(c.x - WORLD.stripX, c.z - WORLD.stripZ));
    s.stormClock = nearest / 13 / 6; // minutes of grace at drift speed
  }
  martaStep(s, dt);

  // --- ground truth ---------------------------------------------------------
  if (s.airborne && agl <= 3.2) {
    const onStrip = Math.abs(s.x - WORLD.stripX) < 90 && Math.abs(s.z - WORLD.stripZ) < 620;
    const gentle = s.vspeed > -6.5 && s.speed < 52;
    if (onStrip && gentle && s.gear) {
      s.airborne = false; s.landed = true;
      if (s.flaresFired > 0 || s.charges < PLANE.charges) finish(s, true);
      else say(s, 'Down safe. The farms are still dry — take off and seed something.');
    } else if (!gentle || !s.gear) {
      s.hull -= 46;
      s.airborne = false;
      log(s, onStrip ? 'Hard arrival on the strip. The Cirrus groans.' : 'Forced landing in a dry field.');
      say(s, 'That landing cost hull. Roll out, then decide: fly again or call it.');
      if (s.flaresFired > 0) finish(s, false);
    } else {
      s.airborne = false;
      say(s, 'Field landing. No crowns are paid for parking — take off again.');
    }
  }
  if (s.hull <= 0) { s.hull = 0; finish(s, false, 'The hail took the wings. The valley keeps the rain; you keep the walk home.'); }
  if (s.clock >= 19 * 60 + 20 && !s.over) finish(s, s.landed, 'Dusk. Odile closes the ledger by lantern light.');
}

function finish(s, landedHome, note) {
  if (s.over) return;
  s.over = true;
  const served = s.farms.filter((f) => f.servedBy === 'you').length;
  const martaServed = s.farms.filter((f) => f.servedBy === 'marta').length;
  const green = s.farms.filter((f) => f.moisture > 70).length;
  s.verdict = {
    landedHome, served, martaServed, green,
    crowns: Math.round(s.crowns), martaCrowns: Math.round(s.marta.crowns),
    mm: s.mmDelivered, flares: s.flaresFired, hull: Math.round(s.hull),
    fuel: Math.round(s.fuel),
    headline: note || (landedHome
      ? (s.crowns > s.marta.crowns ? 'You out-rained the Borrowed Rain — and beat your own storm home.'
        : 'Home safe, but Marta’s borrowed rain bought more of the valley.')
      : 'The storm you seeded collected its debt before the strip did.'),
  };
  log(s, `Ledger closed: ${s.verdict.crowns.toLocaleString('en-US')} crowns, ${served} farms rained on.`);
}

// The next farm worth your flare: driest, richest, not already Marta's.
export function nextTarget(s) {
  let best = null, bestScore = -1;
  for (const cloud of s.clouds) {
    if (cloud.farmIndex < 0 || cloud.seededBy === 'marta') continue;
    const farm = s.farms[cloud.farmIndex];
    const score = (100 - farm.moisture) * farm.crownsPerMm * cloud.kind.payMul
      / (1 + Math.hypot(cloud.x - s.x, cloud.z - s.z) / 2600);
    if (score > bestScore) { bestScore = score; best = { cloud, farm }; }
  }
  return best;
}
