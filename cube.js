import * as THREE from 'three';

export const FACES = ['U', 'D', 'L', 'R', 'F', 'B'];

export const FACE_AXIS = {
  U: new THREE.Vector3(0,  1,  0),
  D: new THREE.Vector3(0, -1,  0),
  L: new THREE.Vector3(-1, 0,  0),
  R: new THREE.Vector3(1,  0,  0),
  F: new THREE.Vector3(0,  0,  1),
  B: new THREE.Vector3(0,  0, -1),
};

const FACE_PLANE = {
  U: { u: new THREE.Vector3( 0, 0, -1), v: new THREE.Vector3( 1, 0,  0) },
  D: { u: new THREE.Vector3( 0, 0,  1), v: new THREE.Vector3( 1, 0,  0) },
  L: { u: new THREE.Vector3( 0,-1,  0), v: new THREE.Vector3( 0, 0,  1) },
  R: { u: new THREE.Vector3( 0,-1,  0), v: new THREE.Vector3( 0, 0, -1) },
  F: { u: new THREE.Vector3( 0,-1,  0), v: new THREE.Vector3( 1, 0,  0) },
  B: { u: new THREE.Vector3( 0,-1,  0), v: new THREE.Vector3(-1, 0,  0) },
};

export const STICKER_NORMALS = [
  new THREE.Vector3( 1, 0, 0),
  new THREE.Vector3(-1, 0, 0),
  new THREE.Vector3( 0, 1, 0),
  new THREE.Vector3( 0,-1, 0),
  new THREE.Vector3( 0, 0, 1),
  new THREE.Vector3( 0, 0,-1),
];

const WIN_LINES = [
  [[0,0],[0,1],[0,2]], [[1,0],[1,1],[1,2]], [[2,0],[2,1],[2,2]],
  [[0,0],[1,0],[2,0]], [[0,1],[1,1],[2,1]], [[0,2],[1,2],[2,2]],
  [[0,0],[1,1],[2,2]], [[0,2],[1,1],[2,0]],
];

export class CubeLogic {
  constructor() {
    this.cubies = [];
    this.stickers = [];
    let cid = 0, sid = 0;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          this.cubies.push({
            id: cid,
            position: new THREE.Vector3(x, y, z),
            quaternion: new THREE.Quaternion(),
          });
          for (const n of STICKER_NORMALS) {
            this.stickers.push({
              id: sid++,
              cubieId: cid,
              localNormal: n.clone(),
              mark: null,
            });
          }
          cid++;
        }
      }
    }
  }

  resetState() {
    let idx = 0;
    for (let x = -1; x <= 1; x++) {
      for (let y = -1; y <= 1; y++) {
        for (let z = -1; z <= 1; z++) {
          const c = this.cubies[idx++];
          c.position.set(x, y, z);
          c.quaternion.set(0, 0, 0, 1);
        }
      }
    }
    for (const s of this.stickers) s.mark = null;
  }

  cubiesOnFace(face) {
    const axis = FACE_AXIS[face];
    const which = axis.x !== 0 ? 'x' : axis.y !== 0 ? 'y' : 'z';
    const sign = axis[which];
    return this.cubies.filter(c => c.position[which] === sign);
  }

  applyMove(move) {
    const face = move[0];
    const prime = move.endsWith("'");
    const axis = FACE_AXIS[face];
    const angle = prime ? Math.PI / 2 : -Math.PI / 2;
    const q = new THREE.Quaternion().setFromAxisAngle(axis, angle);
    const affected = this.cubiesOnFace(face);
    for (const c of affected) {
      c.position.applyQuaternion(q);
      c.position.set(
        Math.round(c.position.x),
        Math.round(c.position.y),
        Math.round(c.position.z),
      );
      c.quaternion.premultiply(q).normalize();
    }
    return { axis: axis.clone(), angle, affectedIds: affected.map(c => c.id) };
  }

  computeFaceGrids() {
    const grids = {};
    for (const f of FACES) {
      grids[f] = [[null,null,null],[null,null,null],[null,null,null]];
    }
    for (const s of this.stickers) {
      const cubie = this.cubies[s.cubieId];
      const n = s.localNormal.clone().applyQuaternion(cubie.quaternion);
      n.set(Math.round(n.x), Math.round(n.y), Math.round(n.z));
      let face = null;
      if (n.x ===  1) face = 'R';
      else if (n.x === -1) face = 'L';
      else if (n.y ===  1) face = 'U';
      else if (n.y === -1) face = 'D';
      else if (n.z ===  1) face = 'F';
      else if (n.z === -1) face = 'B';
      if (!face) continue;
      const axis = FACE_AXIS[face];
      const which = axis.x !== 0 ? 'x' : axis.y !== 0 ? 'y' : 'z';
      if (cubie.position[which] !== axis[which]) continue;
      const plane = FACE_PLANE[face];
      const row = Math.round(cubie.position.dot(plane.u)) + 1;
      const col = Math.round(cubie.position.dot(plane.v)) + 1;
      if (row >= 0 && row < 3 && col >= 0 && col < 3) {
        grids[face][row][col] = { stickerId: s.id, mark: s.mark };
      }
    }
    return grids;
  }

  checkWin(activePlayer) {
    const winners = new Set();
    for (const w of this.findWinningLines()) winners.add(w.mark);
    if (winners.size === 0) return null;
    if (winners.has(activePlayer)) return activePlayer;
    return [...winners][0];
  }

  findWinningLines() {
    const grids = this.computeFaceGrids();
    const found = [];
    for (const f of FACES) {
      const g = grids[f];
      for (const line of WIN_LINES) {
        const a = g[line[0][0]][line[0][1]];
        const b = g[line[1][0]][line[1][1]];
        const c = g[line[2][0]][line[2][1]];
        if (a && b && c && a.mark && a.mark === b.mark && b.mark === c.mark) {
          found.push({ mark: a.mark, face: f, stickerIds: [a.stickerId, b.stickerId, c.stickerId] });
        }
      }
    }
    return found;
  }

  isFull() {
    return this.stickers.every(s => s.mark !== null || !this.isStickerVisible(s));
  }

  isStickerVisible(sticker) {
    const cubie = this.cubies[sticker.cubieId];
    const n = sticker.localNormal.clone().applyQuaternion(cubie.quaternion);
    n.set(Math.round(n.x), Math.round(n.y), Math.round(n.z));
    if (n.x !== 0) return cubie.position.x === n.x;
    if (n.y !== 0) return cubie.position.y === n.y;
    if (n.z !== 0) return cubie.position.z === n.z;
    return false;
  }
}
