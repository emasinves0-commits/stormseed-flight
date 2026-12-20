// STORMSEED entry point: input, sound, the frame loop, and the deterministic
// screenshot scenes (?shot=cover|cockpit|storm|debrief) that play the real
// rules forward so every frame is a moment the game itself produced.
import { newSortie, step, fireFlare, nextTarget } from './physics.js';
import { makeCamera, projector, drawSky, drawTerrain, drawStripAndFarms, drawClouds } from './render.js';
import { drawPlane, drawRival, drawCockpit } from './aircraft.js';
import { drawHud, drawTitle, drawDebrief, gaugesOf } from './hud.js';
import { clamp } from './config.js';
import { ringOf } from './world.js';

const canvas = document.getElementById('game');
const ctx = canvas.getContext('2d');
const status = document.getElementById('status');
let W = 1280, H = 800;
function resize() {
  W = window.innerWidth; H = window.innerHeight;
  canvas.width = W; canvas.height = H;
}
window.addEventListener('resize', resize);
resize();

let state = newSortie();
let screen = 'title'; // title | flying
let cameraMode = 'chase';
const keys = new Set();
let mouseRoll = 0, mousePitch = 0, mouseSeen = false;

window.addEventListener('keydown', (e) => {
  if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  if (screen === 'title' && (e.code === 'Enter' || e.code === 'Space')) { start(); return; }
  if (e.code === 'KeyR') { state = newSortie(); screen = 'flying'; return; }
  if (e.code === 'KeyC') cameraMode = cameraMode === 'chase' ? 'cockpit' : 'chase';
  if (e.code === 'KeyF') state.flaps = state.flaps ? 0 : 1;
  if (e.code === 'KeyG' && state.airborne) state.gear = !state.gear;
  if (e.code === 'Space') { if (fireFlare(state)) flareSound(); }
  keys.add(e.code);
});
window.addEventListener('keyup', (e) => keys.delete(e.code));
canvas.addEventListener('pointermove', (e) => {
  mouseSeen = true;
  mouseRoll = clamp((e.clientX / W - 0.5) * 1.7, -0.85, 0.85);
  mousePitch = clamp((0.5 - e.clientY / H) * 0.62, -0.34, 0.34);
});
canvas.addEventListener('pointerdown', () => {
  if (screen === 'title') start();
  else if (fireFlare(state)) flareSound();
});

function start() {
  screen = 'flying';
  engineStart();
  status.textContent = 'Sortie started. Throttle up with W, rotate at 38 metres per second.';
}

function readInput() {
  return {
    throttleUp: keys.has('KeyW') || keys.has('ShiftLeft'),
    throttleDown: keys.has('KeyS') || keys.has('ControlLeft'),
    left: keys.has('ArrowLeft') || keys.has('KeyA'),
    right: keys.has('ArrowRight') || keys.has('KeyD'),
    pitchUp: keys.has('ArrowUp'),
    pitchDown: keys.has('ArrowDown'),
    brake: keys.has('KeyB'),
    mouseRoll: mouseSeen && !keys.has('ArrowLeft') && !keys.has('ArrowRight') ? mouseRoll : 0,
    mousePitch: mouseSeen && !keys.has('ArrowUp') && !keys.has('ArrowDown') ? mousePitch : 0,
  };
}

// --- sound: engine hum pitched by throttle, rain hiss inside shafts --------
let audio = null, engineOsc = null, engineGain = null, rainGain = null;
function engineStart() {
  if (audio) { audio.resume(); return; }
  try {
    audio = new (window.AudioContext || window.webkitAudioContext)();
    engineOsc = audio.createOscillator();
    engineOsc.type = 'sawtooth';
    const filter = audio.createBiquadFilter();
    filter.type = 'lowpass'; filter.frequency.value = 420;
    engineGain = audio.createGain(); engineGain.gain.value = 0.0;
    engineOsc.connect(filter).connect(engineGain).connect(audio.destination);
    engineOsc.start();
    const noise = audio.createBufferSource();
    const buf = audio.createBuffer(1, audio.sampleRate * 2, audio.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    noise.buffer = buf; noise.loop = true;
    const rainFilter = audio.createBiquadFilter();
    rainFilter.type = 'bandpass'; rainFilter.frequency.value = 2400;
    rainGain = audio.createGain(); rainGain.gain.value = 0.0;
    noise.connect(rainFilter).connect(rainGain).connect(audio.destination);
    noise.start();
  } catch { audio = null; }
}
function flareSound() {
  if (!audio) return;
  const osc = audio.createOscillator();
  const gain = audio.createGain();
  osc.type = 'sine';
  osc.frequency.setValueAtTime(880, audio.currentTime);
  osc.frequency.exponentialRampToValueAtTime(220, audio.currentTime + 0.35);
  gain.gain.setValueAtTime(0.12, audio.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + 0.4);
  osc.connect(gain).connect(audio.destination);
  osc.start(); osc.stop(audio.currentTime + 0.42);
}
function audioStep() {
  if (!audio || !engineOsc) return;
  engineOsc.frequency.value = 52 + state.throttle * 88 + state.speed * 0.22;
  engineGain.gain.value = screen === 'flying' ? 0.015 + state.throttle * 0.05 : 0;
  const raining = state.clouds.some((c) => c.rainLeft > 0
    && Math.hypot(c.x - state.x, c.z - state.z) < c.radius * 1.4);
  rainGain.gain.value = raining ? 0.045 : 0.0;
}

// --- frame ------------------------------------------------------------------
function draw() {
  const cam = makeCamera(state, cameraMode);
  const project = projector(cam, W, H);
  drawSky(ctx, W, H, cam, state);
  drawTerrain(ctx, W, H, cam, project, state);
  drawStripAndFarms(ctx, project, state);
  drawClouds(ctx, project, state);
  drawRival(ctx, project, state);
  if (cameraMode === 'cockpit') drawCockpit(ctx, W, H, state, gaugesOf(state));
  else drawPlane(ctx, W, H, state);
  if (screen === 'title') drawTitle(ctx, W, H, state);
  else {
    drawHud(ctx, W, H, state, cameraMode);
    if (state.over) drawDebrief(ctx, W, H, state);
  }
}

let last = performance.now();
function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  if (screen === 'flying') {
    const input = readInput();
    state.brake = input.brake;
    step(state, input, dt);
    audioStep();
  }
  draw();
  requestAnimationFrame(frame);
}

// --- screenshot scenes --------------------------------------------------------
// Each scene stages a real sortie state, then steps the true simulation with
// a simple autopilot so clouds, rain, Marta and the ledger all move honestly.
function autopilotInput(s, targetAlt) {
  const target = nextTarget(s);
  let want = s.heading;
  if (target) {
    const ring = ringOf(target.cloud);
    want = Math.atan2(ring.x - s.x, ring.z - s.z);
  }
  let turn = want - s.heading;
  while (turn > Math.PI) turn -= Math.PI * 2;
  while (turn < -Math.PI) turn += Math.PI * 2;
  return {
    throttleUp: s.throttle < 0.82, throttleDown: false,
    left: turn < -0.06, right: turn > 0.06,
    pitchUp: s.alt < targetAlt - 25, pitchDown: s.alt > targetAlt + 45,
    brake: false, mouseRoll: 0, mousePitch: 0,
  };
}

function stageSortie({ seeded = 0, storm = false, minutes = 0 } = {}) {
  const s = newSortie();
  s.airborne = true; s.gear = false; s.throttle = 0.82;
  s.x = -420; s.z = -700; s.alt = 860; s.speed = 64; s.heading = 0.32;
  s.clock += minutes;
  // Seed some clouds through the real flare path so rain, crowns, stages and
  // ledger entries are exactly what play produces.
  const order = [0, 1, 4, 7, 10, 3, 6];
  for (let i = 0; i < seeded; i++) {
    const cloud = s.clouds[order[i % order.length]];
    s.armedRing = cloud;
    fireFlare(s);
    if (storm && i === seeded - 1) { // walk one cloud to the wall
      s.armedRing = cloud; s.charges += 1; fireFlare(s);
      s.armedRing = cloud; s.charges += 1; fireFlare(s);
    }
  }
  s.armedRing = null;
  return s;
}

function runScene(name) {
  screen = 'flying';
  if (name === 'cover') {
    state = stageSortie({ seeded: 2, minutes: 22 });
    state.x = -1500; state.z = -1050; state.alt = 980; state.heading = 0.46; state.speed = 64;
    for (let i = 0; i < 60 * 7; i++) step(state, autopilotInput(state, 960), 1 / 60);
  } else if (name === 'cockpit') {
    cameraMode = 'cockpit';
    state = stageSortie({ seeded: 3, minutes: 34 });
    state.x = -1500; state.z = -900; state.alt = 960; state.heading = 0.4; state.speed = 66;
    for (let i = 0; i < 60 * 7; i++) step(state, autopilotInput(state, 950), 1 / 60);
  } else if (name === 'storm') {
    state = stageSortie({ seeded: 4, storm: true, minutes: 58 });
    const wall = state.clouds.find((c) => c.stage >= 3);
    if (wall) {
      state.x = wall.x - Math.sin(0.5) * 2600;
      state.z = wall.z - Math.cos(0.5) * 2600;
      state.heading = 0.5; state.alt = 920; state.speed = 68;
    }
    const straight = { throttleUp: false, throttleDown: false, left: false, right: false,
      pitchUp: false, pitchDown: false, brake: false, mouseRoll: 0, mousePitch: 0 };
    for (let i = 0; i < 60 * 6; i++) step(state, straight, 1 / 60);
  } else if (name === 'debrief') {
    state = stageSortie({ seeded: 5, storm: true, minutes: 74 });
    for (let i = 0; i < 60 * 30; i++) step(state, autopilotInput(state, 920), 1 / 60);
    state.x = 0; state.z = -2400; state.alt = 5; state.speed = 34;
    state.heading = 0; state.gear = true; state.vspeed = -2.5; state.airborne = true;
    for (let i = 0; i < 60 * 4 && !state.over; i++) {
      step(state, { throttleUp: false, throttleDown: true, left: false, right: false,
        pitchUp: false, pitchDown: false, brake: true, mouseRoll: 0, mousePitch: 0 }, 1 / 60);
    }
  }
  draw();
  status.textContent = `scene ${name} ready`;
}

const shot = new URLSearchParams(location.search).get('shot');
if (shot) runScene(shot);
else requestAnimationFrame(frame);
