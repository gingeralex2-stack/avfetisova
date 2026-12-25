/* ==========================================================================
   «Наряди ёлку» / «Разряди ёлку» — общий движок двух новогодних игр.
   Данные берутся из window.NY_GAME_DATA (js/data-decorate.js / data-undecorate.js).
   ========================================================================== */
(function () {
  'use strict';

  const DATA = window.NY_GAME_DATA;
  const CONFIG = window.NY_CONFIG || {};
  const CORE = window.NYQuestCore;
  const W = window.NYWidgets;
  const PHOTO = window.NYPhotoBlock;

  if (!DATA || !CORE || !W || !PHOTO) {
    console.error('Не загружены данные или модули игры (config.js, core.js, widgets.js, photo.js, data-*.js)');
    return;
  }

  const MODE = DATA.mode || 'decorate';
  const IS_DECORATE = MODE === 'decorate';
  const RULES = Object.assign({
    taskMaxPoints: 10,
    retryPenalty: 2,
    hintPenalty: 2,
    revealPoints: 3,
    minPoints: 3
  }, DATA.rules || {});
  const TASKS_BY_LEVEL = DATA.tasks || {};
  const LEVELS = Array.isArray(DATA.levels) ? DATA.levels : [];
  const CONTACTS = Object.assign({
    teacher: 'Александра Викторовна Фетисова',
    site: 'https://avfetisova.ru',
    phoneDisplay: '+7 916 853-69-44',
    phoneHref: 'tel:+79168536944',
    email: 'gingeralex@mail.ru',
    whatsapp: 'https://wa.me/79168536944',
    telegram: 'https://t.me/+79168536944'
  }, CONFIG.contacts || {});

  const KEYS = {
    best: 'ny-math-quest-v2-bests',
    sound: 'ny-math-quest-v2-sound',
    name: 'ny-math-quest-v2-name'
  };
  const KIND_LABEL = { test: 'Тестовая', written: 'Письменная', oral: 'Устная' };
  const KIND_GUIDE = {
    test: 'Выбери ответ или впиши число в поле — и нажми «Проверить».',
    written: 'Реши задачу в тетради, а ответ впиши в поле.',
    oral: 'Это устная задача: выбери вариант или коротко запиши ответ.'
  };
  const LETTERS = 'АБВГДЕЖЗИКЛМНОПРСТУФХЦЧШЩЭЮЯ';
  const PRAISE = IS_DECORATE ? [
    'Верно! На ёлке появилась ещё одна игрушка.',
    'Точно! Ёлка становится всё наряднее.',
    'Отлично! Новая игрушка заняла своё место на ёлке.',
    'Правильно! Снеговичок радуется вместе с тобой.'
  ] : [
    'Верно! Ещё одна игрушка отправилась в коробку.',
    'Точно! Ёлка становится всё свободнее.',
    'Отлично! Игрушка аккуратно снята с ёлки.',
    'Правильно! Снеговичок радуется вместе с тобой.'
  ];
  const ENCOURAGE = [
    'Пока не всё верно — не переживай. Проверь красные поля и попробуй ещё раз.',
    'Почти! Ошибки помогают учиться. Внимательно посмотри на поля с крестиком.',
    'Есть неточность. Перечитай условие и проверь вычисления — у тебя получится.',
    'Не сдавайся! Можно взять подсказку или открыть разбор решения.'
  ];

  const $ = function (sel) { return document.querySelector(sel); };
  const $$ = function (sel) { return Array.from(document.querySelectorAll(sel)); };
  const pick = function (arr) { return arr[Math.floor(Math.random() * arr.length)]; };

  function prefersReducedMotion() {
    return !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  }
  function readStorage(key) {
    try { return window.localStorage.getItem(key); } catch (e) { return null; }
  }
  function writeStorage(key, value) {
    try { window.localStorage.setItem(key, value); } catch (e) { /* приватный режим */ }
  }
  function loadBests() {
    try {
      const data = JSON.parse(readStorage(KEYS.best) || '{}');
      return data && typeof data === 'object' ? data : {};
    } catch (e) { return {}; }
  }
  function saveBests(bests) {
    writeStorage(KEYS.best, JSON.stringify(bests));
  }
  function hexToRgba(hex, alpha) {
    const m = /^#?([a-f\d]{2})([a-f\d]{2})([a-f\d]{2})$/i.exec(String(hex));
    if (!m) return 'rgba(251, 191, 36, ' + alpha + ')';
    return 'rgba(' + parseInt(m[1], 16) + ', ' + parseInt(m[2], 16) + ', ' + parseInt(m[3], 16) + ', ' + alpha + ')';
  }
  function plural(n, forms) {
    const n10 = Math.abs(n) % 10;
    const n100 = Math.abs(n) % 100;
    if (n10 === 1 && n100 !== 11) return forms[0];
    if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
    return forms[2];
  }
  const pointsWord = function (n) { return plural(n, ['балл', 'балла', 'баллов']); };

  /* ------------------------------ Состояние ------------------------------ */

  const state = {
    level: 'easy',
    name: '',
    soundOn: true,
    tasks: null,
    index: 0,
    totalScore: 0,
    solvedBySelf: 0,
    awarded: 0,
    hintsUsed: 0,
    checksTotal: 0,
    current: null,
    results: [],
    answers: {},
    transitioning: false,
    overlayTimer: null,
    pendingNext: null,
    lastResult: null
  };

  /* ------------------------------ DOM-ссылки ----------------------------- */

  const el = {
    screens: {
      start: $('#screen-start'),
      game: $('#screen-game'),
      result: $('#screen-result')
    },
    levelList: $('#level-list'),
    nameInput: $('#player-name'),
    btnStart: $('#btn-start'),
    btnStartLabel: $('#btn-start-label'),
    bestBox: $('#best-box'),
    btnSoundStart: $('#btn-sound-start'),
    btnSoundGame: $('#btn-sound-game'),

    play: $('#play'),
    gameGrid: $('#game-grid'),
    taskPos: $('#task-pos'),
    progressNote: $('#progress-note'),
    hudBar: $('#hud-bar'),
    scorePill: $('#score-pill'),
    scoreValue: $('#score-value'),
    scoreMax: $('#score-max'),
    btnHome: $('#btn-home'),

    treeStage: $('#tree-stage'),
    treeCount: $('#tree-count'),
    treeNote: $('#tree-note'),
    guideAvatar: $('#guide-avatar'),
    guideText: $('#guide-text'),

    stationChip: $('#station-chip'),
    kindChip: $('#kind-chip'),
    topicChip: $('#topic-chip'),
    taskCard: $('#task-card'),
    taskTitle: $('#task-title'),
    taskHeading: $('#task-heading'),
    taskIllustration: $('#task-illustration'),
    taskWidget: $('#task-widget'),
    answerFields: $('#answer-fields'),
    photoHost: $('#photo-host'),
    btnHint: $('#btn-hint'),
    hintLabel: $('#hint-label'),
    hintCost: $('#hint-cost'),
    hintBox: $('#hint-box'),
    hintText: $('#hint-text'),
    btnSolution: $('#btn-solution'),
    btnCheck: $('#btn-check'),

    feedback: $('#feedback'),
    feedbackIcon: $('#feedback-icon'),
    feedbackTitle: $('#feedback-title'),
    feedbackPoints: $('#feedback-points'),
    feedbackExplain: $('#feedback-explain'),
    feedbackBreakdown: $('#feedback-breakdown'),
    btnNext: $('#btn-next'),
    nextLabel: $('#next-label'),

    overlay: $('#station-overlay'),
    overlayIcon: $('#overlay-icon'),
    overlayEyebrow: $('#overlay-eyebrow'),
    overlayTitle: $('#overlay-title'),
    overlayText: $('#overlay-text'),
    overlayLights: $('#overlay-lights'),

    resultEyebrow: $('#result-eyebrow'),
    resultTitle: $('#result-title'),
    resultSubtitle: $('#result-subtitle'),
    resultStars: $('#result-stars'),
    resultTree: $('#result-tree'),
    resultTreeCaption: $('#result-tree-caption'),
    resScore: $('#res-score'),
    resScoreLabel: $('#res-score-label'),
    resToys: $('#res-toys'),
    resToysLabel: $('#res-toys-label'),
    resHints: $('#res-hints'),
    resChecks: $('#res-checks'),
    resultRecord: $('#result-record'),
    btnAgain: $('#btn-again'),
    btnChange: $('#btn-change'),
    btnShare: $('#btn-share'),

    toast: $('#toast'),
    snow: $('#snow'),
    fx: $('#fx')
  };

  if (!el.screens.start || !el.screens.game || !el.screens.result) {
    console.error('Не найдена разметка экранов игры');
    return;
  }

  /* ------------------------------ Метрика -------------------------------- */

  const METRIKA_RAW = CONFIG.metrikaId == null ? '' : String(CONFIG.metrikaId).trim();
  const METRIKA_ID = METRIKA_RAW && METRIKA_RAW !== '0'
    ? (/^\d+$/.test(METRIKA_RAW) ? Number(METRIKA_RAW) : METRIKA_RAW)
    : '';

  function initMetrika() {
    if (!METRIKA_ID) return;
    try {
      window.ym = window.ym || function () { (window.ym.a = window.ym.a || []).push(arguments); };
      window.ym.l = 1 * new Date();
      const first = document.getElementsByTagName('script')[0];
      const s = document.createElement('script');
      s.async = true;
      s.src = 'https://mc.yandex.ru/metrika/tag.js';
      if (first && first.parentNode) first.parentNode.insertBefore(s, first);
      else document.head.appendChild(s);
      window.ym(METRIKA_ID, 'init', { clickmap: true, trackLinks: true, accurateTrackBounce: true, webview: true });
    } catch (e) { /* счётчик не критичен */ }
  }

  function trackGoal(name, params) {
    const entry = { name: name, params: params || null, time: Date.now() };
    window.__NYQ_GOALS__ = window.__NYQ_GOALS__ || [];
    window.__NYQ_GOALS__.push(entry);
    if (METRIKA_ID && typeof window.ym === 'function') {
      try { window.ym(METRIKA_ID, 'reachGoal', name, params || {}); } catch (e) { /* не критично */ }
    }
  }

  function track(name, params) {
    trackGoal(name, params);
  }

  /* ------------------------------- Звук ---------------------------------- */

  let audioCtx = null;
  function getAudio() {
    if (audioCtx) return audioCtx;
    const Ctx = window.AudioContext || window.webkitAudioContext;
    if (!Ctx) return null;
    try { audioCtx = new Ctx(); } catch (e) { audioCtx = null; }
    return audioCtx;
  }
  function tone(freq, start, dur, type, gain) {
    const ctx = getAudio();
    if (!ctx) return;
    try {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = type || 'sine';
      osc.frequency.value = freq;
      const t0 = ctx.currentTime + (start || 0);
      g.gain.setValueAtTime(0.0001, t0);
      g.gain.exponentialRampToValueAtTime(gain || 0.12, t0 + 0.015);
      g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
      osc.connect(g);
      g.connect(ctx.destination);
      osc.start(t0);
      osc.stop(t0 + dur + 0.03);
    } catch (e) { /* звук не критичен */ }
  }
  function sfx(kind) {
    if (!state.soundOn) return;
    const ctx = getAudio();
    if (ctx && ctx.state === 'suspended') { try { ctx.resume(); } catch (e) {} }
    if (kind === 'correct') {
      tone(659.25, 0, 0.16, 'triangle', 0.11);
      tone(880, 0.09, 0.2, 'triangle', 0.11);
      tone(1318.5, 0.19, 0.3, 'sine', 0.09);
    } else if (kind === 'wrong') {
      tone(246.94, 0, 0.2, 'sine', 0.09);
      tone(196, 0.13, 0.26, 'sine', 0.08);
    } else if (kind === 'reveal') {
      tone(523.25, 0, 0.2, 'sine', 0.08);
      tone(659.25, 0.1, 0.26, 'sine', 0.07);
    } else if (kind === 'win') {
      [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach(function (f, i) {
        tone(f, i * 0.11, 0.34, 'triangle', 0.1);
      });
    } else {
      tone(700, 0, 0.05, 'square', 0.035);
    }
  }

  /* ------------------------------ Тост ----------------------------------- */

  let toastTimer = null;
  function toast(message) {
    if (!el.toast) return;
    el.toast.textContent = message;
    el.toast.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.classList.remove('show'); }, 2800);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () { return legacyCopy(text); });
    }
    return Promise.resolve(legacyCopy(text));
  }
  function legacyCopy(text) {
    try {
      const ta = document.createElement('textarea');
      ta.value = text;
      ta.setAttribute('readonly', '');
      ta.style.position = 'fixed';
      ta.style.left = '-9999px';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      return ok;
    } catch (e) { return false; }
  }

  /* ---------------------------- Снег и конфетти ---------------------------- */

  function initSnow() {
    const canvas = el.snow;
    if (!canvas || !canvas.getContext) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    const TAU = Math.PI * 2;
    let flakes = [];
    let w = 0, h = 0;
    function resize() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      w = window.innerWidth; h = window.innerHeight;
      canvas.width = Math.round(w * dpr);
      canvas.height = Math.round(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      const count = Math.min(130, Math.max(40, Math.round(w / 14)));
      flakes = [];
      for (let i = 0; i < count; i++) {
        flakes.push({
          x: Math.random() * w,
          y: Math.random() * h,
          r: 1 + Math.random() * 2.6,
          s: 0.35 + Math.random() * 0.95,
          drift: Math.random() * TAU,
          a: 0.18 + Math.random() * 0.5
        });
      }
    }
    function draw(dt) {
      ctx.clearRect(0, 0, w, h);
      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i];
        f.y += f.s * dt;
        f.drift += 0.012 * dt;
        f.x += Math.sin(f.drift) * 0.28 * dt;
        if (f.y > h + 8) { f.y = -8; f.x = Math.random() * w; }
        if (f.x < -10) f.x = w + 8;
        else if (f.x > w + 10) f.x = -8;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r, 0, TAU);
        ctx.fillStyle = 'rgba(255,255,255,' + f.a + ')';
        ctx.fill();
      }
    }
    let last = 0;
    function loop(ts) {
      if (!last) last = ts;
      const dt = Math.min(50, ts - last) / 16.67;
      last = ts;
      draw(dt);
      window.requestAnimationFrame(loop);
    }
    resize();
    if (prefersReducedMotion()) {
      draw(0);
      window.addEventListener('resize', function () { resize(); draw(0); });
    } else {
      window.requestAnimationFrame(loop);
      window.addEventListener('resize', resize);
    }
  }

  const CONFETTI_COLORS = ['#fbbf24', '#f87171', '#7dd3fc', '#86efac', '#c4b5fd', '#fde68a', '#fb923c', '#f9a8d4'];
  let confettiParts = [];
  let confettiRaf = 0;

  function initFxCanvas() {
    const canvas = el.fx;
    if (!canvas) return null;
    function size() {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(window.innerWidth * dpr);
      canvas.height = Math.round(window.innerHeight * dpr);
      const ctx = canvas.getContext('2d');
      if (ctx) ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      return ctx;
    }
    let ctx = size();
    window.addEventListener('resize', function () { ctx = size(); });
    return function getCtx() { return ctx; };
  }
  const fxContext = initFxCanvas();

  function launchConfetti(opts) {
    if (prefersReducedMotion() || !fxContext) return;
    opts = opts || {};
    const count = opts.count || 70;
    const w = window.innerWidth, h = window.innerHeight;
    const origins = opts.origins || [{ x: w * 0.5, y: h * 0.42 }];
    for (let i = 0; i < count; i++) {
      const o = origins[i % origins.length];
      const angle = (opts.spread || 0.9) * Math.PI * (Math.random() - 0.5) - Math.PI / 2 + (Math.random() < 0.5 ? 0 : Math.PI);
      const speed = 4 + Math.random() * 9;
      confettiParts.push({
        x: o.x + (Math.random() - 0.5) * 40,
        y: o.y + (Math.random() - 0.5) * 20,
        vx: Math.abs(Math.cos(angle)) * speed * (Math.random() < 0.5 ? -1 : 1),
        vy: -Math.abs(Math.sin(angle)) * speed - 2 - Math.random() * 3,
        w: 5 + Math.random() * 6,
        h: 8 + Math.random() * 7,
        rot: Math.random() * Math.PI,
        vr: (Math.random() - 0.5) * 0.32,
        color: CONFETTI_COLORS[Math.floor(Math.random() * CONFETTI_COLORS.length)],
        ttl: 95 + Math.random() * 55,
        age: 0
      });
    }
    if (!confettiRaf) confettiRaf = window.requestAnimationFrame(stepConfetti);
  }

  function stepConfetti() {
    confettiRaf = 0;
    const ctx = fxContext ? fxContext() : null;
    if (!ctx) { confettiParts = []; return; }
    const w = window.innerWidth, h = window.innerHeight;
    ctx.clearRect(0, 0, w, h);
    const alive = [];
    for (let i = 0; i < confettiParts.length; i++) {
      const p = confettiParts[i];
      p.age++;
      if (p.age >= p.ttl) continue;
      p.vy += 0.16;
      p.vx *= 0.99;
      p.x += p.vx;
      p.y += p.vy;
      p.rot += p.vr;
      if (p.y > h + 30) continue;
      alive.push(p);
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rot);
      ctx.globalAlpha = Math.max(0, 1 - p.age / p.ttl);
      ctx.fillStyle = p.color;
      ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
      ctx.restore();
    }
    confettiParts = alive;
    if (alive.length) confettiRaf = window.requestAnimationFrame(stepConfetti);
    else ctx.clearRect(0, 0, w, h);
  }

  /* --------------------------- Рекорды и звук ----------------------------- */

  let bests = loadBests();
  function bestKey() { return MODE + ':' + state.level; }
  function getBest() {
    const b = bests[bestKey()];
    return b && typeof b === 'object' ? b : null;
  }

  function applySoundUI() {
    const on = !!state.soundOn;
    if (el.btnSoundStart) {
      el.btnSoundStart.setAttribute('aria-pressed', String(on));
      el.btnSoundStart.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
      const icon = el.btnSoundStart.querySelector('.sound-icon');
      const label = el.btnSoundStart.querySelector('.sound-label');
      if (icon) icon.textContent = on ? '🔊' : '🔇';
      if (label) label.textContent = on ? 'Звук вкл' : 'Звук выкл';
    }
    if (el.btnSoundGame) {
      el.btnSoundGame.textContent = on ? '🔊' : '🔇';
      el.btnSoundGame.setAttribute('aria-pressed', String(on));
      el.btnSoundGame.setAttribute('aria-label', on ? 'Выключить звук' : 'Включить звук');
    }
  }
  function setSound(on, silent) {
    state.soundOn = !!on;
    writeStorage(KEYS.sound, state.soundOn ? '1' : '0');
    applySoundUI();
    if (state.soundOn && !silent) sfx('tap');
  }

  initSnow();
  initMetrika();

  /* -------------------------- Экран старта и уровни ------------------------ */

  function escHtml(raw) {
    return String(raw == null ? '' : raw).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function levelById(id) {
    for (let i = 0; i < LEVELS.length; i++) {
      if (LEVELS[i].id === id) return LEVELS[i];
    }
    return null;
  }
  function isLevelAvailable(id) {
    const lvl = levelById(id);
    if (!lvl || lvl.status !== 'available') return false;
    return Array.isArray(TASKS_BY_LEVEL[id]) && TASKS_BY_LEVEL[id].length > 0;
  }
  function firstAvailableLevel() {
    for (let i = 0; i < LEVELS.length; i++) {
      if (isLevelAvailable(LEVELS[i].id)) return LEVELS[i].id;
    }
    return LEVELS.length ? LEVELS[0].id : 'easy';
  }
  function maxScore() {
    const n = state.tasks ? state.tasks.length : 20;
    return n * RULES.taskMaxPoints;
  }

  function renderLevels() {
    el.levelList.innerHTML = '';
    LEVELS.forEach(function (lvl) {
      const available = isLevelAvailable(lvl.id);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'level-btn' + (!available ? ' is-soon' : '') + (available && state.level === lvl.id ? ' is-active' : '');
      btn.dataset.level = lvl.id;
      btn.setAttribute('aria-pressed', String(available && state.level === lvl.id));
      btn.innerHTML =
        '<span class="level-icon" aria-hidden="true">' + escHtml(lvl.icon || '🌟') + '</span>' +
        '<span class="level-text"><b>' + escHtml(lvl.title || '') + '</b><small>' + escHtml(lvl.desc || '') + '</small></span>' +
        '<span class="level-badge">' + escHtml(lvl.badge || (available ? '' : 'Скоро')) + '</span>';
      btn.addEventListener('click', function () {
        if (!available) {
          toast(DATA.comingSoon
            ? '«Разряди ёлку» появится после 7 января — пока поиграй в «Наряди ёлку»!'
            : 'Этот уровень ещё готовится — скоро откроем!');
          return;
        }
        state.level = lvl.id;
        sfx('tap');
        renderLevels();
        updateStartUI();
      });
      el.levelList.appendChild(btn);
    });
  }

  function bestStarString(stars) {
    let s = '';
    for (let i = 0; i < 3; i++) s += i < stars ? '★' : '☆';
    return s;
  }

  function updateStartUI() {
    const available = isLevelAvailable(state.level);
    const anyAvailable = LEVELS.some(function (l) { return isLevelAvailable(l.id); });
    if (el.btnStart) el.btnStart.disabled = !anyAvailable;
    if (el.nameInput) el.nameInput.disabled = !anyAvailable;
    if (el.btnStartLabel) {
      el.btnStartLabel.textContent = anyAvailable
        ? (DATA.comingSoon ? 'Скоро' : 'Начать игру')
        : 'Игра скоро начнётся';
    }
    if (!el.bestBox) return;
    if (DATA.comingSoon) {
      el.bestBox.innerHTML = '<span aria-hidden="true">❄️</span> <span>«Разряди ёлку» откроется <b>после 7 января</b>. А пока наряжай ёлку в первой игре!</span>';
      return;
    }
    if (!available) {
      el.bestBox.innerHTML = '<span aria-hidden="true">🏆</span> <span>Выбери доступный уровень — и здесь появится твой рекорд.</span>';
      return;
    }
    const best = getBest();
    if (best && typeof best.score === 'number') {
      const total = TASKS_BY_LEVEL[state.level].length * RULES.taskMaxPoints;
      const toyWord = IS_DECORATE ? 'игрушек на ёлке' : 'игрушек в коробке';
      el.bestBox.innerHTML = '<span aria-hidden="true">🏆</span> <span>Твой рекорд: <b>' + best.score + ' из ' + total + '</b> ' +
        pointsWord(best.score) + ' · <span aria-hidden="true">' + bestStarString(best.stars || 0) + '</span> · ' +
        (best.awarded || 0) + ' ' + toyWord + '</span>';
    } else {
      el.bestBox.innerHTML = '<span aria-hidden="true">🏆</span> <span>Рекорда пока нет — сыграй и установи свой первый рекорд!</span>';
    }
  }

  function renderTree(animate) {
    if (!el.treeStage) return;
    const total = state.tasks ? state.tasks.length : 20;
    const awarded = Math.max(0, Math.min(total, state.awarded));
    el.treeStage.innerHTML = W.treeSvgMarkup({
      total: total,
      mode: MODE,
      awarded: awarded,
      animate: !!animate,
      idPrefix: 'playTree',
      label: IS_DECORATE ? 'Новогодняя ёлка: игрушки появляются за верные решения' : 'Новогодняя ёлка: игрушки снимаются за верные решения'
    });
    el.treeStage.classList.toggle('is-complete', awarded >= total);
    if (el.treeCount) {
      const onTree = IS_DECORATE ? awarded : total - awarded;
      el.treeCount.textContent = onTree + ' из ' + total;
    }
    if (el.treeNote) {
      if (IS_DECORATE) {
        el.treeNote.textContent = awarded >= total
          ? 'Ёлка наряжена! Звёздочка сияет.'
          : 'Игрушки появляются за верные решения. Осталось нарядить: ' + (total - awarded) + '.';
      } else {
        el.treeNote.textContent = awarded >= total
          ? 'Ёлка разряжена! Все игрушки в коробке.'
          : 'Игрушки улетают в коробку за верные решения. Осталось снять: ' + (total - awarded) + '.';
      }
    }
  }

  function setGuide(text, mood) {
    if (el.guideText) el.guideText.textContent = text;
    if (el.guideAvatar) {
      el.guideAvatar.classList.remove('good', 'bad');
      if (mood === 'good') el.guideAvatar.classList.add('good');
      else if (mood === 'bad') el.guideAvatar.classList.add('bad');
    }
  }

  function buildHudBar() {
    if (!el.hudBar) return;
    const total = state.tasks ? state.tasks.length : 0;
    el.hudBar.innerHTML = '';
    for (let i = 0; i < total; i++) {
      const seg = document.createElement('i');
      el.hudBar.appendChild(seg);
    }
  }

  function updateHud() {
    const total = state.tasks ? state.tasks.length : 0;
    const task = state.tasks ? state.tasks[state.index] : null;
    if (el.taskPos) el.taskPos.textContent = 'Задача ' + (state.index + 1) + ' из ' + total;
    if (el.progressNote) {
      const kindText = task ? (KIND_LABEL[task.kind] || 'Задача') : '';
      el.progressNote.textContent = task && task.topic ? kindText + ' · ' + task.topic : kindText;
    }
    if (el.scoreValue) el.scoreValue.textContent = String(state.totalScore);
    if (el.scoreMax) el.scoreMax.textContent = '/ ' + maxScore();
    if (el.hudBar) {
      const segs = el.hudBar.children;
      for (let i = 0; i < segs.length; i++) {
        const res = state.results[i];
        segs[i].classList.toggle('is-done', !!(res && res.done));
        segs[i].classList.toggle('is-current', i === state.index && !(res && res.done));
      }
    }
  }

  function bumpScore() {
    if (!el.scorePill) return;
    el.scorePill.classList.remove('bump');
    void el.scorePill.offsetWidth;
    el.scorePill.classList.add('bump');
    setTimeout(function () { el.scorePill.classList.remove('bump'); }, 420);
  }

  /* -------------------------- Поля ответов и виджеты ----------------------- */

  function markField(ui, kind) {
    ui.wrap.classList.remove('is-empty', 'is-wrong', 'is-correct', 'is-revealed');
    if (kind) ui.wrap.classList.add('is-' + kind);
    if (ui.type === 'choice') {
      ui.buttons.forEach(function (b) {
        b.classList.remove('is-wrong', 'is-correct');
        const val = b.dataset.value;
        if (kind === 'wrong' && b.getAttribute('aria-pressed') === 'true') b.classList.add('is-wrong');
        if ((kind === 'correct' || kind === 'revealed') && CORE.isFieldCorrect(ui.field, val)) b.classList.add('is-correct');
      });
    } else if (ui.mark) {
      ui.mark.textContent = kind === 'wrong' ? '✗' : '✓';
    }
  }

  function readField(ui) {
    if (ui.type === 'choice') return ui.current;
    return ui.input ? ui.input.value : '';
  }

  function selectChoice(ui, value) {
    const cur = state.current;
    if (!cur || cur.done) return;
    ui.setValue(value);
    markField(ui, null);
    sfx('tap');
  }

  function renderFields(task) {
    const fields = Array.isArray(task.fields) ? task.fields : [];
    state.current.fields = [];
    el.answerFields.innerHTML = '';
    el.answerFields.className = 'answer-fields';
    if (!fields.length) {
      el.answerFields.hidden = true;
      return;
    }
    el.answerFields.hidden = false;
    const allChoice = fields.every(function (f) { return CORE.fieldType(f) === 'choice'; });
    if (allChoice) el.answerFields.classList.add('is-choice');
    else el.answerFields.classList.add('fields-count-' + Math.min(fields.length, 4));

    fields.forEach(function (field, fi) {
      const type = CORE.fieldType(field);
      const label = field.label || '';
      const wrap = document.createElement('div');
      wrap.dataset.fieldId = field.id || String(fi);

      if (type === 'choice') {
        wrap.className = 'field choice-field answer-field';
        const labelId = 'field-label-' + state.index + '-' + fi;
        const labelEl = document.createElement('span');
        labelEl.className = 'field-label';
        labelEl.id = labelId;
        labelEl.textContent = label;
        wrap.appendChild(labelEl);

        const optionsEl = document.createElement('div');
        optionsEl.className = 'options ' + ((field.options || []).length <= 2 ? 'options--few' : 'options--many');
        optionsEl.setAttribute('role', 'group');
        optionsEl.setAttribute('aria-labelledby', labelId);
        wrap.appendChild(optionsEl);

        const ui = {
          field: field,
          type: 'choice',
          wrap: wrap,
          current: '',
          buttons: [],
          setValue: function (v) {
            ui.current = v == null ? '' : String(v);
            ui.buttons.forEach(function (b) {
              b.setAttribute('aria-pressed', String(b.dataset.value === ui.current));
            });
          }
        };
        (field.options || []).forEach(function (opt, oi) {
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'option';
          b.dataset.value = opt.value;
          b.setAttribute('aria-pressed', 'false');
          b.innerHTML = '<span class="option-num" aria-hidden="true">' + (LETTERS[oi] || String(oi + 1)) + '</span>' +
            '<span class="option-text">' + escHtml(opt.label) + '</span>';
          b.addEventListener('click', function () { selectChoice(ui, opt.value); });
          optionsEl.appendChild(b);
          ui.buttons.push(b);
        });
        state.current.fields.push(ui);
        el.answerFields.appendChild(wrap);
        return;
      }

      wrap.className = 'field answer-field';
      const inputId = 'field-' + state.index + '-' + fi + '-' + (field.id || 'a');
      const labelEl = document.createElement('label');
      labelEl.className = 'field-label';
      labelEl.setAttribute('for', inputId);
      labelEl.textContent = label;
      wrap.appendChild(labelEl);

      const inputWrap = document.createElement('div');
      inputWrap.className = 'field-input-wrap';
      const input = document.createElement('input');
      input.className = 'field-input' + (type === 'text' ? ' field-input--text' : '');
      input.id = inputId;
      input.type = 'text';
      input.autocomplete = 'off';
      input.setAttribute('autocapitalize', 'off');
      input.setAttribute('spellcheck', 'false');
      input.placeholder = field.placeholder || '';
      input.setAttribute('aria-label', label);
      if (type === 'number') {
        input.setAttribute('inputmode', 'numeric');
        input.maxLength = 14;
      } else {
        input.maxLength = 80;
      }
      inputWrap.appendChild(input);
      const mark = document.createElement('span');
      mark.className = 'field-mark';
      mark.setAttribute('aria-hidden', 'true');
      mark.textContent = '✓';
      inputWrap.appendChild(mark);
      if (field.suffix) {
        const suffix = document.createElement('span');
        suffix.className = 'field-suffix';
        suffix.textContent = field.suffix;
        inputWrap.appendChild(suffix);
      }
      wrap.appendChild(inputWrap);

      const ui = {
        field: field,
        type: type,
        wrap: wrap,
        input: input,
        mark: mark
      };
      input.addEventListener('input', function () {
        if (type === 'number') {
          const cleaned = input.value.replace(/[^\d\s\u00A0]/g, '').slice(0, 14);
          if (cleaned !== input.value) input.value = cleaned;
        }
        markField(ui, null);
      });
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          checkAnswer();
        }
      });
      state.current.fields.push(ui);
      el.answerFields.appendChild(wrap);
    });
  }

  function renderTask() {
    if (!state.tasks || !state.tasks[state.index]) return;
    if (state.current && state.current.photo) {
      try { state.current.photo.revoke(); } catch (e) { /* не критично */ }
    }
    const task = state.tasks[state.index];
    state.current = {
      task: task,
      wrong: 0,
      hintUsed: false,
      done: false,
      widget: null,
      fields: [],
      photo: null
    };
    state.lastResult = null;

    // сброс карточки
    el.taskCard.classList.remove('is-done');
    el.taskCard.style.setProperty('--accent', task.color || '#fbbf24');
    el.taskCard.style.setProperty('--accent-soft', hexToRgba(task.color || '#fbbf24', 0.16));

    el.taskCard.classList.remove('swap');
    void el.taskCard.offsetWidth;
    el.taskCard.classList.add('swap');

    if (el.taskTitle) el.taskTitle.textContent = task.title || '';
    el.taskHeading.innerHTML = task.prompt || '';

    if (el.stationChip) el.stationChip.textContent = 'Задача ' + (state.index + 1) + ' из ' + state.tasks.length;
    if (el.kindChip) el.kindChip.textContent = KIND_LABEL[task.kind] || 'Задача';
    if (el.topicChip) {
      el.topicChip.textContent = task.topic || '';
      el.topicChip.hidden = !task.topic;
    }

    // подсказка, решение, проверка
    el.hintBox.hidden = true;
    el.hintText.textContent = '';
    el.btnHint.disabled = false;
    el.btnHint.setAttribute('aria-expanded', 'false');
    if (el.hintLabel) el.hintLabel.textContent = 'Подсказка';
    if (el.hintCost) {
      el.hintCost.textContent = '−' + RULES.hintPenalty + ' ' + pointsWord(RULES.hintPenalty);
      el.hintCost.hidden = false;
    }
    el.btnSolution.disabled = false;
    el.btnSolution.hidden = false;
    el.btnCheck.disabled = false;

    // обратная связь
    el.feedback.hidden = true;
    el.feedback.className = 'feedback';
    el.feedbackExplain.innerHTML = '';
    el.feedbackBreakdown.hidden = true;
    el.btnNext.hidden = false;

    let guideText = KIND_GUIDE[task.kind] || 'Реши задачу и нажми «Проверить».';
    const hasAnswerFields = Array.isArray(task.fields) && task.fields.length > 0;
    if (task.interactive) {
      if (task.interactive.type === 'pour') {
        guideText = hasAnswerFields
          ? 'Переливай напиток из сосуда в сосуд, пока он не разделится поровну. Потом выбери ответ на вопрос и нажми «Проверить».'
          : 'Переливай напиток из сосуда в сосуд, пока он не разделится поровну. Потом нажми «Проверить».';
      } else if (!hasAnswerFields && task.interactive.type === 'cut') {
        guideText = task.interactive.guide || 'Разрежь квадрат по линиям сетки на четыре одинаковые части — и нажми «Проверить».';
      } else if (!hasAnswerFields && task.interactive.type === 'weigh') {
        guideText = 'Проводи взвешивания на весах: сначала найди фальшивую монету среди 9 монет, потом среди 27. Потом нажми «Проверить».';
      }
    }
    setGuide(guideText, '');

    // иллюстрация-фигура
    el.taskIllustration.innerHTML = '';
    if (task.figure && task.figure.type === 'triangle') {
      W.renderTriangle(el.taskIllustration);
    }
    el.taskIllustration.hidden = !el.taskIllustration.innerHTML;

    // интерактив
    el.taskWidget.innerHTML = '';
    el.taskWidget.hidden = true;
    if (task.interactive) {
      if (task.interactive.type === 'cut') {
        state.current.widget = W.renderCut(el.taskWidget, task.interactive);
        el.taskWidget.hidden = false;
      } else if (task.interactive.type === 'pour') {
        state.current.widget = W.renderPour(el.taskWidget, task.interactive);
        el.taskWidget.hidden = false;
      } else if (task.interactive.type === 'weigh') {
        state.current.widget = W.renderWeigh(el.taskWidget, task.interactive);
        el.taskWidget.hidden = false;
      }
    }

    renderFields(task);

    // фото решения
    el.photoHost.innerHTML = '';
    if (task.photo) {
      state.current.photo = PHOTO.build(task, {
        mode: MODE,
        gameTitle: DATA.gameTitle || '',
        contacts: CONTACTS,
        trackGoal: trackGoal,
        toast: toast
      });
      el.photoHost.appendChild(state.current.photo.element);
    }

    el.scorePill && el.scorePill.classList.remove('bump');
    updateHud();
    window.scrollTo(0, 0);
    if (el.taskTitle) {
      try { el.taskTitle.focus({ preventScroll: true }); } catch (e) { /* старые браузеры */ }
    }
  }

  /* ------------------------------ Проверка -------------------------------- */

  function isLastTask() {
    return !!state.tasks && state.index >= state.tasks.length - 1;
  }

  function scoreBreakdown(points, wrong, hintUsed) {
    let text = String(RULES.taskMaxPoints);
    if (hintUsed) text += ' − ' + RULES.hintPenalty + ' (подсказка)';
    if (wrong > 0) text += ' − ' + (wrong * RULES.retryPenalty) + ' (не с первой попытки)';
    text += ' = ' + points + ' ' + pointsWord(points);
    const raw = RULES.taskMaxPoints - (hintUsed ? RULES.hintPenalty : 0) - wrong * RULES.retryPenalty;
    if (raw < RULES.minPoints) text += ' · минимум за задачу — ' + RULES.minPoints + ' ' + pointsWord(RULES.minPoints);
    return text;
  }

  function setFeedback(o) {
    el.feedback.hidden = false;
    el.feedback.className = 'feedback' + (o.cls ? ' ' + o.cls : '');
    el.feedbackIcon.textContent = o.icon || '✅';
    el.feedbackTitle.textContent = o.title || '';
    if (o.points) {
      el.feedbackPoints.hidden = false;
      el.feedbackPoints.textContent = o.points;
    } else {
      el.feedbackPoints.hidden = true;
    }
    el.feedbackExplain.innerHTML = o.explain || '';
    if (o.breakdown) {
      el.feedbackBreakdown.hidden = false;
      el.feedbackBreakdown.textContent = o.breakdown;
    } else {
      el.feedbackBreakdown.hidden = true;
    }
    el.btnNext.hidden = !o.showNext;
    if (o.showNext) el.nextLabel.textContent = o.nextLabel || 'Дальше';
    try {
      el.feedback.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    } catch (e) { /* не критично */ }
  }

  function disableFields(cur) {
    cur.fields.forEach(function (ui) {
      if (ui.type === 'choice') ui.buttons.forEach(function (b) { b.disabled = true; });
      else if (ui.input) ui.input.disabled = true;
    });
  }

  function checkAnswer() {
    const cur = state.current;
    if (!cur || cur.done || state.transitioning) return;
    const task = cur.task;
    const widget = cur.widget;

    if (widget && typeof widget.precheck === 'function') {
      const warning = widget.precheck();
      if (warning) {
        setGuide(warning, 'bad');
        toast(warning);
        sfx('wrong');
        if (typeof widget.focus === 'function') { try { widget.focus(); } catch (e) {} }
        return;
      }
    }
    if (!cur.fields.length && !widget) return;

    const results = cur.fields.map(function (ui) {
      const raw = readField(ui);
      return {
        ui: ui,
        raw: raw,
        empty: CORE.isFieldEmpty(ui.field, raw),
        correct: CORE.isFieldCorrect(ui.field, raw)
      };
    });
    const emptyOnes = results.filter(function (r) { return r.empty; });

    if (emptyOnes.length) {
      results.forEach(function (r) { markField(r.ui, r.empty ? 'empty' : null); });
      const msg = 'Заполни все поля ответа — и нажмём «Проверить» ещё раз.';
      setGuide(msg, 'bad');
      toast(msg);
      sfx('wrong');
      if (emptyOnes[0].ui.input) { try { emptyOnes[0].ui.input.focus(); } catch (e) {} }
      return;
    }

    const fieldsOk = results.every(function (r) { return r.correct; });
    let widgetVerdict = null;
    if (widget && fieldsOk && typeof widget.validate === 'function') {
      widgetVerdict = widget.validate();
    }
    const solved = fieldsOk && (!widgetVerdict || widgetVerdict.ok);

    results.forEach(function (r) {
      if (solved) markField(r.ui, 'correct');
      else if (r.correct) markField(r.ui, 'correct');
      else markField(r.ui, 'wrong');
    });

    if (solved) {
      onSolved(cur, results);
    } else {
      onWrong(cur, results, widgetVerdict);
    }
  }

  function onWrong(cur, results, widgetVerdict) {
    cur.wrong++;
    state.checksTotal++;
    const task = cur.task;
    const potential = Math.max(
      RULES.minPoints,
      RULES.taskMaxPoints - cur.wrong * RULES.retryPenalty - (cur.hintUsed ? RULES.hintPenalty : 0)
    );
    const encourage = pick(ENCOURAGE);
    const wrongWord = cur.wrong === 1 ? 'первая попытка' : (cur.wrong + '-я попытка');
    let title = pick(['Пока не всё верно', 'Есть неточность', 'Почти получилось']);
    let explain = '<p>' + escHtml(encourage) + '</p>';
    if (widgetVerdict && widgetVerdict.reason) {
      title = 'Пока не подходит';
      explain = '<p>' + escHtml(widgetVerdict.reason) + '</p><p>' + escHtml(encourage) + '</p>';
    }
    let breakdown = 'Если решить сейчас, за задачу можно получить ' + potential + ' ' + pointsWord(potential) + '.';
    if (cur.hintUsed) breakdown += ' Подсказка уже открыта (−' + RULES.hintPenalty + ').';
    breakdown += ' Каждая следующая ошибка уменьшает награду на ' + RULES.retryPenalty + ' ' + plural(RULES.retryPenalty, ['балл', 'балла', 'баллов']) + ', но не ниже ' + RULES.minPoints + '.';

    updateHud();
    setGuide(encourage, 'bad');
    sfx('wrong');
    setFeedback({
      cls: 'is-wrong',
      icon: '🤔',
      title: title,
      points: '',
      explain: explain,
      breakdown: breakdown,
      showNext: false
    });
    track('task_failed', { mode: MODE, level: state.level, task: task.id, attempt: cur.wrong });
  }

  function onSolved(cur, results) {
    const task = cur.task;
    cur.done = true;
    const points = Math.max(
      RULES.minPoints,
      RULES.taskMaxPoints - cur.wrong * RULES.retryPenalty - (cur.hintUsed ? RULES.hintPenalty : 0)
    );
    state.totalScore += points;
    state.solvedBySelf++;
    state.awarded++;
    state.checksTotal++;
    const res = { done: true, points: points, wrong: cur.wrong, hintUsed: cur.hintUsed, revealUsed: false, selfSolved: true };
    state.results[state.index] = res;
    state.lastResult = res;

    results.forEach(function (r) {
      if (r.ui.type === 'choice') r.ui.buttons.forEach(function (b) { b.disabled = true; });
      else if (r.ui.input) r.ui.input.disabled = true;
      markField(r.ui, 'correct');
    });
    disableFields(cur);
    if (cur.widget && typeof cur.widget.lock === 'function') {
      try { cur.widget.lock(); } catch (e) { /* не критично */ }
    }

    el.taskCard.classList.add('is-done');
    updateHud();
    bumpScore();
    renderTree(true);

    setGuide(pick(PRAISE), 'good');
    launchConfetti({ count: isLastTask() ? 100 : 55, origins: [{ x: window.innerWidth * 0.5, y: window.innerHeight * 0.32 }] });
    if (isLastTask()) sfx('win'); else sfx('correct');

    setFeedback({
      cls: 'is-correct',
      icon: '🎉',
      title: pick(['Верно!', 'Точно!', 'Отлично!', 'Правильно!']),
      points: '+' + points + ' ' + pointsWord(points),
      explain: task.explanation || '',
      breakdown: scoreBreakdown(points, cur.wrong, cur.hintUsed),
      showNext: true,
      nextLabel: isLastTask() ? 'К результату' : 'Следующая задача'
    });
    track('task_solved', {
      mode: MODE,
      level: state.level,
      task: task.id,
      points: points,
      wrong: cur.wrong,
      hint: cur.hintUsed
    });
  }

  /* --------------------------- Подсказка и разбор -------------------------- */

  function useHint() {
    const cur = state.current;
    if (!cur || cur.done || cur.hintUsed) return;
    cur.hintUsed = true;
    state.hintsUsed++;
    el.btnHint.disabled = true;
    el.btnHint.setAttribute('aria-expanded', 'true');
    if (el.hintLabel) el.hintLabel.textContent = 'Подсказка открыта';
    if (el.hintCost) el.hintCost.hidden = true;
    el.hintBox.hidden = false;
    el.hintText.textContent = cur.task.hint || 'Подумай, какие данные помогут найти ответ.';
    setGuide('Прочитай подсказку — и попробуй решить сам. За верное решение задача всё равно принесёт игрушку!', '');
    sfx('tap');
    track('hint_used', { mode: MODE, level: state.level, task: cur.task.id });
    try {
      el.hintBox.scrollIntoView({ behavior: prefersReducedMotion() ? 'auto' : 'smooth', block: 'nearest' });
    } catch (e) { /* не критично */ }
  }

  function revealSolution() {
    const cur = state.current;
    if (!cur || cur.done || state.transitioning) return;
    cur.done = true;
    const points = RULES.revealPoints;
    state.totalScore += points;
    const res = { done: true, points: points, wrong: cur.wrong, hintUsed: cur.hintUsed, revealUsed: true, selfSolved: false };
    state.results[state.index] = res;
    state.lastResult = res;

    cur.fields.forEach(function (ui) {
      if (ui.type === 'choice') {
        const val = (ui.field.accept && ui.field.accept[0]) || '';
        ui.setValue(val);
        markField(ui, 'revealed');
        ui.buttons.forEach(function (b) { b.disabled = true; });
      } else if (ui.input) {
        ui.input.value = CORE.revealValue(ui.field);
        markField(ui, 'revealed');
        ui.input.disabled = true;
      }
    });
    if (cur.widget && typeof cur.widget.reveal === 'function') {
      try { cur.widget.reveal(); } catch (e) { /* не критично */ }
    } else if (cur.widget && typeof cur.widget.lock === 'function') {
      try { cur.widget.lock(); } catch (e) { /* не критично */ }
    }
    disableFields(cur);

    el.btnHint.disabled = true;
    if (el.hintLabel) el.hintLabel.textContent = 'Подсказка';
    el.taskCard.classList.add('is-done');
    updateHud();
    bumpScore();
    renderTree(false);

    setGuide('Разбор открыт. Прочитай решение и запомни идею — она пригодится в следующих задачах.', '');
    sfx('reveal');
    const toyNote = IS_DECORATE
      ? 'Игрушка за эту задачу на ёлке не появится: открыт разбор.'
      : 'Игрушка останется на ёлке: открыт разбор.';
    setFeedback({
      cls: '',
      icon: '📖',
      title: 'Разбор решения',
      points: '+' + points + ' ' + pointsWord(points),
      explain: (cur.task.explanation || '') + '<p><small>' + toyNote + '</small></p>',
      breakdown: 'За открытый разбор начисляется ' + points + ' ' + plural(points, ['балл', 'балла', 'баллов']) +
        '. Без разбора можно было получить до ' + RULES.taskMaxPoints + ' ' + pointsWord(RULES.taskMaxPoints) + '.',
      showNext: true,
      nextLabel: isLastTask() ? 'К результату' : 'Следующая задача'
    });
    track('solution_revealed', { mode: MODE, level: state.level, task: cur.task.id });
  }

  /* --------------------------- Переход и результат ------------------------- */

  function showOverlay(o) {
    el.overlayIcon.textContent = o.icon;
    el.overlayEyebrow.textContent = o.eyebrow;
    el.overlayTitle.textContent = o.title;
    el.overlayText.textContent = o.text;
    el.overlayLights.innerHTML = '';
    const colors = ['#fbbf24', '#f87171', '#7dd3fc', '#86efac', '#c4b5fd'];
    for (let i = 0; i < colors.length; i++) {
      const dot = document.createElement('i');
      dot.style.setProperty('--c', colors[i]);
      dot.style.setProperty('--i', String(i));
      el.overlayLights.appendChild(dot);
    }
    el.overlay.hidden = false;
  }

  function goNext() {
    const cur = state.current;
    if (!cur || !cur.done || state.transitioning) return;
    if (!state.lastResult || !state.lastResult.done) return;
    state.transitioning = true;
    const res = state.lastResult;
    const last = isLastTask();
    const total = state.tasks.length;
    let o;
    if (res.revealUsed) {
      o = {
        icon: '📖',
        eyebrow: 'Разбор решения',
        title: last ? 'Подводим итоги' : 'Идём дальше',
        text: last
          ? 'Разбор последней задачи позади. Сейчас узнаешь свой результат.'
          : 'Прочитай разбор и запомни идею — она пригодится в следующих задачах.'
      };
    } else if (IS_DECORATE) {
      o = {
        icon: '🎁',
        eyebrow: 'Задача решена',
        title: 'Игрушка на ёлке!',
        text: 'На ёлке теперь ' + state.awarded + ' из ' + total + ' ' + plural(total, ['игрушки', 'игрушек', 'игрушек']) + '.' +
          (last ? ' Ёлка готова — смотрим результат!' : '')
      };
    } else {
      o = {
        icon: '📦',
        eyebrow: 'Задача решена',
        title: 'Игрушка в коробке!',
        text: 'В коробке уже ' + state.awarded + ' из ' + total + ' ' + plural(total, ['игрушки', 'игрушек', 'игрушек']) + '.' +
          (last ? ' Ёлка разряжена — смотрим результат!' : '')
      };
    }
    showOverlay(o);
    clearTimeout(state.overlayTimer);
    state.overlayTimer = setTimeout(finishTransition, prefersReducedMotion() ? 1000 : 1500);
  }

  function finishTransition() {
    if (!state.transitioning) return;
    state.transitioning = false;
    clearTimeout(state.overlayTimer);
    state.overlayTimer = null;
    if (el.overlay) el.overlay.hidden = true;
    if (isLastTask()) finishGame();
    else {
      state.index++;
      renderTask();
    }
  }

  function finishGame() {
    const total = state.tasks.length;
    const max = total * RULES.taskMaxPoints;
    const score = state.totalScore;
    const ratio = max ? score / max : 0;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
    const solved = state.solvedBySelf;
    const awarded = state.awarded;

    // Рекорд
    const key = bestKey();
    const prev = bests[key] && typeof bests[key].score === 'number' ? bests[key] : null;
    const isRecord = !prev || score > prev.score;
    if (isRecord) {
      bests[key] = { score: score, stars: stars, solved: solved, awarded: awarded, date: Date.now() };
      saveBests(bests);
    }

    const name = state.name ? state.name : '';
    const toyWord = plural(awarded, ['игрушка', 'игрушки', 'игрушек']);

    if (el.resultEyebrow) {
      el.resultEyebrow.textContent = IS_DECORATE ? 'Ёлка наряжена!' : 'Ёлка разряжена!';
    }
    if (el.resultTitle) {
      el.resultTitle.textContent = IS_DECORATE
        ? (stars === 3 ? 'Ёлка сияет огнями!' : stars === 2 ? 'Ёлка нарядная!' : 'Ёлка украшена!')
        : (stars === 3 ? 'Ёлка разряжена!' : stars === 2 ? 'Почти порядок!' : 'Хорошее начало!');
    }
    if (el.resultSubtitle) {
      if (IS_DECORATE) {
        if (stars === 3) {
          el.resultSubtitle.textContent = (name ? name + ', ё' : 'Ё') + 'лка сияет огнями! Решено ' + solved + ' из ' + total + ' задач, на ветках — ' + awarded + ' ' + toyWord + '. Отличная работа!';
        } else if (stars === 2) {
          el.resultSubtitle.textContent = (name ? name + ', ё' : 'Ё') + 'лка уже очень нарядная: решено ' + solved + ' из ' + total + ' задач, на ветках — ' + awarded + ' ' + toyWord + '. Попробуй пройти уровень ещё раз — и ёлка засверкает на все три звезды!';
        } else {
          el.resultSubtitle.textContent = (name ? name + ', ё' : 'Ё') + 'лка украшена, а главное — ты потренировался решать задачи: решено ' + solved + ' из ' + total + ' задач. Попробуй ещё раз, с каждой попыткой получается лучше!';
        }
      } else {
        if (stars === 3) {
          el.resultSubtitle.textContent = (name ? name + ', ё' : 'Ё') + 'лка разряжена, игрушки аккуратно лежат в коробке! Решено ' + solved + ' из ' + total + ' задач, снято ' + awarded + ' ' + toyWord + '. Праздник закончился, а математика осталась с тобой!';
        } else if (stars === 2) {
          el.resultSubtitle.textContent = (name ? name + ', п' : 'П') + 'очти все игрушки уже в коробке: решено ' + solved + ' из ' + total + ' задач, снято ' + awarded + ' ' + toyWord + '. Попробуй ещё раз — и порядок будет идеальным!';
        } else {
          el.resultSubtitle.textContent = (name ? name + ', и' : 'И') + 'грушки понемногу перебираются в коробку: решено ' + solved + ' из ' + total + ' задач. Начало положено — попробуй ещё раз!';
        }
      }
    }

    if (el.resultStars) {
      el.resultStars.setAttribute('aria-label', 'Оценка: ' + stars + ' из 3 звёзд');
      el.resultStars.innerHTML = '';
      for (let i = 0; i < 3; i++) {
        const s = document.createElement('span');
        s.className = 'star' + (i < stars ? ' is-on' : '');
        s.setAttribute('aria-hidden', 'true');
        s.textContent = '★';
        el.resultStars.appendChild(s);
      }
    }

    if (el.resultTree) {
      el.resultTree.innerHTML = W.treeSvgMarkup({
        total: total,
        mode: MODE,
        awarded: awarded,
        animate: false,
        idPrefix: 'resTree',
        label: IS_DECORATE ? 'Наряженная ёлка' : 'Ёлка, с которой сняли игрушки'
      });
    }
    if (el.resultTreeCaption) {
      el.resultTreeCaption.textContent = IS_DECORATE
        ? 'На ёлке ' + awarded + ' из ' + total + ' ' + toyWord
        : 'На ёлке осталось ' + (total - awarded) + ' из ' + total + ' ' + plural(total - awarded, ['игрушка', 'игрушки', 'игрушек']);
    }

    if (el.resScore) el.resScore.textContent = String(score);
    if (el.resScoreLabel) el.resScoreLabel.textContent = 'из ' + max + ' ' + pointsWord(max);
    if (el.resToys) el.resToys.textContent = awarded + ' из ' + total;
    if (el.resToysLabel) el.resToysLabel.textContent = IS_DECORATE ? 'игрушек на ёлке' : 'игрушек в коробке';
    if (el.resHints) el.resHints.textContent = String(state.hintsUsed);
    if (el.resChecks) el.resChecks.textContent = String(state.checksTotal);

    if (el.resultRecord) {
      el.resultRecord.className = 'record-banner' + (isRecord ? ' is-record' : '');
      if (isRecord) {
        el.resultRecord.innerHTML = '<span class="record-ico" aria-hidden="true">🏆</span><span>' +
          (prev
            ? '<b>Новый рекорд!</b> Раньше было ' + prev.score + ' ' + pointsWord(prev.score) + ', теперь — <b>' + score + ' ' + pointsWord(score) + '.</b>'
            : '<b>Первый рекорд!</b> Твой лучший результат — <b>' + score + ' ' + pointsWord(score) + '.</b>') +
          '</span>';
      } else {
        el.resultRecord.innerHTML = '<span class="record-ico" aria-hidden="true">⭐</span><span>Твой лучший результат: <b>' +
          prev.score + ' ' + pointsWord(prev.score) + '</b>. Сыграй ещё раз, чтобы его побить!</span>';
      }
    }

    showScreen('result');
    if (el.resultTitle) {
      try { el.resultTitle.focus({ preventScroll: true }); } catch (e) { /* не критично */ }
    }
    sfx('win');
    launchConfetti({
      count: 70 + stars * 35,
      origins: [
        { x: window.innerWidth * 0.22, y: window.innerHeight * 0.68 },
        { x: window.innerWidth * 0.78, y: window.innerHeight * 0.68 }
      ]
    });
    track('level_complete', {
      mode: MODE,
      level: state.level,
      score: score,
      max: max,
      stars: stars,
      awarded: awarded,
      hints: state.hintsUsed,
      checks: state.checksTotal
    });
  }

  function shareResult() {
    if (!state.tasks) return;
    const total = state.tasks.length;
    const max = total * RULES.taskMaxPoints;
    const ratio = max ? state.totalScore / max : 0;
    const stars = ratio >= 0.9 ? 3 : ratio >= 0.6 ? 2 : 1;
    const toyText = IS_DECORATE
      ? state.awarded + ' из ' + total + ' ' + plural(total, ['игрушки', 'игрушек', 'игрушек']) + ' на ёлке'
      : state.awarded + ' из ' + total + ' ' + plural(total, ['игрушки', 'игрушек', 'игрушек']) + ' в коробке';
    const title = 'Игра «' + (DATA.gameTitle || 'Наряди ёлку') + '»';
    const text = 'Мой результат в игре «' + (DATA.gameTitle || 'Наряди ёлку') + '»: ' +
      state.totalScore + ' из ' + max + ' ' + pointsWord(max) + ', ' + toyText + ', звёзд: ' + stars + ' из 3.';
    const url = location.href.split('#')[0];
    const doneTrack = function () { track('result_shared', { mode: MODE, level: state.level, score: state.totalScore }); };

    const fallback = function () {
      copyText(text + ' ' + url).then(function (ok) {
        if (ok) {
          toast('Результат скопирован — отправь его друзьям или учителю!');
          doneTrack();
        } else {
          toast('Не удалось скопировать. Сделай скриншот экрана — и покажи его друзьям или учителю!');
        }
      });
    };

    if (navigator.share) {
      navigator.share({ title: title, text: text, url: url }).then(doneTrack, function (err) {
        if (err && err.name === 'AbortError') return;
        fallback();
      });
    } else {
      fallback();
    }
  }

  /* ---------------------------- Запуск и экраны ---------------------------- */

  function showScreen(name) {
    ['start', 'game', 'result'].forEach(function (key) {
      const scr = el.screens[key];
      if (scr) scr.hidden = key !== name;
    });
    document.body.dataset.screen = name;
    window.scrollTo(0, 0);
  }

  function startGame(levelId) {
    if (!isLevelAvailable(levelId)) {
      toast(DATA.comingSoon
        ? '«Разряди ёлку» откроется после 7 января — пока поиграй в «Наряди ёлку»!'
        : 'Этот уровень ещё готовится — скоро откроем!');
      return;
    }
    if (state.current && state.current.photo) {
      try { state.current.photo.revoke(); } catch (e) { /* не критично */ }
    }
    clearTimeout(state.overlayTimer);
    if (el.overlay) el.overlay.hidden = true;
    state.transitioning = false;
    state.overlayTimer = null;

    const tasks = TASKS_BY_LEVEL[levelId];
    state.level = levelId;
    state.name = el.nameInput ? el.nameInput.value.trim().slice(0, 20) : '';
    if (state.name) writeStorage(KEYS.name, state.name);
    state.tasks = tasks;
    state.index = 0;
    state.totalScore = 0;
    state.solvedBySelf = 0;
    state.awarded = 0;
    state.hintsUsed = 0;
    state.checksTotal = 0;
    state.current = null;
    state.lastResult = null;
    state.results = tasks.map(function () { return null; });

    buildHudBar();
    renderTree(false);
    showScreen('game');
    renderTask();
    track('game_start', { mode: MODE, level: levelId, tasks: tasks.length });
  }

  function goStart() {
    clearTimeout(state.overlayTimer);
    state.overlayTimer = null;
    if (el.overlay) el.overlay.hidden = true;
    state.transitioning = false;
    if (state.current && state.current.photo) {
      try { state.current.photo.revoke(); } catch (e) { /* не критично */ }
    }
    state.current = null;
    if (!isLevelAvailable(state.level)) state.level = firstAvailableLevel();
    renderLevels();
    updateStartUI();
    showScreen('start');
    const active = el.levelList.querySelector('.level-btn.is-active') || el.levelList.querySelector('.level-btn');
    if (active) { try { active.focus({ preventScroll: true }); } catch (e) { /* не критично */ } }
  }

  /* ----------------------------- Слушатели --------------------------------- */

  function bindEvents() {
    if (el.btnStart) {
      el.btnStart.addEventListener('click', function () {
        if (!isLevelAvailable(state.level)) {
          toast(DATA.comingSoon
            ? '«Разряди ёлку» откроется после 7 января — пока поиграй в «Наряди ёлку»!'
            : 'Уровень ещё готовится — скоро откроем!');
          return;
        }
        sfx('tap');
        startGame(state.level);
      });
    }
    if (el.nameInput) {
      el.nameInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') {
          e.preventDefault();
          if (el.btnStart && !el.btnStart.disabled) el.btnStart.click();
        }
      });
      el.nameInput.addEventListener('input', function () {
        const clean = el.nameInput.value.slice(0, 20);
        if (clean !== el.nameInput.value) el.nameInput.value = clean;
        writeStorage(KEYS.name, clean.trim());
      });
    }
    if (el.btnSoundStart) el.btnSoundStart.addEventListener('click', function () { setSound(!state.soundOn); });
    if (el.btnSoundGame) el.btnSoundGame.addEventListener('click', function () { setSound(!state.soundOn); });

    if (el.btnCheck) el.btnCheck.addEventListener('click', checkAnswer);
    if (el.btnHint) el.btnHint.addEventListener('click', useHint);
    if (el.btnSolution) el.btnSolution.addEventListener('click', revealSolution);
    if (el.btnNext) el.btnNext.addEventListener('click', goNext);

    if (el.overlay) {
      el.overlay.addEventListener('click', function () {
        if (state.transitioning) finishTransition();
      });
    }
    if (el.btnHome) el.btnHome.addEventListener('click', goStart);
    if (el.btnAgain) el.btnAgain.addEventListener('click', function () { sfx('tap'); startGame(state.level); });
    if (el.btnChange) el.btnChange.addEventListener('click', goStart);
    if (el.btnShare) el.btnShare.addEventListener('click', shareResult);

    document.addEventListener('click', function (e) {
      const target = e.target && e.target.closest ? e.target : null;
      if (!target) return;
      const contact = target.closest('.contact-btn');
      if (contact) {
        track('contact_click', { channel: contact.dataset.channel || 'unknown', mode: MODE });
        return;
      }
      const sw = target.closest('.switch-link');
      if (sw) {
        if (sw.classList.contains('is-current') || sw.getAttribute('aria-current') === 'page') return;
        track('game_switch', { to: sw.dataset.game || '', from: MODE });
        return;
      }
      const hintLink = target.closest('.switch-hint a');
      if (hintLink) {
        track('game_switch', { to: hintLink.dataset.game || '', from: MODE });
      }
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape' && state.transitioning) finishTransition();
    });
  }

  function boot() {
    state.soundOn = readStorage(KEYS.sound) !== '0';
    applySoundUI();
    const savedName = readStorage(KEYS.name);
    if (el.nameInput && savedName) el.nameInput.value = savedName.slice(0, 20);
    state.level = firstAvailableLevel();
    renderLevels();
    updateStartUI();
    bindEvents();
    showScreen('start');
  }

  boot();
})();
