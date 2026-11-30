// Screenshot staging behind ?shot=title|slam|parry|ringout. Each scene builds the real
// game objects (fighters, arena, HUD, effects), freezes them at the money frame, and
// main's shot loop sets window.__shotReady once the frame has settled.

function setStuckCallout(ui, text) {
  const co = ui.els.callout;
  co.textContent = text;
  co.style.animation = 'none';
  co.style.opacity = '1';
}

function faceEachOther(a, b) {
  a.facing = Math.atan2(b.x - a.x, b.z - a.z);
  b.facing = Math.atan2(a.x - b.x, a.z - b.z);
}

export function stageShot(name, ctx) {
  const { ui, arena, fx } = ctx;
  ui.showHUD(false);
  ui.hideReport();

  if (name === 'title') {
    const [p1, p2] = ctx.spawn('TITAN', 'SPARK');
    p1.x = -4.4; p1.z = 6.2;
    p2.x = 4.4; p2.z = 6.2;
    faceEachOther(p1, p2);
    ui.showSelect(true);
    ui.updateSelect({ mode: '2P', highlight: [1, 2], locked: [true, true] });
    ctx.camera(0, 5.4, 13.4, 0, 0.5, 0.6);
    return;
  }

  if (name === 'slam') {
    const [p1, p2] = ctx.spawn('TITAN', 'SPARK');
    p1.x = 2.6; p1.z = 0.3;
    p2.x = 5.3; p2.z = -0.15;
    faceEachOther(p1, p2);
    p1.overheat = 34;
    p2.overheat = 86;
    p1.state = 'slam';
    p1.stateT = 0.1;
    p2.state = 'falling';             // blasted clean off its feet, sailing toward the edge
    p2.tumble = 1.25;
    p2.y = 1.4;
    p2.vx = 7.5; p2.vz = -0.3;
    fx.burst(3.35, 1.25, 0.18, 0x19f0ff, 110, 8, { life: 0.7 });
    fx.burst(3.35, 1.25, 0.18, 0xff3df0, 40, 5.5, { life: 0.55 });
    fx.burst(3.35, 1.25, 0.18, 0xffffff, 2, 4, { life: 0.25 });
    fx.impactFlash(3.35, 1.35, 0.18, 0x19f0ff, 1.6);
    for (let i = 0; i < 14; i++) {
      const k = i / 13;
      fx.trailPush(p2.trail, 3.5 + (p2.x - 3.5) * k, 1.1 + (1.65 - 1.1) * k, 0.12 + (p2.z - 0.12) * k, true);
    }
    ctx.hud({ oh: [34, 86], scores: [2, 1], round: 3, time: 13 });
    ctx.camera(4.35, 2.35, 7.4, 4.15, 1.05, -0.05);
    return;
  }

  if (name === 'parry') {
    const [p1, p2] = ctx.spawn('VORTEX', 'TITAN');
    arena.stageShrink(1, true);      // outer ring gone, the next glowing red
    p1.x = -0.05; p1.z = 0.3;
    p2.x = 1.5; p2.z = 0.02;
    faceEachOther(p1, p2);
    p1.overheat = 47;
    p2.overheat = 52;
    p1.state = 'jab';                 // the jab itself, frozen on the dome, stars flying
    p1.stateT = 0.1;
    p1.starsOn = true;
    p2.shieldUp = true;
    p2.parryFlashT = 0.28;
    fx.burst(0.88, 1.25, 0.16, 0xffd94a, 34, 5.5, { life: 0.55 });
    fx.burst(0.88, 1.25, 0.16, 0xff3df0, 16, 3.8, { life: 0.4 });
    fx.impactFlash(0.88, 1.3, 0.16, 0xffd94a, 3.2);
    setStuckCallout(ui, 'PERFECT PARRY!');
    ctx.hud({ oh: [47, 52], scores: [1, 1], round: 2, time: 26 });
    ctx.camera(4.3, 3.1, 9.0, 0.55, 0.85, 0.15);
    return;
  }

  if (name === 'ringout') {
    const [p1, p2] = ctx.spawn('TITAN', 'SPARK');
    document.body.classList.add('shot-ringout');
    p1.x = 5.3; p1.z = 3.6;
    p1.overheat = 41;
    p2.x = 8.3; p2.z = 4.6;
    p2.y = -1.35;
    p2.overheat = 121;
    p2.state = 'falling';
    p2.tumble = 1.5;
    p2.vx = 3.2;
    p1.facing = Math.atan2(p2.x - p1.x, p2.z - p1.z);
    p2.facing = p1.facing + Math.PI;
    for (let i = 0; i < 14; i++) {
      const k = i / 13;
      fx.trailPush(p2.trail, 7.2 + (p2.x - 7.2) * k, 0.35 + (-0.7 - 0.35) * k * k, 4.05 + (p2.z - 4.05) * k, true);
    }
    fx.burst(7.2, 0.6, 4.05, 0xff3df0, 26, 4.5, { life: 0.6 });
    fx.burst(p2.x, -0.6, p2.z, 0xff3df0, 20, 3.2, { life: 0.55 });
    ui.banner('RING OUT!', '', 0);
    ui.showReport({
      winner: 0, classes: ['TITAN', 'SPARK'], scores: [3, 1],
      hits: [18, 14], maxOverheat: [96, 121], ringOuts: [3, 1], time: 167,
    });
    ctx.hud({ oh: [41, 121], scores: [3, 1], round: 4, time: 38 });
    ctx.camera(4.2, 3.6, 12.4, 5.9, 2.35, 3.3);
    return;
  }
}
