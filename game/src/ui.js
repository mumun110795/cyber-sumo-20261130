// All DOM work: the glowing HUD (Overheat %, score dots, timer), centre banners, the
// PERFECT PARRY callout, the mode + class select overlay, and the match report panel.

import { CLASSES, CLASS_ORDER, PLAYER_CSS } from './config.js';

const $ = (id) => document.getElementById(id);

export function formatTime(sec) {
  const t = Math.max(0, Math.floor(sec));
  return `${Math.floor(t / 60)}:${String(t % 60).padStart(2, '0')}`;
}

export function createUI() {
  const els = {
    hud: $('hud'),
    pct: [$('p1pct'), $('p2pct')],
    bar: [$('p1bar'), $('p2bar')],
    cls: [$('p1class'), $('p2class')],
    dots: [$('p1dots'), $('p2dots')],
    roundLabel: $('roundLabel'),
    timer: $('timer'),
    banner: $('banner'),
    bannerMain: $('bannerMain'),
    bannerSub: $('bannerSub'),
    callout: $('callout'),
    flash: $('flash'),
    select: $('select'),
    mode2p: $('mode2p'),
    modeai: $('modeai'),
    cards: [$('cards0'), $('cards1')],
    lock: [$('lock0'), $('lock1')],
    colHead: [$('colHead0'), $('colHead1')],
    lockhint1: $('lockhint1'),
    fightPrompt: $('fightPrompt'),
    report: $('report'),
    reportWinner: $('reportWinner'),
    repRounds: $('repRounds'),
    repHits: $('repHits'),
    repHeat: $('repHeat'),
    repRingOuts: $('repRingOuts'),
    repTime: $('repTime'),
  };

  // Build the class cards once; updateSelect() restyles them per state.
  const cardEls = [[], []];
  for (let p = 0; p < 2; p++) {
    for (const id of CLASS_ORDER) {
      const c = CLASSES[id];
      const div = document.createElement('div');
      div.className = 'card';
      div.dataset.classId = id;
      div.dataset.player = String(p);
      const bars = Object.entries(c.bars).map(([k, v]) =>
        `<span>${k}<span class="barTrack"><span class="barFill" style="display:block;width:${v * 20}%"></span></span></span>`).join('');
      div.innerHTML = `<span class="cname">${c.name}</span><span class="ctag">${c.tag}</span>` +
        `<div class="cblurb">${c.blurb}</div><div class="bars">${bars}</div>`;
      els.cards[p].appendChild(div);
      cardEls[p].push(div);
    }
  }

  let bannerTimer = 0;
  let lastPct = [0, 0];

  const ui = {
    els,
    cardEls,
    showHUD(on) { els.hud.classList.toggle('on', !!on); },
    setOverheat(idx, val) {
      const shown = Math.round(val);
      els.pct[idx].textContent = `${shown}%`;
      els.bar[idx].style.width = `${Math.min(100, (val / 200) * 100)}%`;
      lastPct[idx] = shown;
    },
    pulseOverheat(idx) {
      const el = els.pct[idx];
      el.classList.remove('pulse');
      void el.offsetWidth;
      el.classList.add('pulse');
    },
    setClassLine(idx, classId) {
      const c = CLASSES[classId];
      els.cls[idx].textContent = `${c.name} — ${c.tag}`;
    },
    setScore(idx, wins) {
      const dots = els.dots[idx].children;
      for (let i = 0; i < dots.length; i++) dots[i].classList.toggle('won', i < wins);
    },
    setRound(n) { els.roundLabel.textContent = `ROUND ${n}`; },
    setTimer(sec) { els.timer.textContent = formatTime(sec); },
    banner(main, sub = '', holdMs = 1100) {
      els.bannerMain.textContent = main;
      els.bannerSub.textContent = sub;
      els.banner.classList.remove('show');
      void els.banner.offsetWidth;
      els.banner.classList.add('show');
      window.clearTimeout(bannerTimer);
      if (holdMs > 0) bannerTimer = window.setTimeout(() => els.banner.classList.remove('show'), holdMs);
    },
    hideBanner() { els.banner.classList.remove('show'); },
    callout(text) {
      els.callout.textContent = text;
      els.callout.classList.remove('show');
      void els.callout.offsetWidth;
      els.callout.classList.add('show');
      els.flash.style.transition = 'none';
      els.flash.style.opacity = '0.4';
      requestAnimationFrame(() => {
        els.flash.style.transition = 'opacity 0.35s';
        els.flash.style.opacity = '0';
      });
    },
    // sel: { mode: '2P'|'AI', highlight: [classIdx, classIdx], locked: [bool, bool] }
    updateSelect(sel) {
      els.mode2p.classList.toggle('sel', sel.mode === '2P');
      els.modeai.classList.toggle('sel', sel.mode === 'AI');
      els.modeai.classList.toggle('ai', sel.mode === 'AI');
      els.colHead[1].textContent = sel.mode === 'AI' ? 'CPU — MAGENTA' : 'PLAYER 2 — MAGENTA';
      els.lockhint1.textContent = sel.mode === 'AI' ? 'the house bot takes this corner' : '← / → choose · K lock in';
      for (let p = 0; p < 2; p++) {
        cardEls[p].forEach((el, i) => {
          el.classList.toggle('sel', sel.highlight[p] === i);
          el.classList.toggle('locked', sel.locked[p] && sel.highlight[p] === i);
        });
        els.lock[p].textContent = sel.locked[p] ? 'LOCKED IN' : '';
      }
      const ready = sel.locked[0] && (sel.mode === 'AI' || sel.locked[1]);
      els.fightPrompt.classList.toggle('hidden', !ready);
      return ready;
    },
    showSelect(on) { els.select.classList.toggle('hidden', !on); },
    showReport(data) {
      const w = data.winner;
      els.reportWinner.textContent = `${w === 0 ? 'CYAN' : 'MAGENTA'} WINS — ${CLASSES[data.classes[w]].name}`;
      els.reportWinner.style.color = PLAYER_CSS[w];
      els.reportWinner.style.textShadow = `0 0 18px ${PLAYER_CSS[w]}`;
      els.repRounds.textContent = `${data.scores[0]} — ${data.scores[1]}`;
      els.repHits.textContent = `${data.hits[0]} · ${data.hits[1]}`;
      els.repHeat.textContent = `${data.maxOverheat[0]}% · ${data.maxOverheat[1]}%`;
      els.repRingOuts.textContent = `${data.ringOuts[0]} · ${data.ringOuts[1]}`;
      els.repTime.textContent = formatTime(data.time);
      els.report.classList.remove('hidden');
    },
    hideReport() { els.report.classList.add('hidden'); },
  };
  return ui;
}
