// The fight itself: fighter state, planar physics with knockback velocity, the Dash Jab
// and Heavy Slam state machines, and hit resolution — clean hits raise Overheat and
// launch the victim, held shields chip, and a shield raised within the parry window
// turns the attack back on its owner.

import { CLASSES, KNOCKBACK, MECH_RADIUS, OVERHEAT, PLAYER_COLORS, TIMING } from './config.js';
import { nowSec } from './input.js';

export function createFighterState(idx, classId) {
  return {
    idx,
    classId,
    stats: CLASSES[classId],
    mech: null,
    trail: null,
    x: 0, z: 0, y: 0, vy: 0,
    vx: 0, vz: 0,           // total velocity, kept in sync for posing
    moveX: 0, moveZ: 0,     // input-driven velocity
    kbX: 0, kbZ: 0,         // knockback velocity (decays with friction)
    facing: idx === 0 ? Math.PI / 2 : -Math.PI / 2,
    overheat: 0,
    state: 'idle',          // idle | jab | charge | slam | stun | falling
    stateT: 0,
    didHit: false,
    dashCharges: CLASSES[classId].dashCharges,
    dashRegenT: 0,
    shieldUp: false,
    shieldSince: -9,
    parryFlashT: 0,
    tumble: 0,
    score: 0,
    input: { moveX: 0, moveZ: 0, jab: false, slam: false, shield: false },
    record: { hits: 0, maxOverheat: 0, ringOuts: 0 },
  };
}

export function resetFighter(f, x, z) {
  f.x = x;
  f.z = z;
  f.y = 0;
  f.vy = 0;
  f.vx = 0; f.vz = 0;
  f.moveX = 0; f.moveZ = 0;
  f.kbX = 0; f.kbZ = 0;
  f.overheat = 0;
  f.state = 'idle';
  f.stateT = 0;
  f.didHit = false;
  f.dashCharges = f.stats.dashCharges;
  f.dashRegenT = 0;
  f.shieldUp = false;
  f.parryFlashT = 0;
  f.tumble = 0;
  f.facing = f.idx === 0 ? Math.PI / 2 : -Math.PI / 2;
}

function addOverheat(f, amount) {
  f.overheat = Math.min(OVERHEAT.max, f.overheat + amount);
  if (f.overheat > f.record.maxOverheat) f.record.maxOverheat = Math.round(f.overheat);
}

function launch(f, dirX, dirZ, impulse) {
  f.kbX += dirX * impulse;
  f.kbZ += dirZ * impulse;
}

// The knockback a victim takes: base power, grown by the victim's own Overheat,
// divided by the victim's weight.
function knockbackFor(base, attackerPower, victim) {
  return base * attackerPower * (1 + victim.overheat * KNOCKBACK.overheatScale) / victim.stats.weight;
}

function contactPoint(a, d) {
  return { x: (a.x + d.x) / 2, y: 1.15, z: (a.z + d.z) / 2 };
}

// Resolve one connecting attack. kind is 'jab' or 'slam'.
export function resolveAttack(game, attacker, defender, kind) {
  const { fx, audio, ui } = game;
  const isSlam = kind === 'slam';
  const range = isSlam ? TIMING.slamRange : TIMING.jabRange;
  const dist = Math.hypot(defender.x - attacker.x, defender.z - attacker.z);
  if (dist > range || defender.state === 'falling') return false;

  const dirX = (defender.x - attacker.x) / (dist || 1);
  const dirZ = (defender.z - attacker.z) / (dist || 1);
  const at = contactPoint(attacker, defender);
  const atkColor = PLAYER_COLORS[attacker.idx];
  const defColor = PLAYER_COLORS[defender.idx];

  if (defender.shieldUp) {
    const sinceShield = nowSec() - defender.shieldSince;
    if (sinceShield <= TIMING.parryWindow) {
      // PERFECT PARRY: no damage, the attacker eats the stun and the launch.
      defender.parryFlashT = 0.28;
      attacker.state = 'stun';
      attacker.stateT = 0;
      launch(attacker, -dirX, -dirZ, knockbackFor(KNOCKBACK.parryBase, 1, attacker));
      fx.burst(at.x, at.y, at.z, 0xffd94a, 30, 5.5, { life: 0.5 });
      fx.burst(at.x, at.y, at.z, defColor, 18, 4, { life: 0.4 });
      fx.impactFlash(at.x, at.y, at.z, 0xffd94a, 3.4);
      fx.shake(0.1);
      audio.parry(true);
      audio.stun();
      ui.callout('PERFECT PARRY!', defender.idx);
      ui.pulseOverheat(defender.idx);
      return true;
    }
    // Ordinary block: chip Overheat and a nudge, shield spark.
    addOverheat(defender, isSlam ? OVERHEAT.chipSlam : OVERHEAT.chipJab);
    const base = isSlam ? KNOCKBACK.slamBase : KNOCKBACK.jabBase;
    launch(defender, dirX, dirZ, knockbackFor(base * 0.22, 1, defender));
    fx.burst(at.x, at.y, at.z, defColor, isSlam ? 20 : 12, 3.6, { life: 0.35 });
    fx.impactFlash(at.x, at.y, at.z, defColor, 1.6);
    audio.parry(false);
    attacker.record.hits++;
    ui.pulseOverheat(defender.idx);
    return true;
  }

  // Clean hit.
  addOverheat(defender, isSlam ? OVERHEAT.slamGain : OVERHEAT.jabGain);
  const base = isSlam ? KNOCKBACK.slamBase : KNOCKBACK.jabBase;
  const power = isSlam ? attacker.stats.slamPower : attacker.stats.jabPower;
  launch(defender, dirX, dirZ, knockbackFor(base, power, defender));
  if (defender.state === 'charge') {
    defender.state = 'stun';
    defender.stateT = TIMING.stunTime - TIMING.chargeInterruptStun; // a shortened stun
  }
  fx.burst(at.x, at.y, at.z, atkColor, isSlam ? 46 : 20, isSlam ? 7 : 4.6, { life: isSlam ? 0.7 : 0.45 });
  fx.burst(at.x, at.y, at.z, 0xffffff, isSlam ? 14 : 6, isSlam ? 5 : 3.4, { life: 0.3 });
  fx.impactFlash(at.x, at.y, at.z, atkColor, isSlam ? 3.2 : 2);
  if (isSlam) {
    fx.freeze(TIMING.hitStopSlam);
    fx.shake(0.16);
    audio.slam();
  } else {
    fx.freeze(TIMING.hitStopJab);
    fx.shake(0.045);
    audio.jab();
  }
  attacker.record.hits++;
  ui.pulseOverheat(defender.idx);
  return true;
}

function startJab(game, f) {
  f.state = 'jab';
  f.stateT = 0;
  f.didHit = false;
  f.dashCharges--;
  f.kbX += Math.sin(f.facing) * TIMING.jabLunge * 0.32;
  f.kbZ += Math.cos(f.facing) * TIMING.jabLunge * 0.32;
  game.audio.jabWhiff();
}

function startCharge(game, f) {
  f.state = 'charge';
  f.stateT = 0;
  game.audio.chargeRiser();
}

function startSlam(f) {
  f.state = 'slam';
  f.stateT = 0;
  f.didHit = false;
}

// Advance one fighter by dt. Input comes from f.input (world-space move + buttons).
export function updateFighter(game, f, foe, dt) {
  const inp = f.input;

  // Shield bookkeeping first: the parry window is measured from the raise.
  const wasShield = f.shieldUp;
  f.shieldUp = inp.shield && (f.state === 'idle');
  if (f.shieldUp && !wasShield) f.shieldSince = nowSec();
  if (f.parryFlashT > 0) f.parryFlashT -= dt;

  // Dash charge regeneration.
  if (f.dashCharges < f.stats.dashCharges) {
    f.dashRegenT += dt;
    if (f.dashRegenT >= TIMING.dashRegen) {
      f.dashCharges++;
      f.dashRegenT = 0;
    }
  } else {
    f.dashRegenT = 0;
  }

  f.stateT += dt;

  if (f.state === 'falling') {
    f.vy -= 24 * dt;
    f.y += f.vy * dt;
    f.tumble += dt * 3.4;
    f.x += f.kbX * dt;
    f.z += f.kbZ * dt;
    f.vx = f.kbX;
    f.vz = f.kbZ;
    return;
  }

  // State machines for attacks and stun.
  if (f.state === 'jab') {
    // The lunge carries the mech forward on its knockback channel, hard and brief.
    const lungeK = Math.max(0, 1 - f.stateT / TIMING.jabTime);
    f.kbX += Math.sin(f.facing) * TIMING.jabLunge * lungeK * dt * 3.2;
    f.kbZ += Math.cos(f.facing) * TIMING.jabLunge * lungeK * dt * 3.2;
    if (!f.didHit && f.stateT >= TIMING.jabHitAt) {
      f.didHit = resolveAttack(game, f, foe, 'jab');
    }
    if (f.stateT >= TIMING.jabTime) f.state = 'idle';
  } else if (f.state === 'charge') {
    if (f.stateT >= TIMING.chargeTime) startSlam(f);
  } else if (f.state === 'slam') {
    if (!f.didHit && f.stateT >= TIMING.slamHitAt) {
      f.didHit = resolveAttack(game, f, foe, 'slam');
      if (!f.didHit) game.audio.slam();
    }
    if (f.stateT >= TIMING.slamTime) f.state = 'idle';
  } else if (f.state === 'stun') {
    if (f.stateT >= TIMING.stunTime) {
      f.state = 'idle';
      f.stateT = 0;
    }
  } else if (f.state === 'idle') {
    if (inp.slam && !f.shieldUp) startCharge(game, f);
    else if (inp.jab && !f.shieldUp && f.dashCharges > 0) startJab(game, f);
  }

  // Movement: input velocity only while free; knockback always applies.
  let tx = 0;
  let tz = 0;
  if (f.state === 'idle') {
    const sp = f.stats.speed * (f.shieldUp ? 0.35 : 1);
    tx = inp.moveX * sp;
    tz = inp.moveZ * sp;
  }
  const blend = 1 - Math.exp(-11 * dt);
  f.moveX += (tx - f.moveX) * blend;
  f.moveZ += (tz - f.moveZ) * blend;
  const decay = Math.exp(-KNOCKBACK.friction * dt);
  f.kbX *= decay;
  f.kbZ *= decay;
  if (Math.abs(f.kbX) < 0.02) f.kbX = 0;
  if (Math.abs(f.kbZ) < 0.02) f.kbZ = 0;

  f.vx = f.moveX + f.kbX;
  f.vz = f.moveZ + f.kbZ;
  f.x += f.vx * dt;
  f.z += f.vz * dt;

  // Face the opponent whenever free to do so.
  if (f.state === 'idle' || f.state === 'charge') {
    f.facing = Math.atan2(foe.x - f.x, foe.z - f.z);
  }
}

// Soft body collision: two mechs cannot occupy the same spot.
export function separateFighters(a, b) {
  if (a.state === 'falling' || b.state === 'falling') return;
  const dx = b.x - a.x;
  const dz = b.z - a.z;
  const dist = Math.hypot(dx, dz);
  const min = MECH_RADIUS * (a.stats.scale + b.stats.scale);
  if (dist > 0.001 && dist < min) {
    const push = (min - dist) / 2;
    const nx = dx / dist;
    const nz = dz / dist;
    a.x -= nx * push;
    a.z -= nz * push;
    b.x += nx * push;
    b.z += nz * push;
  }
}

export function startFall(f) {
  f.state = 'falling';
  f.stateT = 0;
  f.vy = 0.5;
  f.shieldUp = false;
}
