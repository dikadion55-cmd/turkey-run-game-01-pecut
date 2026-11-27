# Gobble Run — The Great Thanksgiving Escape

A turkey. A farmer with a carving knife. An oven already hot. Run 1,200 metres
through the farmyard, the cornfield and the forest edge — and live.

A complete, original side-scrolling runner that plays offline in a desktop browser
from its own static files (plain canvas 2D, no libraries, no network requests).

## How it plays

- **Space / ↑ / Click** — jump (press again mid-air for a double jump)
- **Shift / X** — dash (brief burst, refilled by golden feathers)
- **↓ / S** — duck under the swinging carving knife, or slam down from a jump
- **P** — pause, **M** — mute

Jump the fences, hay bales and the brick oven. Duck under the carving knife.
Don't linger in the mud — the farmer closes in while you're stuck. Every stumble
costs a heart and lets the farmer gain; if he reaches you, you're caught. Grab
corn for points, dodge obstacles for bonuses, and reach 1,200 m to escape into
the forest.

HUD: score, distance with a progress bar to freedom, hearts, dash meter, phase
name, and the farmer's proximity warning when he gets close.

## Screens

Title screen (animated farmyard backdrop) → run in play with HUD → caught or
escaped end screen with score, distance, best score and restart.

## Run it

```sh
node serve.ts   # then open http://localhost:8080
```

Screenshots are deterministic scenes staged by the game's own autopilot:
`?shot=start|play|caught|escaped&seed=1` (see `shots.json`).

## Entry

`main.ts` (Node 22, standard library only) copies `game/` and `screenshots/` to
`/output` and writes `/output/dossier.json` with the vendored make.fun library.
MIT licensed.
