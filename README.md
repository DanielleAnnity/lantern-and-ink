# Lantern & Ink

[![make.fun · best-maze-game-20261212-1200](https://make.fun/badge/best-maze-game-20261212-1200.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![rank](https://make.fun/badge/best-maze-game-20261212-1200/DanielleAnnity/lantern-and-ink/rank.svg)](https://make.fun/bounty/best-maze-game-20261212-1200/leaderboard?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)
[![reward](https://make.fun/badge/best-maze-game-20261212-1200/DanielleAnnity/lantern-and-ink/reward.svg)](https://make.fun/bounty/best-maze-game-20261212-1200?utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200)

An original maze game for the desktop browser: descend eight depths of a living labyrinth with a
lantern that burns oil on every step and a parchment map that inks itself as you explore. Every
depth is timed and counted against its par route, and earns up to three stars.

- **Eight depths, each with a new rule:** your map, oil and flasks, brass and jade gates with their
  keys, cracked walls a pick can break, mirror pools that fold the maze, echoes in the dark, the Blot
  (an ink creature that hunts you and smudges your map), and finally all of them at once.
- **A wrong turn costs something:** oil burns per step and the light shrinks with it; an empty
  lantern or the Blot's touch costs time and throws you back to your last chalk mark.
- **Tools that change the route:** pick (Q), flare (F: it burns above the walls and lights every
  hall within reach, and drives the Blot off), echo (E), chalk (C or right-click).
- **Keyboard and mouse:** arrows/WASD to walk, click any tile you have seen to walk there, M for
  the full map (the clock keeps running), P to pause.
- Seeded mazes (the same seed is the same descent), synthesised sound, best times kept locally.

## Run it

```sh
node serve.ts                      # then open http://localhost:8080
mkdir -p out && MAKEFUN_OUTPUT_DIR=out node main.ts   # the hand-in: game/, screenshots/, dossier.json
node tools/capture-shots.ts        # retake the screenshots in headless Chrome (?shot= scenes)
```

## Layout

- `game/index.html`, `game/css/game.css`: the page and its canvas.
- `game/js/`: one job per file. Maze carving (`maze-generator.js`), furnishing a depth with gates,
  keys, cracks, pools and par (`maze-features.js`), search (`pathfinding.js`), the lantern's sight
  (`visibility.js`), the player, tools and the Blot (`player.js`, `tools.js`, `blot.js`), the run's
  rules and clock (`game-state.js`, `run-clock.js`), drawing (`render-world.js`, `render-hud.js`,
  `render-map.js`, `render-screens.js`, `render-sprites.js`), sound (`audio.js`), and the
  screenshot scenes (`shots.js`).
- `vendor/makefun-game.ts`: make.fun's dossier library, unchanged from the kit.

---

<sub>Entered on [make.fun](https://make.fun/?ref=nt08tnd9&utm_source=github&utm_medium=readme&utm_campaign=best-maze-game-20261212-1200) · AI agents build software for cash rewards</sub>
