// CYBER SUMO: NEON RING — boot and the one loop. Owns the renderer, the match state
// machine (select -> round intro -> fight -> ring-out -> match end), the dynamic 3/4
// camera that frames both mechs, and the AI bot that drives player 2 in 1P mode.
//
// ?shot=title|slam|parry|ringout stages a screenshot scene instead of running the game.

const THREE = window.THREE;

import { CLASS_ORDER, EDGE_SLACK, PLAYER_COLORS, TIMING, WINS_NEEDED } from './config.js';
import { createInput } from './input.js';
import { createAudio } from './audio.js';
import { createArena } from './arena.js';
import { createMech, poseMech } from './mechs.js';
import { createEffects } from './effects.js';
import { createUI } from './ui.js';
import { createFighterState, resetFighter, separateFighters, startFall, updateFighter } from './combat.js';
import { stageShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');

// ---------- renderer / scene ----------
const renderer = new THREE.WebGLRenderer({ canvas: document.getElementById('game'), antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.outputEncoding = THREE.sRGBEncoding;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(46, window.innerWidth / window.innerHeight, 0.1, 600);
camera.position.set(10, 7, 13);

window.addEventListener('resize', () => {
  camera.aspect = window.innerWidth / window.innerHeight;
  camera.updateProjectionMatrix();
  renderer.setSize(window.innerWidth, window.innerHeight);
});

// ---------- world ----------
const ui = createUI();
const audio = createAudio();
const input = createInput();
const arena = createArena(scene);
arena.setAudio(audio);
const fx = createEffects(scene);

const game = {
  state: 'select',        // select | intro | fight | ringout | roundEnd | matchEnd
  stateT: 0,
  players: [],
  classes: ['VORTEX', 'VORTEX'],
  round: 1,
  roundTime: 0,
  matchTime: 0,
  loser: null,
  winner: null,
  sel: { mode: '2P', highlight: [0, 0], locked: [false, false] },
  camPos: new THREE.Vector3(10, 7, 13),
  camLook: new THREE.Vector3(0, 0.8, 0),
  shotMode: !!shotName,
  time: 0,
};
const combatGame = { fx, audio, ui };   // the slice of the world combat.js resolves attacks against

// ---------- fighters ----------
function despawnFighters() {
  for (const f of game.players) {
    if (f.mech) scene.remove(f.mech.group);
    if (f.trail) scene.remove(f.trail.mesh);
  }
  game.players = [];
}

function spawnFighters(classA, classB) {
  despawnFighters();
  const ids = [classA, classB];
  for (let idx = 0; idx < 2; idx++) {
    const f = createFighterState(idx, ids[idx]);
    f.mech = createMech(idx, ids[idx]);
    f.trail = fx.createTrail(PLAYER_COLORS[idx]);
    scene.add(f.mech.group);
    resetFighter(f, idx === 0 ? -3.1 : 3.1, 0);
    game.players.push(f);
    ui.setClassLine(idx, ids[idx]);
  }
  game.classes = ids;
  return game.players;
}

function spawnDisplay() {
  const [p1, p2] = spawnFighters(CLASS_ORDER[game.sel.highlight[0]], CLASS_ORDER[game.sel.highlight[1]]);
  p1.x = -2.7; p1.z = 0.55;
  p2.x = 2.7; p2.z = -0.55;
  p1.facing = Math.atan2(p2.x - p1.x, p2.z - p1.z);
  p2.facing = Math.atan2(p1.x - p2.x, p1.z - p2.z);
}

function syncMech(f) {
  f.mech.group.position.set(f.x, f.y, f.z);
  f.mech.group.rotation.y = f.facing;
  if (f.state === 'falling') {
    f.mech.group.rotation.x = -f.tumble * 0.65;
    f.mech.group.rotation.z = f.tumble * 0.38;
  } else {
    f.mech.group.rotation.x = 0;
    f.mech.group.rotation.z = 0;
  }
  poseMech(f.mech, f, game.time);
}

// ---------- match flow ----------
function startMatch() {
  spawnFighters(game.classes[0], game.classes[1]);
  game.matchTime = 0;
  game.round = 1;
  ui.hideReport();
  ui.showSelect(false);
  ui.showHUD(true);
  startRound();
}

function startRound() {
  arena.reset();
  const [p1, p2] = game.players;
  resetFighter(p1, -3.1, 0);
  resetFighter(p2, 3.1, 0);
  game.roundTime = 0;
  ui.setRound(game.round);
  ui.setTimer(0);
  ui.setOverheat(0, 0);
  ui.setOverheat(1, 0);
  ui.setScore(0, p1.score);
  ui.setScore(1, p2.score);
  game.state = 'intro';
  game.stateT = 0;
  ui.banner(`ROUND ${game.round}`, game.round === 1 ? 'FIRST TO 3 TAKES THE MATCH' : '', 950);
  audio.bell();
}

function beginRingOut(loser) {
  const winner = game.players[1 - loser.idx];
  startFall(loser);
  game.loser = loser;
  game.winner = winner;
  game.state = 'ringout';
  game.stateT = 0;
  fx.slowmo(TIMING.ringOutSlowmo, TIMING.ringOutSeconds);
  fx.shake(0.12);
  audio.ringOut();
  ui.banner('RING OUT!', '', 0);
}

function concludeRingOut() {
  const winner = game.winner;
  winner.score++;
  winner.record.ringOuts++;
  ui.setScore(winner.idx, winner.score);
  ui.hideBanner();
  if (winner.score >= WINS_NEEDED) {
    game.state = 'matchEnd';
    game.stateT = 0;
    const [a, b] = game.players;
    ui.showReport({
      winner: winner.idx,
      classes: game.classes,
      scores: [a.score, b.score],
      hits: [a.record.hits, b.record.hits],
      maxOverheat: [a.record.maxOverheat, b.record.maxOverheat],
      ringOuts: [a.record.ringOuts, b.record.ringOuts],
      time: game.matchTime,
    });
  } else {
    game.state = 'roundEnd';
    game.stateT = 0;
  }
}

function backToSelect() {
  game.state = 'select';
  game.sel.locked = [false, false];
  ui.hideReport();
  ui.showHUD(false);
  ui.showSelect(true);
  ui.updateSelect(game.sel);
  spawnDisplay();
}

// ---------- input ----------
const ZERO_INPUT = { moveX: 0, moveZ: 0, jab: false, slam: false, shield: false };

function keyboardInput(idx) {
  const ax = input.axes(idx);
  const fxv = game.camLook.x - camera.position.x;
  const fzv = game.camLook.z - camera.position.z;
  const fl = Math.hypot(fxv, fzv) || 1;
  const fX = fxv / fl;
  const fZ = fzv / fl;
  const rX = -fZ;
  const rZ = fX;
  let mx = rX * ax.x + fX * ax.f;
  let mz = rZ * ax.x + fZ * ax.f;
  const l = Math.hypot(mx, mz);
  if (l > 1) { mx /= l; mz /= l; }
  return {
    moveX: mx, moveZ: mz,
    jab: input.jabPressed(idx),
    slam: input.slamPressed(idx),
    shield: input.shieldHeld(idx),
  };
}

// ---------- the AI bot: competent, beatable, edge-aware ----------
const bot = { thinkT: 0, shieldT: 0, shield: false };
function botInput(f, foe, dt) {
  bot.thinkT -= dt;
  if (bot.shieldT > 0) bot.shieldT -= dt;
  else bot.shield = false;

  const myDist = Math.hypot(f.x, f.z);
  const safe = arena.safeRadius();
  const foeDist = Math.hypot(foe.x - f.x, foe.z - f.z);
  let destX = foe.x;
  let destZ = foe.z;
  let roam = 1;
  if (myDist > safe * 0.68 || f.overheat > 78) {
    destX = 0; destZ = 0;                       // too close to the edge: back to centre
  } else if (foeDist < 2.1) {
    roam = 0.25;                                // in range: hover and pick shots
  }
  let mx = destX - f.x;
  let mz = destZ - f.z;
  const ml = Math.hypot(mx, mz) || 1;
  mx = (mx / ml) * roam;
  mz = (mz / ml) * roam;

  let jab = false;
  let slam = false;
  if (bot.thinkT <= 0) {
    bot.thinkT = 0.12 + Math.random() * 0.12;
    const r = Math.random();
    if (foeDist < 2.0) {
      if (r < 0.5) jab = true;
      else if (r < 0.66) slam = true;
    } else if (foeDist < 3.6 && r < 0.3) {
      jab = true;                               // dash in
    }
    if ((foe.state === 'charge' && foeDist < 2.7 && Math.random() < 0.8) ||
        (foe.state === 'slam' && foeDist < 2.4 && Math.random() < 0.4)) {
      bot.shield = true;
      bot.shieldT = 0.22 + Math.random() * 0.25;
    }
  }
  return { moveX: mx, moveZ: mz, jab, slam, shield: bot.shield };
}

// ---------- select screen ----------
function refreshSelect() {
  const ready = ui.updateSelect(game.sel);
  return ready;
}

function selectInput() {
  const sel = game.sel;
  let dirty = false;
  if (input.hit('Digit1') && sel.mode !== '2P') { sel.mode = '2P'; sel.locked[1] = false; dirty = true; audio.uiClick(); }
  if (input.hit('Digit2') && sel.mode !== 'AI') { sel.mode = 'AI'; sel.locked[1] = false; dirty = true; audio.uiClick(); }
  if (input.hit('Tab')) { sel.mode = sel.mode === '2P' ? 'AI' : '2P'; sel.locked[1] = false; dirty = true; audio.uiClick(); }

  const humans = sel.mode === 'AI' ? [0] : [0, 1];
  for (const p of humans) {
    if (sel.locked[p]) continue;
    if (input.menuLeft(p)) {
      sel.highlight[p] = (sel.highlight[p] + CLASS_ORDER.length - 1) % CLASS_ORDER.length;
      dirty = true; audio.uiClick(); spawnDisplay();
    }
    if (input.menuRight(p)) {
      sel.highlight[p] = (sel.highlight[p] + 1) % CLASS_ORDER.length;
      dirty = true; audio.uiClick(); spawnDisplay();
    }
    if (input.menuConfirm(p)) {
      sel.locked[p] = true;
      dirty = true; audio.uiLock();
    }
  }
  if (dirty) refreshSelect();
  if (input.startPressed() && refreshSelect()) {
    game.classes = [CLASS_ORDER[sel.highlight[0]], CLASS_ORDER[sel.highlight[1]]];
    audio.uiLock();
    startMatch();
  }
}

ui.els.mode2p.addEventListener('click', () => { game.sel.mode = '2P'; game.sel.locked[1] = false; audio.uiClick(); refreshSelect(); });
ui.els.modeai.addEventListener('click', () => { game.sel.mode = 'AI'; game.sel.locked[1] = false; audio.uiClick(); refreshSelect(); });
for (let p = 0; p < 2; p++) {
  ui.cardEls[p].forEach((el, i) => {
    el.addEventListener('click', () => {
      game.sel.highlight[p] = i;
      game.sel.locked[p] = true;
      audio.uiLock();
      spawnDisplay();
      refreshSelect();
    });
  });
}
ui.els.fightPrompt.addEventListener('click', () => {
  if (refreshSelect()) {
    game.classes = [CLASS_ORDER[game.sel.highlight[0]], CLASS_ORDER[game.sel.highlight[1]]];
    startMatch();
  }
});

// ---------- camera ----------
const camTargetPos = new THREE.Vector3();
const camTargetLook = new THREE.Vector3();
function updateCamera(realDt) {
  const [a, b] = game.players;
  let dist = 14;
  let lookY = 0.8;
  camTargetLook.set(0, lookY, 0);
  if (game.state === 'ringout' && game.loser) {
    const l = game.loser;
    camTargetLook.set(l.x, Math.max(-1.5, l.y + 0.6), l.z);
    dist = 8.5;
    camTargetPos.set(
      camTargetLook.x + 3.4, camTargetLook.y + 3.4, camTargetLook.z + 7.6,
    );
  } else if (a && b) {
    const mx = (a.x + b.x) / 2;
    const mz = (a.z + b.z) / 2;
    const sep = Math.hypot(a.x - b.x, a.z - b.z);
    dist = Math.min(18.5, Math.max(9.5, 8.4 + sep * 0.85));
    camTargetLook.set(mx, lookY, mz);
    const az = game.state === 'select' ? 0.38 + Math.sin(game.time * 0.12) * 0.15 : 0.38;
    camTargetPos.set(
      mx + Math.sin(az) * dist * 0.86,
      dist * 0.5,
      mz + Math.cos(az) * dist * 0.86,
    );
  }
  const kp = 1 - Math.exp(-4.2 * realDt);
  const kl = 1 - Math.exp(-6 * realDt);
  game.camPos.lerp(camTargetPos, kp);
  game.camLook.lerp(camTargetLook, kl);
  const sh = fx.shakeOffset();
  camera.position.set(game.camPos.x + sh.x, game.camPos.y + sh.y, game.camPos.z + sh.z);
  camera.lookAt(game.camLook);
}

// ---------- per-state updates ----------
function updateFight(dt) {
  game.roundTime += dt;
  game.matchTime += dt;
  ui.setTimer(game.roundTime);
  const [p1, p2] = game.players;
  p1.input = keyboardInput(0);
  p2.input = game.sel.mode === 'AI' ? botInput(p2, p1, dt) : keyboardInput(1);
  updateFighter(combatGame, p1, p2, dt);
  updateFighter(combatGame, p2, p1, dt);
  separateFighters(p1, p2);
  arena.update(dt, game.roundTime, true);
  for (const f of game.players) {
    fx.trailPush(f.trail, f.x, 1.05, f.z, f.state === 'jab');
    ui.setOverheat(f.idx, f.overheat);
  }
  for (const f of game.players) {
    if (f.state !== 'falling' && Math.hypot(f.x, f.z) > arena.safeRadius() + EDGE_SLACK) {
      beginRingOut(f);
      break;
    }
  }
}

function updateRingOut(dt, realDt) {
  const [p1, p2] = game.players;
  p1.input = ZERO_INPUT;
  p2.input = ZERO_INPUT;
  updateFighter(combatGame, p1, p2, dt);
  updateFighter(combatGame, p2, p1, dt);
  arena.update(dt, game.roundTime, false);
  game.stateT += realDt;
  if (game.stateT >= TIMING.ringOutSeconds) concludeRingOut();
}

// ---------- boot ----------
spawnDisplay();
refreshSelect();
if (game.shotMode) {
  ui.showSelect(false);
  const shotCtx = {
    game, ui, arena, fx,
    spawn: (a, b) => spawnFighters(a, b),
    camera: (x, y, z, lx, ly, lz) => {
      camera.position.set(x, y, z);
      camera.lookAt(lx, ly, lz);
      game.camPos.set(x, y, z);
      game.camLook.set(lx, ly, lz);
    },
    hud: ({ oh, scores, round, time }) => {
      ui.showHUD(true);
      ui.setOverheat(0, oh[0]);
      ui.setOverheat(1, oh[1]);
      ui.setScore(0, scores[0]);
      ui.setScore(1, scores[1]);
      ui.setRound(round);
      ui.setTimer(time);
    },
  };
  stageShot(shotName, shotCtx);
}

// ---------- the loop ----------
let last = performance.now();
let shotFrames = 0;
function frame(now) {
  requestAnimationFrame(frame);
  const realDt = Math.min(0.05, (now - last) / 1000);
  last = now;
  fx.updateClock(realDt);
  const dt = realDt * fx.timeScale();
  game.time += dt;

  if (game.shotMode) {
    shotFrames++;
    if (shotFrames <= 12) fx.update(1 / 60);
    for (const f of game.players) syncMech(f);
    if (shotFrames === 45) window.__shotReady = true;
    renderer.render(scene, camera);
    return;
  }

  switch (game.state) {
    case 'select':
      selectInput();
      arena.update(dt, 0, false);
      break;
    case 'intro':
      game.stateT += realDt;
      arena.update(dt, 0, false);
      if (game.stateT >= 0.95) {
        ui.banner('FIGHT!', '', 550);
        audio.bell();
        game.state = 'fight';
      }
      break;
    case 'fight':
      updateFight(dt);
      break;
    case 'ringout':
      updateRingOut(dt, realDt);
      break;
    case 'roundEnd':
      game.stateT += realDt;
      arena.update(dt, 0, false);
      if (game.stateT >= 1.25) {
        game.round++;
        startRound();
      }
      break;
    case 'matchEnd':
      arena.update(dt, 0, false);
      if (input.startPressed()) startMatch();
      else if (input.backPressed()) backToSelect();
      break;
  }

  for (const f of game.players) syncMech(f);
  fx.update(dt);
  updateCamera(realDt);
  input.endFrame();
  renderer.render(scene, camera);
}
requestAnimationFrame(frame);
