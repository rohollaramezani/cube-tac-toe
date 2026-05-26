import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { FACE_AXIS } from './cube.js';

const CUBIE_SIZE = 0.94;
const STICKER_SIZE = 0.82;
const STICKER_OFFSET = 0.486;
const MARK_OFFSET = 0.008;

export const CUBE_THEME_KEYS = ['classic', 'neon', 'glass'];
export const PLAYGROUND_KEYS = ['studio', 'cosmic', 'sunset', 'arcade'];

const CUBE_THEMES = {
  classic: {
    cubie: { type: 'standard', color: 0x070708, roughness: 0.55, metalness: 0.05 },
    sticker: {
      colors: [0xf5f5f5, 0xf5f5f5, 0xf5f5f5, 0xf5f5f5, 0xf5f5f5, 0xf5f5f5],
      roughness: 0.45,
      metalness: 0.0,
      emissiveIntensity: 0,
    },
  },
  neon: {
    cubie: { type: 'standard', color: 0x0a0a14, roughness: 0.35, metalness: 0.6 },
    sticker: {
      colors: [0xff3bff, 0x3bcfff, 0xffd23b, 0x6bff3b, 0xff8a3b, 0xff3b6b],
      roughness: 0.25,
      metalness: 0.0,
      emissiveIntensity: 0.85,
    },
  },
  glass: {
    cubie: {
      type: 'physical',
      color: 0xffffff,
      roughness: 0.05,
      metalness: 0.0,
      transmission: 0.85,
      ior: 1.45,
      thickness: 0.5,
      transparent: true,
      opacity: 0.85,
    },
    sticker: {
      colors: [0xffb3c1, 0xb3d9ff, 0xfff5b3, 0xb3ffd1, 0xffd6b3, 0xd1b3ff],
      roughness: 0.35,
      metalness: 0.0,
      emissiveIntensity: 0.18,
    },
  },
};

function stickerFaceIndex(normal) {
  if (normal.x === 1) return 0;
  if (normal.x === -1) return 1;
  if (normal.y === 1) return 2;
  if (normal.y === -1) return 3;
  if (normal.z === 1) return 4;
  return 5;
}

function makeRadialGradientTexture(inner, outer, size = 512) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2);
  grad.addColorStop(0, inner);
  grad.addColorStop(1, outer);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  return new THREE.CanvasTexture(canvas);
}

function makeVerticalGradientTexture(top, bottom, h = 256) {
  const canvas = document.createElement('canvas');
  canvas.width = 16;
  canvas.height = h;
  const ctx = canvas.getContext('2d');
  const grad = ctx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, top);
  grad.addColorStop(1, bottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, h);
  return new THREE.CanvasTexture(canvas);
}

function makeNeonGridTexture(size = 1024) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = '#0a0418';
  ctx.fillRect(0, 0, size, size);
  ctx.strokeStyle = '#ff3bff';
  ctx.lineWidth = 3;
  ctx.shadowColor = '#ff3bff';
  ctx.shadowBlur = 14;
  const step = size / 16;
  for (let i = 0; i <= 16; i++) {
    ctx.beginPath();
    ctx.moveTo(i * step, 0);
    ctx.lineTo(i * step, size);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i * step);
    ctx.lineTo(size, i * step);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(2, 2);
  return tex;
}

function makeStarfield(count = 800) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const r = 35 + Math.random() * 15;
    positions[i * 3]     = r * Math.sin(phi) * Math.cos(theta);
    positions[i * 3 + 1] = r * Math.sin(phi) * Math.sin(theta);
    positions[i * 3 + 2] = r * Math.cos(phi);
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.18,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.9,
  });
  return new THREE.Points(geom, mat);
}

function makeDustParticles(count = 200) {
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3]     = (Math.random() - 0.5) * 18;
    positions[i * 3 + 1] = (Math.random() - 0.5) * 10;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 18;
  }
  const geom = new THREE.BufferGeometry();
  geom.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    color: 0xffe0b8,
    size: 0.08,
    sizeAttenuation: true,
    transparent: true,
    opacity: 0.55,
  });
  return new THREE.Points(geom, mat);
}

export class CubeView {
  constructor(canvas, logic, options = {}) {
    this.canvas = canvas;
    this.logic = logic;

    this.scene = new THREE.Scene();

    this.camera = new THREE.PerspectiveCamera(40, 1, 0.1, 100);
    this.camera.position.set(4.5, 4.2, 6.2);
    this.camera.lookAt(0, 0, 0);

    this.renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));

    this.controls = new OrbitControls(this.camera, canvas);
    this.controls.enableDamping = true;
    this.controls.dampingFactor = 0.08;
    this.controls.rotateSpeed = 0.7;
    this.controls.enablePan = false;
    this.controls.minDistance = 4;
    this.controls.maxDistance = 14;

    this.cubieMeshes = [];
    this.stickerMeshes = [];
    this.markMeshes = [];

    this._previewGroup = null;
    this._previewMove = null;
    this._previewHighlight = null;
    this._winHighlight = null;

    this._themeKey = options.cubeTheme || 'classic';
    this._playgroundKey = options.playground || 'studio';
    this._cubieMaterial = null;
    this._stickerMaterials = [];
    this._playgroundObjects = [];

    this._buildCube();
    this._buildPlayground(this._playgroundKey);

    this._confetti = new Confetti(this.scene);

    window.addEventListener('resize', () => this._resize());
    this._resize();

    this.animating = false;
    this._lastTickTime = performance.now();
    this._tick();
  }

  _makeCubieMaterial(theme) {
    const c = theme.cubie;
    if (c.type === 'physical') {
      return new THREE.MeshPhysicalMaterial({
        color: c.color,
        roughness: c.roughness,
        metalness: c.metalness,
        transmission: c.transmission,
        ior: c.ior,
        thickness: c.thickness,
        transparent: c.transparent,
        opacity: c.opacity,
      });
    }
    return new THREE.MeshStandardMaterial({
      color: c.color,
      roughness: c.roughness,
      metalness: c.metalness,
    });
  }

  _makeStickerMaterial(theme, localNormal) {
    const s = theme.sticker;
    const idx = stickerFaceIndex(localNormal);
    const color = s.colors[idx];
    return new THREE.MeshStandardMaterial({
      color,
      roughness: s.roughness,
      metalness: s.metalness,
      emissive: s.emissiveIntensity > 0 ? color : 0x000000,
      emissiveIntensity: s.emissiveIntensity || 0,
      polygonOffset: true,
      polygonOffsetFactor: -1,
      polygonOffsetUnits: -2,
    });
  }

  _buildCube() {
    const cubieGeom = new THREE.BoxGeometry(CUBIE_SIZE, CUBIE_SIZE, CUBIE_SIZE);
    const theme = CUBE_THEMES[this._themeKey];
    this._cubieMaterial = this._makeCubieMaterial(theme);
    const stickerGeom = new THREE.PlaneGeometry(STICKER_SIZE, STICKER_SIZE);

    for (const cubie of this.logic.cubies) {
      const mesh = new THREE.Mesh(cubieGeom, this._cubieMaterial);
      mesh.position.copy(cubie.position);
      this.scene.add(mesh);
      this.cubieMeshes[cubie.id] = mesh;
    }

    const zAxis = new THREE.Vector3(0, 0, 1);
    for (const sticker of this.logic.stickers) {
      const cubieMesh = this.cubieMeshes[sticker.cubieId];
      const sMat = this._makeStickerMaterial(theme, sticker.localNormal);
      this._stickerMaterials[sticker.id] = sMat;
      const sMesh = new THREE.Mesh(stickerGeom, sMat);
      const n = sticker.localNormal;
      sMesh.position.copy(n).multiplyScalar(STICKER_OFFSET);
      sMesh.quaternion.setFromUnitVectors(zAxis, n);
      sMesh.userData.stickerId = sticker.id;
      cubieMesh.add(sMesh);
      this.stickerMeshes[sticker.id] = sMesh;
      this.markMeshes[sticker.id] = null;
    }
  }

  applyCubeTheme(themeKey) {
    if (!CUBE_THEMES[themeKey] || themeKey === this._themeKey) return;
    this.clearWinHighlight();

    if (this._cubieMaterial) this._cubieMaterial.dispose();
    for (const m of this._stickerMaterials) if (m) m.dispose();
    this._stickerMaterials = [];

    this._themeKey = themeKey;
    const theme = CUBE_THEMES[themeKey];
    this._cubieMaterial = this._makeCubieMaterial(theme);

    for (const cubie of this.logic.cubies) {
      this.cubieMeshes[cubie.id].material = this._cubieMaterial;
    }
    for (const sticker of this.logic.stickers) {
      const sMat = this._makeStickerMaterial(theme, sticker.localNormal);
      this._stickerMaterials[sticker.id] = sMat;
      this.stickerMeshes[sticker.id].material = sMat;
    }
  }

  applyPlayground(key) {
    if (!key || key === this._playgroundKey) return;
    this._buildPlayground(key);
  }

  _buildPlayground(key) {
    this._teardownPlayground();
    this._playgroundKey = key;

    const add = (obj) => {
      this.scene.add(obj);
      this._playgroundObjects.push(obj);
    };

    if (key === 'studio') {
      this.scene.background = makeRadialGradientTexture('#1a1a22', '#040406');
      this.scene.fog = null;
      add(new THREE.AmbientLight(0xffffff, 0.5));
      const spot = new THREE.SpotLight(0xffffff, 1.2, 30, Math.PI / 4, 0.4);
      spot.position.set(0, 12, 4);
      add(spot);
      add(spot.target);
      const rim = new THREE.DirectionalLight(0x8a8aff, 0.3);
      rim.position.set(-6, 2, -6);
      add(rim);
      const floorGeom = new THREE.PlaneGeometry(30, 30);
      const floorMat = new THREE.MeshStandardMaterial({
        color: 0x14141a, roughness: 0.55, metalness: 0.5,
      });
      const floor = new THREE.Mesh(floorGeom, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -2.5;
      add(floor);
    } else if (key === 'cosmic') {
      this.scene.background = new THREE.Color(0x05050f);
      this.scene.fog = null;
      add(new THREE.AmbientLight(0xa0a0ff, 0.5));
      const dl = new THREE.DirectionalLight(0xffffff, 0.7);
      dl.position.set(5, 8, 4);
      add(dl);
      const dl2 = new THREE.DirectionalLight(0x8080ff, 0.4);
      dl2.position.set(-6, -2, -5);
      add(dl2);
      add(makeStarfield(900));
    } else if (key === 'sunset') {
      this.scene.background = makeVerticalGradientTexture('#ff7a3a', '#5b2a8a');
      this.scene.fog = null;
      add(new THREE.AmbientLight(0xff9966, 0.55));
      const sun = new THREE.DirectionalLight(0xffd28a, 1.0);
      sun.position.set(4, 8, 3);
      add(sun);
      const cool = new THREE.DirectionalLight(0x8a5acc, 0.35);
      cool.position.set(-5, -1, -4);
      add(cool);
      add(makeDustParticles(220));
    } else if (key === 'arcade') {
      this.scene.background = new THREE.Color(0x0a0418);
      this.scene.fog = new THREE.FogExp2(0x33002a, 0.04);
      add(new THREE.AmbientLight(0xff3bff, 0.3));
      const pink = new THREE.DirectionalLight(0xff3bff, 0.85);
      pink.position.set(5, 5, 3);
      add(pink);
      const cyan = new THREE.DirectionalLight(0x3bcfff, 0.7);
      cyan.position.set(-5, 4, -5);
      add(cyan);
      const floorGeom = new THREE.PlaneGeometry(60, 60);
      const floorTex = makeNeonGridTexture();
      const floorMat = new THREE.MeshBasicMaterial({ map: floorTex, transparent: true });
      const floor = new THREE.Mesh(floorGeom, floorMat);
      floor.rotation.x = -Math.PI / 2;
      floor.position.y = -2.5;
      add(floor);
    }
  }

  _teardownPlayground() {
    for (const obj of this._playgroundObjects) {
      this.scene.remove(obj);
      if (obj.geometry) obj.geometry.dispose();
      if (obj.material) {
        if (obj.material.map) obj.material.map.dispose();
        obj.material.dispose();
      }
    }
    this._playgroundObjects = [];
    if (this.scene.background && this.scene.background.isTexture) {
      this.scene.background.dispose();
    }
    this.scene.background = null;
    this.scene.fog = null;
  }

  setMark(stickerId, mark) {
    const sMesh = this.stickerMeshes[stickerId];
    const old = this.markMeshes[stickerId];
    if (old) {
      sMesh.remove(old);
      old.material.map?.dispose();
      old.material.dispose();
      old.geometry.dispose();
      this.markMeshes[stickerId] = null;
    }
    if (!mark) return;
    const tex = makeMarkTexture(mark);
    const mat = new THREE.MeshBasicMaterial({
      map: tex,
      transparent: true,
      depthWrite: false,
    });
    const geom = new THREE.PlaneGeometry(STICKER_SIZE * 0.85, STICKER_SIZE * 0.85);
    const mesh = new THREE.Mesh(geom, mat);
    mesh.position.set(0, 0, MARK_OFFSET);
    mesh.userData.stickerId = stickerId;
    sMesh.add(mesh);
    this.markMeshes[stickerId] = mesh;
  }

  raycastSticker(clientX, clientY) {
    const rect = this.canvas.getBoundingClientRect();
    const ndc = new THREE.Vector2(
      ((clientX - rect.left) / rect.width) * 2 - 1,
      -((clientY - rect.top) / rect.height) * 2 + 1,
    );
    const ray = new THREE.Raycaster();
    ray.setFromCamera(ndc, this.camera);
    const hits = ray.intersectObjects(this.cubieMeshes, true);
    if (hits.length === 0) return null;
    const obj = hits[0].object;
    if (!obj.userData || obj.userData.stickerId === undefined) return null;
    const id = obj.userData.stickerId;
    if (!this.logic.isStickerVisible(this.logic.stickers[id])) return null;
    return id;
  }

  animateFaceTurn(axis, angle, affectedCubieIds) {
    return new Promise(resolve => {
      this.hideMovePreview();
      this.animating = true;
      this.controls.enabled = false;
      const group = new THREE.Group();
      this.scene.add(group);
      for (const id of affectedCubieIds) {
        group.attach(this.cubieMeshes[id]);
      }
      const axisN = axis.clone().normalize();
      const duration = 280;
      const start = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        group.setRotationFromAxisAngle(axisN, angle * e);
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          group.setRotationFromAxisAngle(axisN, angle);
          for (const id of affectedCubieIds) {
            this.scene.attach(this.cubieMeshes[id]);
          }
          this.scene.remove(group);
          for (const id of affectedCubieIds) {
            const m = this.cubieMeshes[id];
            const lc = this.logic.cubies[id];
            m.position.copy(lc.position);
            m.quaternion.copy(lc.quaternion);
          }
          this.animating = false;
          this.controls.enabled = true;
          resolve();
        }
      };
      tick();
    });
  }

  resetVisuals() {
    for (const cubie of this.logic.cubies) {
      const m = this.cubieMeshes[cubie.id];
      m.position.copy(cubie.position);
      m.quaternion.copy(cubie.quaternion);
    }
    for (let i = 0; i < this.markMeshes.length; i++) {
      if (this.markMeshes[i]) this.setMark(i, null);
    }
  }

  highlightWinningLines(lines) {
    this.clearWinHighlight();
    if (!lines || lines.length === 0) return;
    const stickerSaves = [];
    const seen = new Set();
    const lineGroup = new THREE.Group();

    for (const line of lines) {
      for (const sid of line.stickerIds) {
        if (seen.has(sid)) continue;
        seen.add(sid);
        const mesh = this.stickerMeshes[sid];
        stickerSaves.push({
          material: mesh.material,
          prevColor: mesh.material.emissive.getHex(),
          prevIntensity: mesh.material.emissiveIntensity,
        });
        mesh.material.emissive.setHex(0xffe070);
        mesh.material.emissiveIntensity = 1.4;
      }

      const p0 = new THREE.Vector3();
      const p2 = new THREE.Vector3();
      this.stickerMeshes[line.stickerIds[0]].getWorldPosition(p0);
      this.stickerMeshes[line.stickerIds[2]].getWorldPosition(p2);

      const axis = FACE_AXIS[line.face].clone();
      const liftedP0 = p0.clone().add(axis.clone().multiplyScalar(0.08));
      const liftedP2 = p2.clone().add(axis.clone().multiplyScalar(0.08));

      const dir = liftedP2.clone().sub(liftedP0);
      const length = dir.length();
      dir.normalize();
      const midpoint = liftedP0.clone().add(liftedP2).multiplyScalar(0.5);

      const lineGeom = new THREE.CylinderGeometry(0.055, 0.055, length, 16);
      const lineMat = new THREE.MeshBasicMaterial({ color: 0xff2828 });
      const lineMesh = new THREE.Mesh(lineGeom, lineMat);
      lineMesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir);
      lineMesh.position.copy(midpoint);
      lineMesh.renderOrder = 3;
      lineGroup.add(lineMesh);

      const capGeom = new THREE.SphereGeometry(0.06, 16, 12);
      const cap0 = new THREE.Mesh(capGeom, lineMat);
      cap0.position.copy(liftedP0);
      const cap1 = new THREE.Mesh(capGeom, lineMat);
      cap1.position.copy(liftedP2);
      lineGroup.add(cap0);
      lineGroup.add(cap1);
    }

    this.scene.add(lineGroup);
    this._winHighlight = { stickerSaves, lineGroup };
  }

  presentWinningFace(face) {
    return new Promise(resolve => {
      const camDir = this.camera.position.clone().normalize();
      const fromVec = FACE_AXIS[face].clone();
      const targetRot = new THREE.Quaternion().setFromUnitVectors(fromVec, camDir);

      if (Math.abs(targetRot.w - 1) < 1e-6 && targetRot.x === 0 && targetRot.y === 0 && targetRot.z === 0) {
        resolve();
        return;
      }

      this.controls.enabled = false;
      const group = new THREE.Group();
      this.scene.add(group);
      for (const cubie of this.logic.cubies) {
        group.attach(this.cubieMeshes[cubie.id]);
      }
      if (this._winHighlight) {
        group.attach(this._winHighlight.lineGroup);
      }

      const startQ = group.quaternion.clone();
      const duration = 900;
      const start = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - start) / duration);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        group.quaternion.copy(startQ).slerp(targetRot, e);
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          group.quaternion.copy(targetRot);
          for (const cubie of this.logic.cubies) {
            this.scene.attach(this.cubieMeshes[cubie.id]);
          }
          if (this._winHighlight) {
            this.scene.attach(this._winHighlight.lineGroup);
          }
          this.scene.remove(group);
          this.controls.enabled = true;
          resolve();
        }
      };
      tick();
    });
  }

  clearWinHighlight() {
    if (!this._winHighlight) return;
    for (const s of this._winHighlight.stickerSaves) {
      s.material.emissive.setHex(s.prevColor);
      s.material.emissiveIntensity = s.prevIntensity;
    }
    this.scene.remove(this._winHighlight.lineGroup);
    const disposed = new Set();
    this._winHighlight.lineGroup.traverse(obj => {
      if (obj.geometry && !disposed.has(obj.geometry)) {
        obj.geometry.dispose();
        disposed.add(obj.geometry);
      }
      if (obj.material && !disposed.has(obj.material)) {
        obj.material.dispose();
        disposed.add(obj.material);
      }
    });
    this._winHighlight = null;
  }

  showMovePreview(move) {
    if (this.animating) return;
    if (this._previewMove === move) return;
    const face = move[0];
    if (!FACE_AXIS[face]) return;
    const prime = move.endsWith("'");
    this.hideMovePreview();
    this._applyFaceGlow(face);
    const arrows = this._buildTangentArrows(face, prime);
    this.scene.add(arrows);
    this._previewGroup = arrows;
    this._previewMove = move;
  }

  hideMovePreview() {
    if (this._previewHighlight) {
      for (const s of this._previewHighlight.stickerSaves) {
        s.material.emissive.setHex(s.prevColor);
        s.material.emissiveIntensity = s.prevIntensity;
      }
      this._previewHighlight = null;
    }
    if (!this._previewGroup) {
      this._previewMove = null;
      return;
    }
    this.scene.remove(this._previewGroup);
    const disposed = new Set();
    this._previewGroup.traverse(obj => {
      if (obj.geometry && !disposed.has(obj.geometry)) {
        obj.geometry.dispose();
        disposed.add(obj.geometry);
      }
      if (obj.material && !disposed.has(obj.material)) {
        obj.material.dispose();
        disposed.add(obj.material);
      }
    });
    this._previewGroup = null;
    this._previewMove = null;
  }

  _applyFaceGlow(face) {
    const axis = FACE_AXIS[face];
    const axisKey = axis.x !== 0 ? 'x' : axis.y !== 0 ? 'y' : 'z';
    const axisSign = axis[axisKey];
    const stickerSaves = [];
    for (const sticker of this.logic.stickers) {
      const cubie = this.logic.cubies[sticker.cubieId];
      if (cubie.position[axisKey] !== axisSign) continue;
      const n = sticker.localNormal.clone().applyQuaternion(cubie.quaternion);
      n.set(Math.round(n.x), Math.round(n.y), Math.round(n.z));
      if (n.x !== axis.x || n.y !== axis.y || n.z !== axis.z) continue;
      const mesh = this.stickerMeshes[sticker.id];
      stickerSaves.push({
        material: mesh.material,
        prevColor: mesh.material.emissive.getHex(),
        prevIntensity: mesh.material.emissiveIntensity,
      });
      mesh.material.emissive.setHex(0xffe07a);
      mesh.material.emissiveIntensity = 1.3;
    }
    this._previewHighlight = { stickerSaves };
  }

  _buildTangentArrows(face, prime) {
    const n = FACE_AXIS[face];
    const center = n.clone();
    const sign = prime ? 1 : -1;

    const SHAFT_LEN = 0.55;
    const TIP_LEN = 0.22;
    const TOTAL_LEN = SHAFT_LEN + TIP_LEN;

    const group = new THREE.Group();
    const mat = new THREE.MeshBasicMaterial({ color: 0xffd24a });
    const shaftGeom = new THREE.CylinderGeometry(0.045, 0.045, SHAFT_LEN, 10);
    const tipGeom = new THREE.ConeGeometry(0.13, TIP_LEN, 16);

    const unitVectors = [
      new THREE.Vector3(1, 0, 0), new THREE.Vector3(-1, 0, 0),
      new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, -1, 0),
      new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 0, -1),
    ];

    for (const e of unitVectors) {
      if (Math.abs(e.dot(n)) > 0.5) continue;

      const edgeMidpoint = center.clone().add(e).add(n.clone().multiplyScalar(0.55));
      const tangent = n.clone().multiplyScalar(sign).cross(e).normalize();

      const arrow = new THREE.Group();
      const shaft = new THREE.Mesh(shaftGeom, mat);
      shaft.position.y = SHAFT_LEN / 2 - TOTAL_LEN / 2;
      arrow.add(shaft);
      const tip = new THREE.Mesh(tipGeom, mat);
      tip.position.y = SHAFT_LEN + TIP_LEN / 2 - TOTAL_LEN / 2;
      arrow.add(tip);

      arrow.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), tangent);
      arrow.position.copy(edgeMidpoint);
      group.add(arrow);
    }

    group.renderOrder = 2;
    return group;
  }

  startConfetti() {
    this._confetti.start();
  }

  stopConfetti() {
    this._confetti.stop();
  }

  snapshotCamera() {
    return {
      pos: this.camera.position.clone(),
      target: this.controls.target.clone(),
    };
  }

  restoreCamera(snap, animate = false) {
    if (animate) return this.animateCameraTo(snap.pos, 700, snap.target);
    this.camera.position.copy(snap.pos);
    this.controls.target.copy(snap.target);
    this.camera.lookAt(snap.target);
    this.controls.update();
    return Promise.resolve();
  }

  cameraPositionForFace(face) {
    const axis = FACE_AXIS[face].clone();
    const distance = this.camera.position.length();
    return axis.multiplyScalar(distance);
  }

  animateCameraTo(targetPos, duration = 800, targetLookAt = null) {
    return new Promise(resolve => {
      this.controls.enabled = false;
      const startPos = this.camera.position.clone();
      const lookAt = targetLookAt ? targetLookAt.clone() : this.controls.target.clone();
      const t0 = performance.now();
      const tick = () => {
        const t = Math.min(1, (performance.now() - t0) / duration);
        const e = t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2;
        this.camera.position.lerpVectors(startPos, targetPos, e);
        this.camera.lookAt(lookAt);
        if (t < 1) {
          requestAnimationFrame(tick);
        } else {
          this.camera.position.copy(targetPos);
          this.camera.lookAt(lookAt);
          this.controls.target.copy(lookAt);
          this.controls.update();
          this.controls.enabled = true;
          resolve();
        }
      };
      tick();
    });
  }

  shakeCube() {
    if (this._shaking || this.animating) return;
    this._shaking = true;
    const cubies = this.logic.cubies.map(c => this.cubieMeshes[c.id]);
    const orig = cubies.map(m => m.position.clone());
    const duration = 550;
    const start = performance.now();
    const tmp = new THREE.Vector3();
    const tick = () => {
      const elapsed = performance.now() - start;
      const t = elapsed / duration;
      if (t >= 1) {
        for (let i = 0; i < cubies.length; i++) cubies[i].position.copy(orig[i]);
        this._shaking = false;
        return;
      }
      const decay = 1 - t;
      const ampX = 0.07 * decay;
      const ampY = 0.04 * decay;
      const phaseX = elapsed * 0.06;
      const phaseY = elapsed * 0.045;
      tmp.set(Math.sin(phaseX) * ampX, Math.sin(phaseY) * ampY, 0);
      for (let i = 0; i < cubies.length; i++) cubies[i].position.copy(orig[i]).add(tmp);
      requestAnimationFrame(tick);
    };
    tick();
  }

  _resize() {
    const w = this.canvas.clientWidth;
    const h = this.canvas.clientHeight;
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
  }

  _tick() {
    requestAnimationFrame(() => this._tick());
    const now = performance.now();
    const dt = Math.min(0.1, (now - this._lastTickTime) / 1000);
    this._lastTickTime = now;
    this.controls.update();
    this._confetti.update(dt);
    this.renderer.render(this.scene, this.camera);
  }
}

class Confetti {
  constructor(scene) {
    this.scene = scene;
    this.group = new THREE.Group();
    this.particles = [];
    this.colors = [0xff3b6b, 0x3bcfff, 0xffd23b, 0x6bff3b, 0xff8a3b, 0xc23bff];
    this.materials = this.colors.map(c => new THREE.MeshBasicMaterial({
      color: c,
      side: THREE.DoubleSide,
    }));
    this.geometry = new THREE.PlaneGeometry(0.18, 0.26);
    this.phase = null;
    this.phaseStart = 0;
    this.rainTimer = 0;
  }

  start() {
    this.stop();
    this.scene.add(this.group);
    this.phase = 'burst';
    this.phaseStart = performance.now();
    this.rainTimer = 0;
    for (let i = 0; i < 110; i++) this._spawnBurst();
  }

  _spawnBurst() {
    const mat = this.materials[(Math.random() * this.materials.length) | 0];
    const mesh = new THREE.Mesh(this.geometry, mat);
    mesh.position.set(0, 0.5, 0);
    const speed = 5 + Math.random() * 4;
    const theta = Math.random() * Math.PI * 2;
    const phi = Math.acos(2 * Math.random() - 1);
    const sx = Math.sin(phi) * Math.cos(theta);
    const sy = Math.cos(phi);
    const sz = Math.sin(phi) * Math.sin(theta);
    this.particles.push({
      mesh,
      vx: speed * sx,
      vy: speed * sy + 3,
      vz: speed * sz,
      avx: (Math.random() - 0.5) * 14,
      avy: (Math.random() - 0.5) * 14,
      avz: (Math.random() - 0.5) * 14,
    });
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.group.add(mesh);
  }

  _spawnRain() {
    const mat = this.materials[(Math.random() * this.materials.length) | 0];
    const mesh = new THREE.Mesh(this.geometry, mat);
    mesh.position.set(
      (Math.random() - 0.5) * 16,
      9 + Math.random() * 3,
      (Math.random() - 0.5) * 16,
    );
    this.particles.push({
      mesh,
      vx: (Math.random() - 0.5) * 1.2,
      vy: -1.5 - Math.random() * 0.8,
      vz: (Math.random() - 0.5) * 1.2,
      avx: (Math.random() - 0.5) * 5,
      avy: (Math.random() - 0.5) * 5,
      avz: (Math.random() - 0.5) * 5,
    });
    mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
    this.group.add(mesh);
  }

  update(dt) {
    if (this.phase === null) return;
    const now = performance.now();
    const elapsed = (now - this.phaseStart) / 1000;

    if (this.phase === 'burst' && elapsed > 0.7) {
      this.phase = 'rain';
      this.phaseStart = now;
    } else if (this.phase === 'rain' && elapsed > 5.0) {
      this.phase = 'winddown';
      this.phaseStart = now;
    }

    if (this.phase === 'rain') {
      this.rainTimer += dt;
      const interval = 0.045;
      while (this.rainTimer > interval) {
        this.rainTimer -= interval;
        this._spawnRain();
      }
    }

    for (let i = this.particles.length - 1; i >= 0; i--) {
      const p = this.particles[i];
      p.vy -= 9 * dt;
      p.vx *= 0.99;
      p.vz *= 0.99;
      p.mesh.position.x += p.vx * dt;
      p.mesh.position.y += p.vy * dt;
      p.mesh.position.z += p.vz * dt;
      p.mesh.rotation.x += p.avx * dt;
      p.mesh.rotation.y += p.avy * dt;
      p.mesh.rotation.z += p.avz * dt;
      if (p.mesh.position.y < -5) {
        this.group.remove(p.mesh);
        this.particles.splice(i, 1);
      }
    }

    if (this.phase === 'winddown' && this.particles.length === 0) {
      this.stop();
    }
  }

  stop() {
    for (const p of this.particles) this.group.remove(p.mesh);
    this.particles = [];
    if (this.group.parent) this.scene.remove(this.group);
    this.phase = null;
    this.rainTimer = 0;
  }
}

function makeMarkTexture(mark) {
  const size = 192;
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = size;
  const ctx = canvas.getContext('2d');
  ctx.clearRect(0, 0, size, size);
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  if (mark === 'X') {
    ctx.strokeStyle = '#d11d1d';
    ctx.lineWidth = 28;
    const pad = 38;
    ctx.beginPath();
    ctx.moveTo(pad, pad);
    ctx.lineTo(size - pad, size - pad);
    ctx.moveTo(size - pad, pad);
    ctx.lineTo(pad, size - pad);
    ctx.stroke();
  } else if (mark === 'O') {
    ctx.strokeStyle = '#1d4ed8';
    ctx.lineWidth = 26;
    ctx.beginPath();
    ctx.arc(size / 2, size / 2, size / 2 - 32, 0, Math.PI * 2);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(canvas);
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}
