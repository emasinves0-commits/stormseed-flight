# STORMSEED — seed the cloud, inherit the storm

[![make.fun bounty](https://make.fun/badge/best-flight-game-20261220-1200.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![rank](https://make.fun/badge/best-flight-game-20261220-1200/emasinves0-commits/stormseed-flight/rank.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)
[![reward](https://make.fun/badge/best-flight-game-20261220-1200/emasinves0-commits/stormseed-flight/reward.svg)](https://make.fun/bounty/best-flight-game-20261220-1200)

**STORMSEED — seed the cloud, inherit the storm: rain you make for 14 dry
farms grows into the hail that closes your road home, 6 cloud kinds,
3 storm stages, 1 rival seeder.**

Fly the Cirrus M-4 cloud-seeding plane over the Valmere Basin for dispatcher
Odile Brant of the Rain Cooperative. Fourteen dry farms queue under six kinds
of cloud — fair-weather cumulus, towering cumulus, orographic cap, sea-breeze
street, anvil remnant, young cumulonimbus — each pricing the same decision
differently: millimetres of rain, crowns per millimetre, how fast it grows
teeth. Thread the gold ring inside a cloud top and fire one of your nine
silver-iodide flares: rain falls on the farm beneath, crowns land in the
ledger — and the cloud climbs one of three storm stages. Stage 3 is the
storm wall, and it drifts home to Valmere Strip. Marta Vane, “the Borrowed
Rain”, is already airborne seeding your clouds first; her rain pays her, but
her storm still comes for your strip. Land before dusk at 19:20, before the
wall, on whatever fuel and hull the hail left you.

## Play

Open `game/index.html` in a desktop browser — static files, no network, no
build step. Press ENTER to fly the evening sortie.

| Keys | Action |
|---|---|
| W / S or Shift / Ctrl | throttle |
| ← → or A / D, or mouse | roll into the turn |
| ↑ ↓ or mouse | pitch |
| SPACE or click | fire a silver-iodide flare (ring must be armed) |
| F | flaps out / in |
| G | landing gear |
| B | wheel brake |
| C | chase / cockpit camera |
| R | restart the sortie |

## The system in one screenshot

Altitude, airspeed, heading, vertical speed, stall speed and G load on the
left (or six lit cockpit gauges); the rain ledger on the right — crowns
earned versus Marta Vane, millimetres delivered, farms served, flares left,
the driest farms queuing with moisture bars and crowns-per-millimetre, and
the next priced decision (“NEXT: Vardane CB YOUNG 2,848m ~1,392kr — cost:
cloud → stage 1/3, downdraft + hail”); Odile Brant's transaction book below
it; throttle, fuel, hull and flare racks across the bottom; compass strip,
dusk clock and the storm-wall countdown across the top; the basin minimap
with farm moisture dots, cloud stage rings, Marta in red and home strip
marked. Fair clouds give thermal lift; seeded clouds give downdraft, hail
and turbulence in proportion to their stage. Success literally builds the
weather that can kill you.

## Source layout

- `game/src/config.js` — the basin, 14 named farms, 6 cloud kinds, 3 storm stages
- `game/src/world.js` — deterministic heightfield, patchwork fields, clouds and rings
- `game/src/physics.js` — flight model, flare economy, storm growth, Marta's race
- `game/src/render.js` — chase-view terrain, strip, farmsteads, clouds, rain shafts
- `game/src/aircraft.js` — the Cirrus M-4, Marta's Kestrel-2, lit cockpit gauges
- `game/src/hud.js` — instruments, rain ledger, transaction book, minimap, debrief
- `game/src/main.js` — input, WebAudio engine/rain, frame loop, screenshot scenes

Hand-in: `main.ts` copies `game/` and `screenshots/` to `/output` and writes
the dossier with `vendor/makefun-game.ts`. MIT licensed.
