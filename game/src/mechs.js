// The cyber-sumo fighters: stylised HUMAN wrestlers in futuristic neon gear — one
// shared body builder with per-class builds (TITAN a heavyweight sumo build, VORTEX
// athletic, SPARK slim), warm skin, and outfits that carry the player's colour
// brightly: glowing sash and belt, shoulder guards, wrist guards, leg wraps, a chest
// emblem and a neon headband. poseMech() drives every limb from the fighter's state
// each frame: idle bounce, run lean, jab lunge, charge crouch, overhead slam, shield
// raised, stunned wobble and the falling tumble.

const THREE = window.THREE;

import { CLASSES, PLAYER_COLORS } from './config.js';

function box(w, h, d, mat) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.castShadow = true;
  return m;
}

function limb(r0, r1, len, mat) {
  const geo = new THREE.CylinderGeometry(r0, r1, len, 10);
  geo.translate(0, -len / 2, 0);
  const m = new THREE.Mesh(geo, mat);
  m.castShadow = true;
  return m;
}

export function createMech(playerIdx, classId) {
  const cls = CLASSES[classId];
  const neon = PLAYER_COLORS[playerIdx];
  const s = cls.scale;
  const bulk = cls.bulk;
  const limbBulk = Math.pow(bulk, 0.8);   // TITAN thick-limbed, SPARK slight

  // Warm readable skin, a saturated glowing outfit in the player's colour, and a
  // pure neon trim material for the emblem / headband / stripes.
  const skinMat = new THREE.MeshStandardMaterial({ color: 0xe09a63, roughness: 0.62, metalness: 0.02 });
  const clothMat = new THREE.MeshStandardMaterial({
    color: new THREE.Color(neon).multiplyScalar(0.55),
    emissive: neon, emissiveIntensity: 0.75, roughness: 0.5, metalness: 0.05,
  });
  const neonMat = new THREE.MeshStandardMaterial({
    color: 0x0a0a12, emissive: neon, emissiveIntensity: 1.35, metalness: 0.2, roughness: 0.4,
  });
  const hairMat = new THREE.MeshStandardMaterial({ color: 0x191008, roughness: 0.9, metalness: 0 });
  const darkMat = new THREE.MeshStandardMaterial({ color: 0x241a2e, roughness: 0.6, metalness: 0.1 });

  const group = new THREE.Group();
  const rig = new THREE.Group();       // everything that bobs and leans
  group.add(rig);
  group.scale.setScalar(s);

  // Hover ring under the feet and a pool of coloured light on the tiles; the light
  // sits high and behind so it also rims the fighter's silhouette in his colour.
  const ring = new THREE.Mesh(
    new THREE.TorusGeometry(0.58, 0.035, 8, 36),
    new THREE.MeshBasicMaterial({ color: neon }),
  );
  ring.rotation.x = Math.PI / 2;
  ring.position.y = 0.07;
  group.add(ring);
  const light = new THREE.PointLight(neon, 1.6, 9);
  light.position.set(0, 1.7, -0.55);
  group.add(light);

  // Hips: a sumo mawashi belt in the player's colour with a glowing stripe and a
  // hanging front flap.
  const belt = box(0.64 * bulk, 0.3, 0.48, clothMat);
  belt.position.y = 0.98;
  rig.add(belt);
  const beltStripe = box(0.66 * bulk, 0.06, 0.5, neonMat);
  beltStripe.position.y = 1.07;
  rig.add(beltStripe);
  const flap = box(0.3 * bulk, 0.3, 0.05, clothMat);
  flap.position.set(0, 0.84, 0.25);
  rig.add(flap);
  const knot = box(0.2, 0.16, 0.08, clothMat);
  knot.position.set(0, 1.0, -0.27);
  rig.add(knot);

  // Torso: bare skin chest and belly (bigger with bulk), a bright sash worn
  // diagonally across the chest, and a glowing emblem at its centre.
  const torso = new THREE.Group();
  torso.position.y = 1.13;
  rig.add(torso);
  const chest = box(0.74 * bulk, 0.58, 0.5, skinMat);
  chest.position.y = 0.3;
  torso.add(chest);
  const belly = new THREE.Mesh(
    new THREE.SphereGeometry(0.34 * bulk * (classId === 'TITAN' ? 1.3 : 1), 18, 14), skinMat);
  belly.scale.set(1, 0.85, 0.8);
  belly.position.set(0, 0.08, 0.1);
  belly.castShadow = true;
  torso.add(belly);
  const sash = box(0.82 * bulk, 0.17, 0.54, clothMat);
  sash.position.y = 0.3;
  sash.rotation.z = 0.52;
  torso.add(sash);
  const emblem = new THREE.Mesh(new THREE.CylinderGeometry(classId === 'TITAN' ? 0.14 : 0.11, classId === 'TITAN' ? 0.14 : 0.11, 0.05, 18), neonMat);
  emblem.rotation.x = Math.PI / 2;
  emblem.position.set(0, 0.34, 0.27);
  torso.add(emblem);
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.1, 0.16, 10), skinMat);
  neck.position.y = 0.66;
  torso.add(neck);

  // Head: skin sphere with a dark hair cap and topknot, a glowing headband with
  // cloth tails down the back, and a simple face (eyes + mouth) on the front.
  const head = new THREE.Group();
  head.position.y = 1.86;
  rig.add(head);
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.195, 20, 16), skinMat);
  skull.scale.set(0.94, 1.05, 0.98);
  skull.castShadow = true;
  head.add(skull);
  const hair = new THREE.Mesh(
    new THREE.SphereGeometry(0.205, 20, 12, 0, Math.PI * 2, 0, Math.PI * 0.42), hairMat);
  hair.scale.set(0.96, 1.02, 1);
  hair.position.y = 0.012;
  hair.castShadow = true;
  head.add(hair);
  const topknot = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.055, 0.13, 8), hairMat);
  topknot.position.set(0, 0.22, -0.02);
  head.add(topknot);
  const knotBall = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), hairMat);
  knotBall.position.set(0, 0.29, -0.02);
  head.add(knotBall);
  const band = new THREE.Mesh(new THREE.TorusGeometry(0.198, 0.042, 10, 24), neonMat);
  band.rotation.x = Math.PI / 2;
  band.position.y = 0.045;
  head.add(band);
  const tailLen = classId === 'SPARK' ? 0.5 : 0.32;
  for (const side of [-1, 1]) {
    const tail = box(0.075, tailLen, 0.02, clothMat);
    tail.position.set(side * 0.09, -tailLen / 2, -0.2);
    tail.rotation.x = 0.14;
    head.add(tail);
  }
  for (const side of [-1, 1]) {
    const eye = box(0.03, 0.05, 0.012, hairMat);
    eye.position.set(side * 0.072, -0.005, 0.185);
    head.add(eye);
  }
  const mouth = box(0.07, 0.014, 0.01, hairMat);
  mouth.position.set(0, -0.098, 0.183);
  head.add(mouth);

  // Arms on shoulder pivots, elbows as second pivots: bright shoulder guards,
  // bare skin arms, a glowing wrist guard and a skin fist.
  function makeArm(side) {
    const shoulder = new THREE.Group();
    shoulder.position.set(side * 0.5 * bulk, 1.62, 0);
    rig.add(shoulder);
    const pad = new THREE.Mesh(
      new THREE.SphereGeometry(0.185 * (classId === 'TITAN' ? 1.3 : 1), 14, 10), clothMat);
    pad.scale.set(1, 0.72, 1);
    pad.position.y = 0.04;
    pad.castShadow = true;
    shoulder.add(pad);
    const upper = limb(0.1 * limbBulk, 0.088 * limbBulk, 0.42, skinMat);
    shoulder.add(upper);
    const elbow = new THREE.Group();
    elbow.position.y = -0.42;
    shoulder.add(elbow);
    const fore = limb(0.092 * limbBulk, 0.08 * limbBulk, 0.4, skinMat);
    elbow.add(fore);
    const guard = new THREE.Mesh(
      new THREE.CylinderGeometry(0.115 * limbBulk, 0.115 * limbBulk, 0.13, 12), clothMat);
    guard.position.y = -0.33;
    guard.castShadow = true;
    elbow.add(guard);
    const fist = new THREE.Mesh(
      new THREE.SphereGeometry(classId === 'TITAN' ? 0.185 : 0.15, 12, 10), skinMat);
    fist.position.y = -0.48;
    fist.castShadow = true;
    elbow.add(fist);
    return { shoulder, elbow, fist };
  }
  const armL = makeArm(-1);
  const armR = makeArm(1);

  // Legs on hip pivots: bare skin thighs and shins with bright wrap bands, and
  // dark sandals for feet.
  function makeLeg(side) {
    const hip = new THREE.Group();
    hip.position.set(side * cls.legSpread, 0.9, 0);
    rig.add(hip);
    const thigh = limb(0.13 * limbBulk, 0.108 * limbBulk, 0.4, skinMat);
    hip.add(thigh);
    const shin = new THREE.Group();
    shin.position.y = -0.4;
    hip.add(shin);
    const shinMesh = limb(0.098 * limbBulk, 0.082 * limbBulk, 0.38, skinMat);
    shin.add(shinMesh);
    for (const wy of [-0.1, -0.24]) {
      const wrap = new THREE.Mesh(
        new THREE.CylinderGeometry(0.104 * limbBulk, 0.104 * limbBulk, 0.07, 12), clothMat);
      wrap.position.y = wy;
      wrap.castShadow = true;
      shin.add(wrap);
    }
    const foot = box(0.16, 0.08, 0.3, darkMat);
    foot.position.set(0, -0.44, 0.05);
    shin.add(foot);
    return { hip, shin };
  }
  const legL = makeLeg(-1);
  const legR = makeLeg(1);

  // Energy parry dome: a translucent sphere that snaps on around the fighter.
  const shieldMat = new THREE.MeshBasicMaterial({
    color: neon, transparent: true, opacity: 0, blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide, depthWrite: false,
  });
  const shield = new THREE.Mesh(new THREE.SphereGeometry(0.98, 24, 16), shieldMat);
  shield.position.y = 1.15;
  shield.visible = false;
  group.add(shield);

  // Stun stars orbiting the head.
  const stars = new THREE.Group();
  const starMat = new THREE.MeshBasicMaterial({ color: 0xffd94a });
  for (let i = 0; i < 3; i++) {
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.07), starMat);
    star.userData.angle = (i / 3) * Math.PI * 2;
    stars.add(star);
  }
  stars.position.y = 2.2;
  stars.visible = false;
  group.add(stars);

  const mech = {
    group, rig, torso, head, armL, armR, legL, legR,
    shield, shieldMat, stars, neonMat, ring, classId,
    shieldLevel: 0,
  };
  return mech;
}

const clamp01 = (v) => Math.max(0, Math.min(1, v));

// Drive every limb from the fighter's state. `f` carries state, stateT, total velocity
// (vx, vz), shieldUp and facing; `time` is the scene clock for idle motion.
export function poseMech(mech, f, time) {
  const { rig, torso, head, armL, armR, legL, legR } = mech;
  const speed = Math.hypot(f.vx, f.vz);
  const t = f.stateT;

  // Base hover and lean: the whole rig bobs and tilts into its motion.
  let rigY = Math.sin(time * 2.3 + f.idx * 2.1) * 0.045;
  let leanX = Math.min(0.22, speed * 0.022);
  let leanZ = 0;
  let crouch = 0;

  // Default guard pose.
  let aL = { x: -0.65, z: 0.25, e: -0.5 };
  let aR = { x: -0.65, z: -0.25, e: -0.5 };
  let legs = { l: 0.12, r: -0.12, sl: -0.1, sr: 0.1 };
  let headTilt = 0;

  if (f.state === 'jab') {
    const k = Math.sin(clamp01(t / 0.22) * Math.PI); // out and back
    aR = { x: -0.65 - 0.95 * k, z: -0.1, e: -0.12 * (1 - k) };
    aL = { x: -0.5, z: 0.35, e: -0.6 };
    leanX += 0.18 * k;
    rigY -= 0.03 * k;
  } else if (f.state === 'charge') {
    const k = clamp01(t / 0.4);
    aL = { x: -2.4 * k - 0.4, z: 0.5, e: -0.3 };
    aR = { x: -2.4 * k - 0.4, z: -0.5, e: -0.3 };
    crouch = 0.2 * k;
    leanX += 0.1 * k;
    mech.neonMat.emissiveIntensity = 1.35 + k * 1.4 + Math.sin(time * 40) * 0.3 * k;
  } else if (f.state === 'slam') {
    const k = clamp01(t / 0.16);
    aL = { x: -2.4 + 2.5 * k, z: 0.3, e: -0.2 };
    aR = { x: -2.4 + 2.5 * k, z: -0.3, e: -0.2 };
    crouch = 0.2 - 0.26 * k;
    leanX += 0.3 * k;
    mech.neonMat.emissiveIntensity = 2.0;
  } else if (f.shieldUp) {
    aL = { x: -1.15, z: 0.55, e: -0.9 };
    aR = { x: -1.15, z: -0.55, e: -0.9 };
    crouch = 0.06;
  } else if (f.state === 'stun') {
    const w = Math.sin(time * 26) * 0.1;
    leanZ = w;
    headTilt = Math.sin(time * 17) * 0.16;
    aL = { x: -0.2, z: 0.7, e: -0.15 };
    aR = { x: -0.2, z: -0.7, e: -0.15 };
  } else if (f.state === 'falling') {
    aL = { x: -2.6, z: 0.9, e: -0.4 };
    aR = { x: -2.9, z: -0.9, e: -0.4 };
    legs = { l: 0.7, r: -0.5, sl: -0.6, sr: 0.4 };
  } else if (speed > 0.6) {
    const stride = Math.sin(time * 9) * 0.4;
    legs = { l: stride, r: -stride, sl: Math.max(0, -stride) * 0.7, sr: Math.max(0, stride) * 0.7 };
    aL = { x: -0.65 - stride * 0.3, z: 0.25, e: -0.5 };
    aR = { x: -0.65 + stride * 0.3, z: -0.25, e: -0.5 };
  }

  if (f.state !== 'charge' && f.state !== 'slam') mech.neonMat.emissiveIntensity = 1.35;

  rig.position.y = rigY - crouch;
  rig.rotation.x = leanX;
  rig.rotation.z = leanZ;
  torso.rotation.y = f.state === 'stun' ? Math.sin(time * 13) * 0.1 : 0;
  head.rotation.z = headTilt;
  head.rotation.x = f.state === 'charge' ? 0.25 : 0.05;

  armL.shoulder.rotation.set(aL.x, 0, aL.z);
  armL.elbow.rotation.x = aL.e;
  armR.shoulder.rotation.set(aR.x, 0, aR.z);
  armR.elbow.rotation.x = aR.e;
  legL.hip.rotation.x = legs.l;
  legL.shin.rotation.x = legs.sl;
  legR.hip.rotation.x = legs.r;
  legR.shin.rotation.x = legs.sr;

  // Shield dome fades/scales toward its target; a perfect parry pops it past full size.
  const target = f.shieldUp ? 1 : 0;
  mech.shieldLevel += (target - mech.shieldLevel) * 0.35;
  if (f.parryFlashT > 0) mech.shieldLevel = 1.18;
  mech.shield.visible = mech.shieldLevel > 0.03;
  if (mech.shield.visible) {
    const sc = 0.85 + mech.shieldLevel * 0.2;
    mech.shield.scale.setScalar(sc);
    mech.shieldMat.opacity = 0.2 * Math.min(1, mech.shieldLevel);
  }

  // Stun stars circle the head while stunned (or when a shot stages them).
  mech.stars.visible = f.state === 'stun' || f.starsOn === true;
  if (mech.stars.visible) {
    for (const star of mech.stars.children) {
      const a = star.userData.angle + time * 5.2;
      star.position.set(Math.cos(a) * 0.34, Math.sin(time * 6 + star.userData.angle) * 0.06, Math.sin(a) * 0.34);
      star.rotation.y = a;
    }
  }

  mech.ring.rotation.z = time * 1.4;
}
