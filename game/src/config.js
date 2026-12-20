// STORMSEED — the Valmere Basin, its farms, its clouds and the price of rain.
// One mechanic, priced everywhere: seeding a cloud rains on the farm beneath
// it and grows that cloud one storm stage closer to closing your road home.

export const WORLD = {
  name: 'Valmere Basin',
  stripName: 'Valmere Strip',
  stripX: 0,
  stripZ: -2600,
  stripHeading: 0, // due north, into the evening wind
  basinRadius: 5200,
  cloudBase: 780, // metres — seeding rings live just inside the tops
  ceiling: 1650,
};

export const PLANE = {
  name: 'Cirrus M-4',
  stallBase: 31, // m/s clean; silver-iodide racks and rain-soaked wings raise it
  maxSpeed: 96,
  cruise: 58,
  charges: 9, // silver-iodide flares on the wing racks
  fuelLitres: 210,
};

export const PEOPLE = {
  dispatcher: 'Odile Brant',
  dispatcherRole: 'Rain Cooperative dispatcher',
  rival: 'Marta Vane',
  rivalTitle: '“the Borrowed Rain”',
  rivalPlane: 'Vane Kestrel-2',
};

// Six cloud kinds. Each prices the same decision differently: how much rain
// it can give, how fast it turns on you once seeded, and what it pays.
export const CLOUD_KINDS = [
  { kind: 'fair-weather cumulus', short: 'CUMULUS', rainMm: 6,  growRate: 0.55, hail: 0,  lift: 2.2, payMul: 1.0 },
  { kind: 'towering cumulus',     short: 'TOWER',   rainMm: 11, growRate: 0.85, hail: 1,  lift: 3.6, payMul: 1.35 },
  { kind: 'orographic cap',       short: 'CAP',     rainMm: 8,  growRate: 0.4,  hail: 0,  lift: 4.4, payMul: 1.15 },
  { kind: 'sea-breeze street',    short: 'STREET',  rainMm: 9,  growRate: 0.7,  hail: 0,  lift: 2.8, payMul: 1.2 },
  { kind: 'anvil remnant',        short: 'ANVIL',   rainMm: 14, growRate: 1.25, hail: 3,  lift: 1.4, payMul: 1.7 },
  { kind: 'young cumulonimbus',   short: 'CB YOUNG',rainMm: 17, growRate: 1.6,  hail: 5,  lift: 0.6, payMul: 2.1 },
];

// Fourteen dry farms queue for rain. Moisture is the score the valley reads;
// crowns are what Odile pays per millimetre that actually lands on the fields.
export const FARMS = [
  { name: 'Halloway',   farmer: 'Bram Halloway', crop: 'winter wheat', hectares: 84,  x: -900,  z: 300,   moisture: 18, crownsPerMm: 38 },
  { name: 'Ostrov',     farmer: 'Lena Ostrov',   crop: 'sunflowers',   hectares: 61,  x: 700,   z: 650,   moisture: 22, crownsPerMm: 34 },
  { name: 'Fenwick',    farmer: 'Ada Fenwick',   crop: 'sugar beet',   hectares: 97,  x: -1700, z: 1150,  moisture: 14, crownsPerMm: 41 },
  { name: 'Marlowe',    farmer: 'Tomas Marlowe', crop: 'barley',       hectares: 73,  x: 1500,  z: 1400,  moisture: 26, crownsPerMm: 31 },
  { name: 'Kettleburn', farmer: 'Ruth Kettle',   crop: 'potatoes',     hectares: 58,  x: -500,  z: 1900,  moisture: 19, crownsPerMm: 36 },
  { name: 'Vardane',    farmer: 'Ilya Vardane',  crop: 'rye',          hectares: 88,  x: 2300,  z: 2100,  moisture: 16, crownsPerMm: 39 },
  { name: 'Solace',     farmer: 'Miriam Solace', crop: 'lavender',     hectares: 34,  x: -2400, z: 2500,  moisture: 24, crownsPerMm: 52 },
  { name: 'Brinemarsh', farmer: 'Owen Brine',    crop: 'oats',         hectares: 79,  x: 400,   z: 2700,  moisture: 21, crownsPerMm: 33 },
  { name: 'Aldergrove', farmer: 'Sanna Alder',   crop: 'orchard pears',hectares: 45,  x: -1300, z: 3300,  moisture: 17, crownsPerMm: 47 },
  { name: 'Copperfield',farmer: 'Hugo Copper',   crop: 'maize',        hectares: 112, x: 1800,  z: 3500,  moisture: 15, crownsPerMm: 44 },
  { name: 'Wrenholt',   farmer: 'Elif Wren',     crop: 'flax',         hectares: 52,  x: -2600, z: 3900,  moisture: 23, crownsPerMm: 35 },
  { name: 'Dunmore',    farmer: 'Callum Dun',    crop: 'turnips',      hectares: 66,  x: 900,   z: 4300,  moisture: 20, crownsPerMm: 32 },
  { name: 'High Sallow',farmer: 'Petra Sallow',  crop: 'quinoa',       hectares: 41,  x: -800,  z: 4700,  moisture: 13, crownsPerMm: 55 },
  { name: 'Ternwick',   farmer: 'Jonas Tern',    crop: 'buckwheat',    hectares: 69,  x: 2600,  z: 4700,  moisture: 25, crownsPerMm: 30 },
];

// Three storm stages. Every flare you fire walks its cloud one stage up this
// ladder, and stage 3 starts drifting for Valmere Strip.
export const STORM_STAGES = [
  { stage: 0, name: 'unseeded',  downdraft: 0,   turbulence: 0.2, driftHome: 0 },
  { stage: 1, name: 'raining',   downdraft: 1.2, turbulence: 0.7, driftHome: 2 },
  { stage: 2, name: 'building',  downdraft: 3.4, turbulence: 1.6, driftHome: 6 },
  { stage: 3, name: 'storm wall',downdraft: 6.5, turbulence: 3.0, driftHome: 13 },
];

export const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
export const lerp = (a, b, t) => a + (b - a) * t;
export const headingDeg = (rad) => ((rad * 180 / Math.PI) % 360 + 360) % 360;
export const fmt = (n) => Math.round(n).toLocaleString('en-US');
export const COMPASS = ['N', 'NE', 'E', 'SE', 'S', 'SW', 'W', 'NW'];
export const compassOf = (rad) => COMPASS[Math.round(headingDeg(rad) / 45) % 8];
