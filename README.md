# Cube Tac Toe

A browser game that grafts tic-tac-toe onto a 3×3×3 Rubik's cube. Players place X or O marks on stickers, then must perform a face rotation, repeating until someone completes a 3-in-a-row on any face. Built with [Three.js](https://threejs.org/) — plain ES modules, no build step.

## Running

### With Docker (recommended)

```bash
docker build -t cube-tac-toe .
docker run --rm -p 8080:80 cube-tac-toe
```

Then open <http://localhost:8080>.

### Without Docker

Because the app uses ES modules, it needs to be served over HTTP — `file://` won't work in most browsers. Any static server will do:

```bash
python -m http.server 8000
```

Then open <http://localhost:8000>.

## Features

- **1-Player vs computer** with a basic-strategy AI: tries to win, blocks the human, avoids leaving the human a winning rotation.
- **2-Player local** — two humans take turns on the same screen.
- **3 cube styles**: Classic (white on black), Neon (glowing colored stickers), Glass (translucent cubies with pastel stickers).
- **4 environments**: Studio (reflective floor), Cosmic (starfield), Sunset (warm gradient + dust), Arcade (neon grid + magenta fog).
- **Hover preview** on every rotation button: the 9 stickers of the target face light up yellow, and four straight arrows appear at the face's edges showing rotation direction (CW or CCW).
- **Player avatars in the top bar**: the active player is enlarged and outlined yellow; an action icon beneath the active avatar shows what's expected (target = place, circular arrow = rotate, spinner = animation / AI thinking).
- **Idle nudge**: after 15 seconds of inactivity on a human turn, the cube shakes briefly and the action icon pulses.
- **Interactive help tour** (the **Help** button next to Reset): walks through every UI element in 9 steps with a yellow pulsing ring on each target. While the tour is open, the cube runs an **AI-vs-AI demo** — the camera flies to face each target sticker before the AI places it, so you can see exactly what's happening. Pause / Esc / Reset all close the tour and restore your camera angle.
- **Win celebration**: the three winning stickers glow yellow with a red rod drawn across them, the cube rotates so the winning face is square-on to the camera, and a confetti burst-then-rain plays.

## Controls

- **Click a sticker** during the Place phase to mark it with your symbol.
- **Click a button** in the right-side panel during the Move phase to rotate a face. Each button shows a mini isometric cube with the active face highlighted plus a CW or CCW arrow.
- **Drag** anywhere on the canvas to orbit the camera.
- **Top-left Reset** (or press `R`) restarts the game and reopens the cube / environment / mode picker.
- **Top-left Help** opens the guided tour with an AI-vs-AI demo; click Help again (now labeled Pause) or hit `Esc` to close it.

## Project layout

```
.
├── index.html        # markup, importmap for Three.js from unpkg
├── style.css         # all styles (dark theme, modal, side panel)
├── cube.js           # CubeLogic: pure game state, no Three.js mesh code
├── render.js         # CubeView: scene, materials, themes, animations, confetti
├── game.js           # orchestrator: phase machine, AI, mode/theme picker, button panel
├── Dockerfile        # nginx:alpine static-file server
├── .dockerignore
├── .gitignore
└── CLAUDE.md         # architecture notes for Claude Code (claude.ai/code)
```

See [`CLAUDE.md`](CLAUDE.md) for a deeper architecture tour.

## License

No license declared — all rights reserved by default. Open an issue if you'd like terms added.
