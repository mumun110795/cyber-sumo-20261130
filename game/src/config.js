// CYBER SUMO: NEON RING — every tunable number of the game lives here: the three
// fighter classes, the hex arena, the shrink clock, overheat gains and the knockback formula.

export const WINS_NEEDED = 3;

export const PLAYER_NAMES = ['CYAN', 'MAGENTA'];
export const PLAYER_COLORS = [0x19f0ff, 0xff3df0];
export const PLAYER_CSS = ['#19f0ff', '#ff3df0'];

export const CLASS_ORDER = ['VORTEX', 'TITAN', 'SPARK'];

export const CLASSES = {
  VORTEX: {
    name: 'VORTEX', tag: 'BALANCED',
    blurb: 'Even speed, even weight, honest knockback. The all-rounder fighter.',
    speed: 6.4, weight: 1.0, jabPower: 1.0, slamPower: 1.0,
    dashCharges: 1, scale: 1.0, bulk: 1.0, legSpread: 0.21,
    bars: { SPD: 3, POW: 3, WT: 3 },
  },
  TITAN: {
    name: 'TITAN', tag: 'HEAVY',
    blurb: 'Slow, planted, and its Heavy Slam hits like a freight maglev.',
    speed: 4.5, weight: 1.9, jabPower: 1.15, slamPower: 1.8,
    dashCharges: 1, scale: 1.17, bulk: 1.32, legSpread: 0.27,
    bars: { SPD: 1, POW: 5, WT: 5 },
  },
  SPARK: {
    name: 'SPARK', tag: 'AGILE',
    blurb: 'Blistering feet and a double dash — but light enough to launch.',
    speed: 8.7, weight: 0.62, jabPower: 0.85, slamPower: 0.8,
    dashCharges: 2, scale: 0.93, bulk: 0.8, legSpread: 0.18,
    bars: { SPD: 5, POW: 2, WT: 1 },
  },
};

export const ARENA = {
  tileSize: 1.15,        // circumradius of one hex tile
  maxRing: 4,            // rings of tiles around the centre tile
  tileHeight: 0.5,
  shrinkStart: 20,       // seconds into a round before the first ring drops
  shrinkInterval: 3,     // seconds between ring drops after that
  warnTime: 0.75,        // seconds a ring glows red and shakes before it falls
};

// Safe radius per shrink stage (stage 0 = full arena). A fighter whose centre passes
// safeRadius + EDGE_SLACK is off the platform and falls.
export const SAFE_RADII = [7.8, 6.25, 4.7, 3.15, 1.6];
export const EDGE_SLACK = 0.35;

export const OVERHEAT = {
  jabGain: 9,
  slamGain: 24,
  chipJab: 3,
  chipSlam: 7,
  max: 200,
};

export const KNOCKBACK = {
  jabBase: 5.2,
  slamBase: 11.5,
  parryBase: 7.5,
  // A victim flies (1 + overheat * scale) times as far: at 100% that is 2.6x.
  overheatScale: 0.016,
  friction: 2.4,         // exponential decay of knockback velocity, per second
};

export const TIMING = {
  jabTime: 0.22,
  jabHitAt: 0.09,
  jabRange: 2.05,
  jabLunge: 9.5,
  dashRegen: 1.05,
  chargeTime: 0.4,
  slamTime: 0.34,
  slamHitAt: 0.06,
  slamRange: 2.25,
  stunTime: 0.9,
  chargeInterruptStun: 0.32,
  parryWindow: 0.2,
  hitStopJab: 0.018,
  hitStopSlam: 0.05,
  ringOutSlowmo: 0.25,
  ringOutSeconds: 1.5,
};

export const MECH_RADIUS = 0.62;
