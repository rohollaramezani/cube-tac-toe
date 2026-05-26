# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Running the project

No build step, no tests, no `package.json`. The app is plain ES modules with Three.js loaded from a CDN via importmap.

ES modules don't work over `file://` in most browsers, so serve the directory over HTTP:

```powershell
python -m http.server 8000
```

then open `http://localhost:8000`.

## Architecture

A browser game that grafts tic-tac-toe onto a 3×3×3 Rubik's cube — players place X/O marks on stickers, then must perform a face rotation, repeating until someone completes a 3-in-a-row on any face.

The code is three modules with a strict separation of concerns. Reading them in dependency order:

### `cube.js` — pure game state

`CubeLogic` owns the model. 27 cubies (each with a `THREE.Vector3` position and `THREE.Quaternion` orientation) and 162 stickers (one per cubie face, with a local normal and `mark: 'X' | 'O' | null`). No Three.js scene/mesh code — only the math types.

Key methods:
- `applyMove(move)` mutates the affected cubies' positions and quaternions. Returns `{axis, angle, affectedIds}` so the renderer can animate it. Positions are snapped to integers after rotation.
- `computeFaceGrids()` walks every sticker, applies its cubie's quaternion to the local normal, and decides which of the six face grids it currently sits on. This is what makes win detection robust to rotations: a sticker's "face" is determined by its current world-space normal, not by where it started.
- `checkWin(activePlayer)` looks for three matching marks along any of the 8 lines on any face. Win check is intentionally called **after** a MOVE in `game.js`, not after a PLACE — placing a winning line doesn't end the game until the subsequent rotation either preserves or breaks it.

`FACE_AXIS` is exported and used by both the renderer (preview slab/arrow placement) and the AI.

### `render.js` — Three.js view

`CubeView` builds the scene once in the constructor: cubie meshes indexed by `cubieMeshes[cubieId]`, sticker meshes as **children of cubie meshes** in `stickerMeshes[stickerId]`, and per-sticker mark planes in `markMeshes[stickerId]`. Sticker materials are **not shared** — each sticker has its own `MeshStandardMaterial`, which lets you set per-sticker emissive without affecting others.

`animateFaceTurn(axis, angle, affectedCubieIds)` is the key animation primitive:
1. Creates a temporary `THREE.Group`, attaches the affected cubies to it (preserving world transforms).
2. Eases the group's rotation over 280ms.
3. Re-attaches the cubies to the scene and **syncs each cubie mesh's position/quaternion from the logic state** (not from the group's transform). This is important — the logic state is the source of truth; the renderer just mirrors it.

`showMovePreview(move)` / `hideMovePreview()` render a translucent yellow slab over the affected layer and a curved arrow showing rotation direction. The arrow orientation rule: torus axis along `+FACE_AXIS[face]` for primed moves, `-FACE_AXIS[face]` for non-primed, because `applyMove` uses `angle = prime ? +π/2 : -π/2`.

### `game.js` — orchestrator

A phase machine: `PLACE → MOVE → ANIM → PLACE | OVER`. The active player flips inside `doMove` after the rotation animation, not after the placement.

`gameToken` is bumped on every reset/startGame. Every async path (animations, AI think delays) captures the token before `await` and bails if it changed — this is how an in-flight animation or AI turn gets cancelled when the user resets.

Mode handling: a startup modal forces selection of `MODE.SINGLE` (vs AI) or `MODE.TWO`. `isAiTurn()` returns true only when `mode === SINGLE && active === 'O'`, and gates **both** the canvas pointer handler and the move buttons. AI moves are driven by `aiTurn()`, which awaits `sleep(550)` between actions so the user can see what happened.

AI strategy lives entirely in `game.js`, not in `cube.js`:
- **Placement**: try to complete an O line, else block an X line, else random visible empty sticker.
- **Move**: try a move that wins for O, else exclude moves that immediately win for X, else exclude moves that leave a winning placement for X next turn, else random.
- **Move simulation** uses `snapshotCubies()` / `restoreCubies()` to apply and revert `logic.applyMove` without committing. Sticker marks are toggled directly (no snapshot needed) because `placementWouldWin` only touches one sticker.

## Gotchas

- **Don't share sticker materials.** `_buildCube` creates one `MeshStandardMaterial` per sticker on purpose. Refactoring to share materials would break per-sticker emissive (used for win highlighting) and the existing X/O mark visuals.
- **Logic state is canonical.** After any animation, the renderer must copy cubie position/quaternion **from** `logic.cubies`, not the other way around. `animateFaceTurn` and `resetVisuals` both follow this.
- **Win check timing.** `checkWin` is called after MOVE in `doMove`. Placing a winning trio doesn't end the game on its own — this is by design, since the player must always rotate after placing.
- **`isStickerVisible` matters for AI.** A sticker on the inner face of an edge or corner cubie (created during construction but not externally visible until a rotation reveals it) must be filtered out when enumerating placement candidates. `emptyVisibleStickerIds()` in `game.js` does this.
