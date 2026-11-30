// Juice: a pooled particle system for collision bursts, energy trail ribbons that pour
// off dashing mechs, an impact flash light, camera shake, hit-stop freeze frames and
// the slow-motion clock used for ring-outs.

const THREE = window.THREE;

const MAX_PARTICLES = 1000;

export function createEffects(scene) {
  // ---- particle pool ----
  const positions = new Float32Array(MAX_PARTICLES * 3);
  const colors = new Float32Array(MAX_PARTICLES * 3);
  const vel = new Float32Array(MAX_PARTICLES * 3);
  const life = new Float32Array(MAX_PARTICLES);
  const maxLife = new Float32Array(MAX_PARTICLES);
  const grav = new Float32Array(MAX_PARTICLES);
  for (let i = 0; i < MAX_PARTICLES; i++) positions[i * 3 + 1] = -999;
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  const points = new THREE.Points(geo, new THREE.PointsMaterial({
    size: 0.13, vertexColors: true, transparent: true, opacity: 0.95,
    blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  points.frustumCulled = false;
  scene.add(points);
  let cursor = 0;
  const tmpColor = new THREE.Color();

  function burst(x, y, z, colorHex, count, speed, opts = {}) {
    tmpColor.setHex(colorHex);
    const up = opts.up ?? 0.45;
    const spread = opts.spread ?? 1;
    const lf = opts.life ?? 0.55;
    for (let n = 0; n < count; n++) {
      const i = cursor;
      cursor = (cursor + 1) % MAX_PARTICLES;
      positions[i * 3] = x;
      positions[i * 3 + 1] = y;
      positions[i * 3 + 2] = z;
      const a = Math.random() * Math.PI * 2;
      const e = (Math.random() - 0.5) * 2 * spread;
      const sp = speed * (0.35 + Math.random() * 0.85);
      vel[i * 3] = Math.cos(a) * Math.cos(e) * sp;
      vel[i * 3 + 1] = Math.abs(Math.sin(e)) * sp * up + speed * 0.22 * Math.random();
      vel[i * 3 + 2] = Math.sin(a) * Math.cos(e) * sp;
      const shade = 0.65 + Math.random() * 0.6;
      colors[i * 3] = Math.min(1, tmpColor.r * shade + 0.25);
      colors[i * 3 + 1] = Math.min(1, tmpColor.g * shade + 0.25);
      colors[i * 3 + 2] = Math.min(1, tmpColor.b * shade + 0.25);
      life[i] = maxLife[i] = lf * (0.6 + Math.random() * 0.7);
      grav[i] = opts.gravity ?? -4.5;
    }
  }

  // ---- impact flash light ----
  const flash = new THREE.PointLight(0xffffff, 0, 9);
  scene.add(flash);
  let flashT = 0;
  function impactFlash(x, y, z, colorHex, strength = 2.6) {
    flash.position.set(x, y, z);
    flash.color.setHex(colorHex);
    flash.intensity = strength;
    flashT = 0.09;
  }

  // ---- trail ribbons: a vertical energy band strung through a mech's recent positions ----
  const TRAIL_POINTS = 20;
  function createTrail(colorHex) {
    const g = new THREE.BufferGeometry();
    const pos = new Float32Array(TRAIL_POINTS * 2 * 3);
    const col = new Float32Array(TRAIL_POINTS * 2 * 3);
    const idx = [];
    for (let i = 0; i < TRAIL_POINTS - 1; i++) {
      const a = i * 2;
      idx.push(a, a + 1, a + 2, a + 1, a + 3, a + 2);
    }
    g.setIndex(idx);
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
    g.setAttribute('color', new THREE.BufferAttribute(col, 3));
    const mesh = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
      vertexColors: true, transparent: true, opacity: 0.55,
      blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
    }));
    mesh.frustumCulled = false;
    scene.add(mesh);
    const c = new THREE.Color(colorHex);
    return { mesh, pos, col, color: c, history: [] };
  }

  function trailPush(trail, x, y, z, active) {
    if (active) {
      trail.history.unshift({ x, y, z });
      if (trail.history.length > TRAIL_POINTS) trail.history.pop();
    } else if (trail.history.length > 0) {
      trail.history.pop();
    }
    const n = trail.history.length;
    for (let i = 0; i < TRAIL_POINTS; i++) {
      const p = trail.history[Math.min(i, Math.max(0, n - 1))] || { x, y, z };
      const fade = n <= 1 ? 0 : Math.pow(1 - i / (TRAIL_POINTS - 1), 1.6);
      const halfH = 0.55 * fade + 0.001;
      trail.pos[i * 6] = p.x;
      trail.pos[i * 6 + 1] = p.y - halfH;
      trail.pos[i * 6 + 2] = p.z;
      trail.pos[i * 6 + 3] = p.x;
      trail.pos[i * 6 + 4] = p.y + halfH;
      trail.pos[i * 6 + 5] = p.z;
      trail.col[i * 6] = trail.color.r * fade;
      trail.col[i * 6 + 1] = trail.color.g * fade;
      trail.col[i * 6 + 2] = trail.color.b * fade;
      trail.col[i * 6 + 3] = trail.color.r * fade * 0.4;
      trail.col[i * 6 + 4] = trail.color.g * fade * 0.4;
      trail.col[i * 6 + 5] = trail.color.b * fade * 0.4;
    }
    trail.mesh.geometry.attributes.position.needsUpdate = true;
    trail.mesh.geometry.attributes.color.needsUpdate = true;
    trail.mesh.visible = n > 1;
  }

  // ---- shake, hit-stop, slow-motion ----
  let shakeAmp = 0;
  let freezeT = 0;
  let slowT = 0;
  let slowScale = 1;

  return {
    burst,
    impactFlash,
    createTrail,
    trailPush,
    shake(amount) { shakeAmp = Math.max(shakeAmp, amount); },
    shakeOffset() {
      if (shakeAmp < 0.003) return { x: 0, y: 0, z: 0 };
      return {
        x: (Math.random() - 0.5) * 2 * shakeAmp,
        y: (Math.random() - 0.5) * 2 * shakeAmp,
        z: (Math.random() - 0.5) * 2 * shakeAmp,
      };
    },
    freeze(seconds) { freezeT = Math.max(freezeT, seconds); },
    slowmo(scale, seconds) { slowScale = scale; slowT = Math.max(slowT, seconds); },
    timeScale() {
      if (freezeT > 0) return 0;
      if (slowT > 0) return slowScale;
      return 1;
    },
    update(dt) {
      // Particles always advance on the effects clock the caller passes in.
      for (let i = 0; i < MAX_PARTICLES; i++) {
        if (life[i] <= 0) continue;
        life[i] -= dt;
        if (life[i] <= 0) {
          positions[i * 3 + 1] = -999;
          continue;
        }
        vel[i * 3 + 1] += grav[i] * dt;
        positions[i * 3] += vel[i * 3] * dt;
        positions[i * 3 + 1] += vel[i * 3 + 1] * dt;
        positions[i * 3 + 2] += vel[i * 3 + 2] * dt;
        const fade = life[i] / maxLife[i];
        colors[i * 3] *= 0.92 + fade * 0.08;
        colors[i * 3 + 1] *= 0.92 + fade * 0.08;
        colors[i * 3 + 2] *= 0.92 + fade * 0.08;
      }
      geo.attributes.position.needsUpdate = true;
      geo.attributes.color.needsUpdate = true;
      if (flashT > 0) {
        flashT -= dt;
        if (flashT <= 0) flash.intensity = 0;
      }
      shakeAmp *= Math.exp(-9 * dt);
    },
    // Real-time clock housekeeping for hit-stop / slow-mo (call with unscaled dt).
    updateClock(realDt) {
      if (freezeT > 0) freezeT -= realDt;
      if (slowT > 0) slowT -= realDt;
    },
  };
}
