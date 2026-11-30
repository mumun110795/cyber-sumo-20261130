// The floating hex arena and the world around it: rings of glowing hex tiles high above
// a neon city, plus the shrink sequence — once the clock runs out the outer ring glows
// red, shakes, and drops into the abyss, ring by ring.

const THREE = window.THREE;

import { ARENA, SAFE_RADII } from './config.js';

// Axial hex coordinates -> world position (pointy-top hexagons, vertex toward +Z).
export function hexToWorld(q, r, size) {
  return { x: size * Math.sqrt(3) * (q + r / 2), z: size * 1.5 * r };
}

export function hexRing(q, r) {
  return Math.max(Math.abs(q), Math.abs(r), Math.abs(q + r));
}

function makeWindowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 128;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  g.fillStyle = '#05070f';
  g.fillRect(0, 0, 128, 256);
  const lit = ['#7df4ff', '#ff7df2', '#ffd28a', '#cfe8ff', '#8affd1'];
  for (let y = 8; y < 248; y += 12) {
    for (let x = 8; x < 120; x += 12) {
      if (Math.random() < 0.42) {
        g.fillStyle = lit[Math.floor(Math.random() * lit.length)];
        g.globalAlpha = 0.35 + Math.random() * 0.65;
        g.fillRect(x, y, 6, 7);
      }
    }
  }
  g.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(canvas);
  tex.encoding = THREE.sRGBEncoding;
  return tex;
}

function makeGlowDiscTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = 256;
  canvas.height = 256;
  const g = canvas.getContext('2d');
  const grad = g.createRadialGradient(128, 128, 8, 128, 128, 128);
  grad.addColorStop(0, 'rgba(40,140,190,0.55)');
  grad.addColorStop(0.5, 'rgba(30,60,120,0.25)');
  grad.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 256, 256);
  return new THREE.CanvasTexture(canvas);
}

export function createArena(scene) {
  const group = new THREE.Group();
  scene.add(group);

  scene.background = new THREE.Color(0x04050d);
  scene.fog = new THREE.FogExp2(0x05070f, 0.0075);

  // ---- lights: cool hemisphere fill, a shadow-casting key, and two coloured rims ----
  const hemi = new THREE.HemisphereLight(0x8fa8ff, 0x0a0c18, 0.38);
  scene.add(hemi);
  const key = new THREE.DirectionalLight(0xcfe2ff, 0.9);
  key.position.set(9, 18, 7);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.camera.left = -11;
  key.shadow.camera.right = 11;
  key.shadow.camera.top = 11;
  key.shadow.camera.bottom = -11;
  key.shadow.camera.far = 50;
  key.shadow.bias = -0.0006;
  scene.add(key);
  const rimCyan = new THREE.DirectionalLight(0x19f0ff, 0.85);
  rimCyan.position.set(-12, 6, -11);
  scene.add(rimCyan);
  const rimMagenta = new THREE.DirectionalLight(0xff3df0, 0.7);
  rimMagenta.position.set(12, 5, -11);
  scene.add(rimMagenta);

  // ---- hex tiles ----
  const size = ARENA.tileSize;
  const tileGeo = new THREE.CylinderGeometry(size * 0.965, size * 0.9, ARENA.tileHeight, 6);
  const sideMat = new THREE.MeshStandardMaterial({ color: 0x0a0e1a, metalness: 0.7, roughness: 0.45 });
  const edgeMat = new THREE.LineBasicMaterial({ color: 0x19f0ff, transparent: true, opacity: 0.3 });
  const tiles = [];
  for (let q = -ARENA.maxRing; q <= ARENA.maxRing; q++) {
    for (let r = -ARENA.maxRing; r <= ARENA.maxRing; r++) {
      const ring = hexRing(q, r);
      if (ring > ARENA.maxRing) continue;
      const { x, z } = hexToWorld(q, r, size);
      const topMat = new THREE.MeshStandardMaterial({
        color: 0x0a0f1e, metalness: 0.6, roughness: 0.34,
        emissive: 0x0a2e40, emissiveIntensity: 0.45,
      });
      const mesh = new THREE.Mesh(tileGeo, [sideMat, topMat, sideMat]);
      mesh.position.set(x, -ARENA.tileHeight / 2, z);
      mesh.receiveShadow = true;
      const edges = new THREE.LineSegments(new THREE.EdgesGeometry(tileGeo), edgeMat);
      mesh.add(edges);
      group.add(mesh);
      tiles.push({
        mesh, topMat, q, r, ring, baseX: x, baseZ: z,
        state: 'up', timer: 0, fallVel: 0,
      });
    }
  }

  // ---- under-structure: a dark keel and a neon ring so the platform reads as floating tech ----
  const keel = new THREE.Mesh(
    new THREE.CylinderGeometry(2.2, 0.4, 7, 6),
    new THREE.MeshStandardMaterial({ color: 0x0a0e1c, metalness: 0.8, roughness: 0.4 }),
  );
  keel.position.y = -4;
  group.add(keel);
  const glowRing = new THREE.Mesh(
    new THREE.TorusGeometry(8.35, 0.07, 8, 72),
    new THREE.MeshBasicMaterial({ color: 0x19f0ff }),
  );
  glowRing.rotation.x = Math.PI / 2;
  glowRing.position.y = -0.55;
  group.add(glowRing);
  const glowRing2 = new THREE.Mesh(
    new THREE.TorusGeometry(6.4, 0.05, 8, 60),
    new THREE.MeshBasicMaterial({ color: 0xff3df0 }),
  );
  glowRing2.rotation.x = Math.PI / 2;
  glowRing2.position.y = -1.6;
  group.add(glowRing2);

  // ---- the city far below, and a soft glow pooling under the arena ----
  const windowTex = makeWindowTexture();
  const towerGeo = new THREE.BoxGeometry(1, 1, 1);
  const towerMats = [
    new THREE.MeshBasicMaterial({ map: windowTex, color: 0xbdd0ee }),
    new THREE.MeshBasicMaterial({ map: windowTex, color: 0x8fa8d8 }),
    new THREE.MeshBasicMaterial({ map: windowTex, color: 0xd8b8e8 }),
  ];
  const city = new THREE.Group();
  for (let i = 0; i < 110; i++) {
    const angle = Math.random() * Math.PI * 2;
    const dist = 24 + Math.random() * 55;
    const h = 10 + Math.random() * 38;
    const w = 3 + Math.random() * 4.5;
    const tower = new THREE.Mesh(towerGeo, towerMats[i % towerMats.length]);
    tower.scale.set(w, h, w);
    tower.position.set(Math.cos(angle) * dist, -38 + h / 2 + Math.random() * 5, Math.sin(angle) * dist);
    tower.rotation.y = Math.random() * Math.PI;
    city.add(tower);
  }
  group.add(city);

  const disc = new THREE.Mesh(
    new THREE.CircleGeometry(95, 40),
    new THREE.MeshBasicMaterial({ map: makeGlowDiscTexture(), transparent: true, depthWrite: false }),
  );
  disc.rotation.x = -Math.PI / 2;
  disc.position.y = -38;
  group.add(disc);

  // ---- stars ----
  const starCount = 420;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const a = Math.random() * Math.PI * 2;
    const el = Math.random() * Math.PI * 0.55 + 0.08;
    const rad = 210;
    starPos[i * 3] = Math.cos(a) * Math.cos(el) * rad;
    starPos[i * 3 + 1] = Math.sin(el) * rad * 0.6;
    starPos[i * 3 + 2] = Math.sin(a) * Math.cos(el) * rad;
  }
  const starGeo = new THREE.BufferGeometry();
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(starGeo, new THREE.PointsMaterial({
    color: 0xaac4ff, size: 1.6, sizeAttenuation: false, transparent: true, opacity: 0.75, fog: false,
  }));
  group.add(stars);

  // ---- shrink state ----
  let stage = 0;          // rings whose warning has begun (drives the schedule)
  let radiusStage = 0;    // rings fully dropped (drives the safe radius)
  let nextAt = ARENA.shrinkStart;
  let audioRef = null;

  function setTileWarning(tile, on) {
    if (on) {
      tile.topMat.emissive.setHex(0xd40000);
      tile.topMat.emissiveIntensity = 1.5;
    } else {
      tile.topMat.emissive.setHex(0x0a2e40);
      tile.topMat.emissiveIntensity = 0.45;
    }
  }

  const arena = {
    group,
    tiles,
    setAudio(a) { audioRef = a; },
    stage: () => stage,
    safeRadius: () => SAFE_RADII[Math.min(radiusStage, SAFE_RADII.length - 1)],
    reset() {
      stage = 0;
      radiusStage = 0;
      nextAt = ARENA.shrinkStart;
      for (const tile of tiles) {
        tile.state = 'up';
        tile.timer = 0;
        tile.fallVel = 0;
        tile.mesh.visible = true;
        tile.mesh.position.set(tile.baseX, -ARENA.tileHeight / 2, tile.baseZ);
        tile.mesh.rotation.set(0, 0, 0);
        setTileWarning(tile, false);
      }
    },
    // Screenshot staging: instantly remove `dropped` outer rings and set the next one glowing.
    stageShrink(dropped, warnNext) {
      arena.reset();
      for (let s = 0; s < dropped; s++) {
        const ring = ARENA.maxRing - s;
        for (const tile of tiles) {
          if (tile.ring === ring) {
            tile.state = 'gone';
            tile.mesh.visible = false;
          }
        }
        stage++;
        radiusStage++;
      }
      if (warnNext) {
        const ring = ARENA.maxRing - dropped;
        for (const tile of tiles) if (tile.ring === ring) setTileWarning(tile, true);
      }
    },
    update(dt, roundTime, fighting) {
      // Advance falling tiles whatever the state, so drops finish cleanly.
      for (const tile of tiles) {
        if (tile.state === 'falling') {
          tile.fallVel += 22 * dt;
          tile.mesh.position.y -= tile.fallVel * dt;
          tile.mesh.rotation.x += dt * 0.7;
          tile.mesh.rotation.z += dt * 0.4;
          if (tile.mesh.position.y < -46) {
            tile.state = 'gone';
            tile.mesh.visible = false;
          }
        } else if (tile.state === 'warning') {
          tile.timer -= dt;
          const j = 0.05;
          tile.mesh.position.x = tile.baseX + (Math.random() - 0.5) * j;
          tile.mesh.position.z = tile.baseZ + (Math.random() - 0.5) * j;
          tile.topMat.emissiveIntensity = 1.35 + Math.sin(performance.now() * 0.03) * 0.35;
          if (tile.timer <= 0) {
            tile.mesh.position.x = tile.baseX;
            tile.mesh.position.z = tile.baseZ;
            tile.state = 'falling';
            tile.fallVel = 0;
            setTileWarning(tile, false);
            radiusStage = Math.max(radiusStage, ARENA.maxRing - tile.ring + 1);
            if (audioRef) audioRef.tileFall();
          }
        }
      }
      if (!fighting) return;
      if (stage < ARENA.maxRing && roundTime >= nextAt) {
        const ring = ARENA.maxRing - stage;
        for (const tile of tiles) {
          if (tile.ring === ring && tile.state === 'up') {
            tile.state = 'warning';
            tile.timer = ARENA.warnTime;
            setTileWarning(tile, true);
          }
        }
        stage++;
        nextAt += ARENA.shrinkInterval;
        if (audioRef) audioRef.tileWarn();
      }
    },
  };
  return arena;
}
