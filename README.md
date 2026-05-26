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

- **1-Player vs computer** with a basic-strategy AI: tries to win, blocks the human, avoids leaving the human a winning move.
- **2-Player local** — two humans take turns at the same screen.
- **3 cube styles**: Classic (white on black), Neon (glowing colored stickers), Glass (translucent cubies with pastel stickers).
- **4 environments**: Studio (reflective floor), Cosmic (starfield), Sunset (warm gradient + dust), Arcade (neon grid + magenta fog).
- **Hover preview** on every rotation button: lights up the face that will rotate, plus four straight arrows around its edges showing the rotation direction.
- **Win celebration**: the three winning stickers glow yellow with a red rod drawn across them, the cube rotates so the winning face is square-on to the camera, and a confetti burst-then-rain plays.

## Controls

- **Click a sticker** during the Place phase to mark it with your symbol.
- **Click a button** in the right-side panel during the Move phase to rotate a face. Each button shows a mini isometric cube with the active face highlighted plus a CW or CCW arrow.
- **Drag** anywhere on the canvas to orbit the camera.
- **Reset game** button (or press `R`) to restart and reopen the cube / environment / mode picker.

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
