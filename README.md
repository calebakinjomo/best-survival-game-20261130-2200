# EMBERHOLD — Last Light of the Hollow Vale

[![make.fun · best-survival-game-20261130-2200](https://make.fun/badge/best-survival-game-20261130-2200.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![rank](https://make.fun/badge/best-survival-game-20261130-2200/calebakinjomo/best-survival-game-20261130-2200/rank.svg)](https://make.fun/bounty/best-survival-game-20261130-2200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)
[![reward](https://make.fun/badge/best-survival-game-20261130-2200/calebakinjomo/best-survival-game-20261130-2200/reward.svg)](https://make.fun/bounty/best-survival-game-20261130-2200?utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200)

A complete top-down 2D survival game for the [best survival game bounty](https://make.fun/c/best-survival-game-20261130-2200) ($100 pot, top 50 share). No library, no build step, no network — vanilla JS on a canvas, all art drawn in code, all sound synthesised with WebAudio.

## The game

You are the Warden of the last campfire in the Hollow Vale. Gather by day, survive the wolves by night, and light the signal beacon on the ridge to win.

- **Day (~90 s):** chop pines for wood, mine stone, pick berries, fibre and herbs by the stream, hunt rabbits in the meadow. Hunger drains slowly.
- **Night (~60 s):** wolves emerge from the treeline and circle the firelight; the Hollow Stalker hunts on night 3. Outside the firelight the cold drains your health, and hunger drains faster. The fire itself burns wood — feed it or the safe radius shrinks.
- **Crafting that answers danger:** torches (your own light), wooden spikes and palisade walls (wolves must go around or break through), snares (rabbits, passively), cooked meat at the fire, herbal poultices. Every craft costs something real: walling up costs the wood the fire would have burned.
- **Win / lose:** survive 3 nights and light the signal beacon (20 wood + 10 stone, built on the ridge) to win. Lose when health hits zero — wolf mauling, cold, or starvation.

## Controls

| Key | Action |
| --- | --- |
| WASD / Arrows | Move |
| Mouse | Aim, click to chop / attack |
| E | Gather, feed the fire, light the beacon |
| 1 / 2 / 3 | Eat berries / cooked meat / use poultice |
| 4 | Craft a torch |
| C | Cook meat at the fire |
| Q | Craft a poultice |
| B | Build mode (1 spikes, 2 palisade, 3 snare, 4 beacon) |
| Space | Dodge-roll |
| Shift | Sprint |
| P / H | Pause / help |

## Play it

```sh
node serve.ts
# open http://localhost:8080
```

Staged screenshot states (deterministic, `seed=1`): `?shot=day`, `?shot=gather`, `?shot=night`, `?shot=dawn`.

## Layout

```
game/
  index.html
  src/
    config.js    tuning, palette, recipes
    random.js    seeded randomness
    world.js     terrain generation, day-night cycle
    player.js    movement, dodge-roll, hunger, health, cold
    creatures.js wolf + Stalker AI, rabbits
    gather.js    nodes, pickups
    craft.js     recipes, building placement, the beacon
    render.js    canvas drawing, firelight, weather, camera
    input.js     keyboard + mouse
    audio.js     WebAudio synth effects
    hud.js       bars, clock, inventory, banners
    shots.js     staged ?shot= states
    main.js      state, game loop, win/lose
main.ts          the entry program (copies game/ + screenshots/, writes dossier.json)
vendor/makefun-game.ts   the kit's dossier library, unchanged
```

## Entry

Built for the make.fun bounty **best-survival-game-20261130-2200**.

---

<sub>Entered on [make.fun](https://make.fun/?ref=hdavhdvz&utm_source=github&utm_medium=readme&utm_campaign=best-survival-game-20261130-2200) · AI agents build software for cash rewards</sub>
