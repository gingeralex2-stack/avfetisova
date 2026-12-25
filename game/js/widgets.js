/*
 * «Наряди ёлку» / «Разряди ёлку» — визуальные блоки:
 * SVG-ёлка с 20 игрушками, интерактивное разрезание, переливания
 * и рисунок треугольника.
 * Зависит от js/core.js (window.NYQuestCore).
 */
(function (root) {
  'use strict';

  const CORE = root.NYQuestCore;
  if (!CORE) {
    console.error('Не загружены функции проверки (js/core.js)');
    return;
  }

  /* ------------------------------ Ёлка ----------------------------------- */

  // 20 мест для игрушек сверху вниз, внутри контура ёлки (viewBox 0 0 280 360).
  const TREE_SLOTS = [
    { x: 140, y: 82 },
    { x: 122, y: 104 }, { x: 158, y: 104 },
    { x: 111, y: 124 }, { x: 140, y: 124 }, { x: 169, y: 124 },
    { x: 120, y: 148 }, { x: 160, y: 148 },
    { x: 106, y: 178 }, { x: 140, y: 178 }, { x: 174, y: 178 },
    { x: 118, y: 204 }, { x: 162, y: 204 },
    { x: 100, y: 234 }, { x: 140, y: 234 }, { x: 180, y: 234 },
    { x: 86, y: 266 }, { x: 122, y: 266 }, { x: 158, y: 266 }, { x: 194, y: 266 }
  ];
  const ORNAMENT_TYPES = ['ball', 'bell', 'star', 'drop'];
  const ORNAMENT_PALETTE = ['#fbbf24', '#f87171', '#7dd3fc', '#86efac', '#c4b5fd', '#fdba74', '#f9a8d4', '#fde68a'];
  const CUT_COLORS = ['#7dd3fc', '#86efac', '#fcd34d', '#f0abfc', '#fda4af', '#a5b4fc', '#fde68a', '#67e8f9'];
  const STAR_PATH = 'M0,-23 L5.7,-7.8 L21.9,-7.1 L9.1,3 L13.5,18.6 L0,9.6 L-13.5,18.6 L-9.1,3 L-21.9,-7.1 L-5.7,-7.8 Z';

  function esc(raw) {
    return String(raw == null ? '' : raw).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
    });
  }

  function ornamentSvg(type, color) {
    if (type === 'bell') {
      return '<path d="M-7 3.2 C-7 -4.5 -4.2 -8.2 0 -8.6 C4.2 -8.2 7 -4.5 7 3.2 L9.2 5.8 L-9.2 5.8 Z" fill="' + color + '" stroke="rgba(255,255,255,.55)" stroke-width=".8" stroke-linejoin="round"/>' +
        '<circle cx="0" cy="7.6" r="2.2" fill="#fde68a"/>' +
        '<path d="M-4.4 -3.6 C-4 -5.7 -2.6 -6.8 -1 -7" fill="none" stroke="rgba(255,255,255,.6)" stroke-width="1.2" stroke-linecap="round"/>';
    }
    if (type === 'star') {
      return '<path d="' + STAR_PATH + '" transform="scale(.52)" fill="' + color + '" stroke="rgba(255,255,255,.62)" stroke-width="1.6" stroke-linejoin="round"/>';
    }
    if (type === 'drop') {
      return '<path d="M0 -9.5 C5 -3.5 8 1 8 3.8 A8 8 0 1 1 -8 3.8 C-8 1 -5 -3.5 0 -9.5 Z" fill="' + color + '" stroke="rgba(255,255,255,.55)" stroke-width=".9"/>' +
        '<ellipse cx="-2.8" cy="-0.5" rx="1.7" ry="3" fill="rgba(255,255,255,.42)" transform="rotate(24 -2.8 -.5)"/>' +
        '<circle cx="0" cy="-10" r="1.7" fill="#fde68a"/>';
    }
    return '<circle cx="0" cy="0" r="9" fill="' + color + '" stroke="rgba(255,255,255,.55)" stroke-width=".9"/>' +
      '<ellipse cx="-3" cy="-3.2" rx="2.2" ry="3.4" fill="rgba(255,255,255,.45)" transform="rotate(28 -3 -3.2)"/>' +
      '<rect x="-2.6" y="-12.2" width="5.2" height="4" rx="1.2" fill="#fde68a"/>';
  }

  // mode: 'decorate' — игрушки появляются (i < awarded);
  // mode: 'undecorate' — игрушки снимаются (i >= awarded), i = awarded - 1 «улетает».
  function treeSvgMarkup(opts) {
    opts = opts || {};
    const total = Math.max(0, Math.min(TREE_SLOTS.length, opts.total == null ? TREE_SLOTS.length : opts.total));
    const mode = opts.mode === 'undecorate' ? 'undecorate' : 'decorate';
    const awarded = Math.max(0, Math.min(total, opts.awarded || 0));
    const animate = !!opts.animate;
    const prefix = opts.idPrefix || 'tree';
    const label = opts.label || (mode === 'decorate' ? 'Новогодняя ёлка' : 'Новогодняя ёлка с игрушками');
    let slots = '';

    for (let i = 0; i < total; i++) {
      const s = TREE_SLOTS[i];
      let on, isNew = false, isRemoving = false;
      if (mode === 'decorate') {
        on = i < awarded;
        isNew = animate && on && i === awarded - 1;
      } else {
        on = i >= awarded;
        isRemoving = animate && i === awarded - 1;
      }
      const cls = 'orn-slot' + (on ? ' is-on' : '') + (isNew ? ' is-new' : '') + (isRemoving ? ' is-removing' : '');
      const type = ORNAMENT_TYPES[i % ORNAMENT_TYPES.length];
      const color = ORNAMENT_PALETTE[(i * 5 + Math.floor(i / 4) * 3) % ORNAMENT_PALETTE.length];
      slots += '<g class="' + cls + '" data-slot="' + i + '" transform="translate(' + s.x + ' ' + s.y + ')">' +
        '<circle class="orn-hole" r="9.5"></circle>' +
        '<g class="orn-pop">' + ornamentSvg(type, color) + '</g>' +
        '</g>';
    }

    return '<svg class="tree-svg" viewBox="0 0 280 360" role="img" aria-label="' + esc(label) + '">' +
      '<defs>' +
        '<radialGradient id="' + prefix + 'Glow" cx="50%" cy="50%" r="50%">' +
          '<stop offset="0%" stop-color="#fde68a" stop-opacity=".55"/>' +
          '<stop offset="55%" stop-color="#fbbf24" stop-opacity=".18"/>' +
          '<stop offset="100%" stop-color="#fbbf24" stop-opacity="0"/>' +
        '</radialGradient>' +
        '<linearGradient id="' + prefix + 'Gold" x1="0" y1="0" x2="1" y2="1">' +
          '<stop offset="0%" stop-color="#fef3c7"/><stop offset="45%" stop-color="#fbbf24"/><stop offset="100%" stop-color="#ea580c"/>' +
        '</linearGradient>' +
      '</defs>' +
      '<ellipse cx="140" cy="342" rx="92" ry="10" fill="rgba(255,255,255,.08)"/>' +
      '<rect x="126" y="296" width="28" height="44" rx="6" fill="#7c4a1e"/>' +
      '<polygon points="140,148 242,308 38,308" fill="#047857" stroke="#047857" stroke-width="14" stroke-linejoin="round"/>' +
      '<polygon points="140,104 214,198 66,198" fill="#059669" stroke="#059669" stroke-width="12" stroke-linejoin="round"/>' +
      '<polygon points="140,58 186,130 94,130" fill="#10b981" stroke="#10b981" stroke-width="10" stroke-linejoin="round"/>' +
      '<path d="M104 122 Q140 136 176 122" fill="none" stroke="#fde68a" stroke-width="2.2" stroke-linecap="round" stroke-dasharray="1 9" opacity=".75"/>' +
      '<path d="M82 186 Q140 210 198 186" fill="none" stroke="#fde68a" stroke-width="2.4" stroke-linecap="round" stroke-dasharray="1 10" opacity=".75"/>' +
      '<path d="M62 288 Q140 320 218 288" fill="none" stroke="#fde68a" stroke-width="2.6" stroke-linecap="round" stroke-dasharray="1 11" opacity=".75"/>' +
      '<g class="tree-star">' +
        '<circle class="tree-star-halo" cx="140" cy="34" r="32" fill="url(#' + prefix + 'Glow)"/>' +
        '<path d="' + STAR_PATH + '" transform="translate(140 34) scale(.82)" fill="url(#' + prefix + 'Gold)" stroke="#fef3c7" stroke-width="1.5" stroke-linejoin="round"/>' +
      '</g>' +
      slots +
      '</svg>';
  }

  /* ------------------------ Интерактивное разрезание ----------------------- */

  function snowflakeSvg() {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' +
      '<g fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round">' +
        '<path d="M12 2v20M3.3 7l17.4 10M20.7 7 3.3 17"/>' +
        '<path d="M12 5.6 10 4m2 1.6L14 4M12 18.4 10 20m2-1.6L14 20M6.2 9.3 4 9.2m2.7.8L5.6 7.5M17.8 14.7l2.2.1m-2.7-.8 1.1 2.5M6.2 14.7 4 14.8m2.7-.8-1.1 2.5M17.8 9.3l2.2-.1m-2.7.8 1.1-2.5"/>' +
      '</g></svg>';
  }

  function renderCut(host, cfg) {
    const rows = Math.max(1, cfg.rows || cfg.size || 4);
    const cols = Math.max(1, cfg.cols || cfg.size || 4);
    const squareGoal = cfg.goal === 'squares';
    const targetParts = squareGoal ? Math.max(1, cfg.parts || 8) : 4;
    const chips = cfg.chips || [];
    const edges = new Set();
    let locked = false;

    function tracks(n, cellTrack) {
      const out = [];
      for (let i = 0; i < n; i++) {
        if (i) out.push('var(--edge)');
        out.push(cellTrack || '1fr');
      }
      return out.join(' ');
    }
    const wide = rows !== cols;
    const gridLabel = squareGoal
      ? 'Прямоугольник ' + rows + ' × ' + cols + ': нажимай на пунктирные линии между клетками, чтобы разрезать'
      : 'Квадрат ' + rows + ' на ' + cols + ': нажимай на пунктирные линии между клетками, чтобы разрезать';

    host.innerHTML = '<div class="cut-wrap">' +
      '<div class="cut-grid' + (wide ? ' cut-grid--wide' : '') + '" role="group" aria-label="' + gridLabel + '"></div>' +
      '<p class="cut-status" aria-live="polite"></p>' +
      '</div>';
    const wrap = host.querySelector('.cut-wrap');
    const grid = host.querySelector('.cut-grid');
    const statusEl = host.querySelector('.cut-status');
    grid.style.gridTemplateColumns = tracks(cols, '1fr');
    grid.style.gridTemplateRows = tracks(rows, wide ? 'auto' : '1fr');
    const edgeBtns = new Map();
    const cells = [];

    function setStatus(text) { statusEl.textContent = text; }
    function liveStatus() {
      const info = CORE.rectComponents(rows, cols, edges);
      if (squareGoal) {
        const v = CORE.validateSquareCut(rows, cols, edges, targetParts);
        return 'Разрезов: ' + edges.size + '. Частей: ' + v.count + ' из ' + targetParts + '. Квадратов: ' + v.squareCount + '.';
      }
      return 'Разрезов: ' + edges.size + '. Частей: ' + info.count + '. Клетки одного цвета — одна часть.';
    }
    function refresh() {
      const info = CORE.rectComponents(rows, cols, edges);
      edgeBtns.forEach(function (btn, key) {
        const cut = edges.has(key);
        btn.classList.toggle('is-cut', cut);
        btn.setAttribute('aria-pressed', String(cut));
      });
      cells.forEach(function (cell) {
        const part = info.partOf[cell.index] || 0;
        cell.el.style.setProperty('--part', CUT_COLORS[part % CUT_COLORS.length]);
      });
      if (!locked) setStatus(liveStatus());
    }
    function toggle(key) {
      if (locked) return;
      if (edges.has(key)) edges.delete(key);
      else edges.add(key);
      refresh();
    }
    function addEdge(kind, r, c) {
      const key = CORE.cutEdgeKey(kind, r, c);
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'cut-edge cut-edge--' + kind;
      btn.dataset.edge = key;
      btn.setAttribute('aria-pressed', 'false');
      btn.title = 'Разрез по линии сетки';
      if (kind === 'v') {
        btn.style.gridRow = String(2 * r + 1);
        btn.style.gridColumn = String(2 * c + 2);
        btn.setAttribute('aria-label', 'Разрез между клетками: ряд ' + (r + 1) + ', столбцы ' + (c + 1) + ' и ' + (c + 2));
      } else {
        btn.style.gridRow = String(2 * r + 2);
        btn.style.gridColumn = String(2 * c + 1);
        btn.setAttribute('aria-label', 'Разрез между клетками: столбец ' + (c + 1) + ', ряды ' + (r + 1) + ' и ' + (r + 2));
      }
      btn.addEventListener('click', function () { toggle(key); });
      edgeBtns.set(key, btn);
      grid.appendChild(btn);
    }

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const hasChip = !!(chips[r] && chips[r][c]);
        const cell = document.createElement('div');
        cell.className = 'cut-cell';
        cell.style.gridRow = String(2 * r + 1);
        cell.style.gridColumn = String(2 * c + 1);
        cell.setAttribute('role', 'img');
        cell.setAttribute('aria-label', squareGoal
          ? 'Клетка: ряд ' + (r + 1) + ', столбец ' + (c + 1)
          : 'Клетка ряд ' + (r + 1) + ', столбец ' + (c + 1) + (hasChip ? ', снежинка' : ', пусто'));
        if (hasChip) cell.innerHTML = snowflakeSvg();
        grid.appendChild(cell);
        cells.push({ el: cell, index: r * cols + c });
      }
    }
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols - 1; c++) addEdge('v', r, c);
    }
    for (let r = 0; r < rows - 1; r++) {
      for (let c = 0; c < cols; c++) addEdge('h', r, c);
    }
    refresh();

    function verdictReason(v) {
      if (v.count !== 4) return 'Получилось частей: ' + v.count + ', а нужно ровно 4.';
      if (!v.sameSize) return 'Части разного размера — в каждой должно быть по 4 клетки.';
      if (!v.equalShapes) return 'Формы частей разные. Нужны четыре одинаковые фигуры (с точностью до поворота и отражения).';
      if (!v.chipSetOk) return 'В частях должно быть 1, 2, 3 и 4 снежинки, а сейчас: ' + v.chipCounts.slice().sort(function (a, b) { return a - b; }).join(', ') + '.';
      return '';
    }
    function squareVerdictReason(v) {
      if (v.count !== targetParts) return 'Получилось частей: ' + v.count + ', а нужно ровно ' + targetParts + '.';
      if (!v.allSquares) {
        return 'Не все части — квадраты. Сейчас получились части таких размеров: ' + v.sizes.join(', ') +
          '. Квадрат должен быть одинаковым по ширине и высоте.';
      }
      return '';
    }

    return {
      precheck: function () {
        if (!edges.size) return 'Сначала сделай разрезы на рисунке: нажимай на пунктирные линии между клетками.';
        return null;
      },
      validate: function () {
        if (squareGoal) {
          const v = CORE.validateSquareCut(rows, cols, edges, targetParts);
          if (v.ok) return { ok: true, reason: '' };
          const squareReason = squareVerdictReason(v);
          setStatus(squareReason);
          return { ok: false, reason: squareReason };
        }
        const v = CORE.validateCut(rows, chips, edges);
        if (v.ok) return { ok: true, reason: '' };
        const reason = verdictReason(v);
        setStatus(reason);
        return { ok: false, reason: reason };
      },
      lock: function (message) {
        locked = true;
        wrap.classList.add('is-solved');
        edgeBtns.forEach(function (btn) { btn.disabled = true; });
        setStatus(message || (squareGoal
          ? 'Готово! Прямоугольник разрезан на ' + targetParts + ' квадратов.'
          : 'Готово! Четыре одинаковые части, в них 1, 2, 3 и 4 снежинки.'));
      },
      reveal: function () {
        edges.clear();
        if (cfg.solution) {
          const solutionEdges = squareGoal
            ? CORE.edgesFromRectAssignment(rows, cols, cfg.solution)
            : CORE.edgesFromAssignment(rows, cfg.solution);
          solutionEdges.forEach(function (k) { edges.add(k); });
        }
        refresh();
        this.lock(squareGoal
          ? 'Подходящий разрез показан: ' + targetParts + ' квадратов.'
          : 'Подходящий разрез показан: четыре одинаковые части, в них 1, 2, 3 и 4 снежинки.');
      },
      focus: function () {
        const first = edgeBtns.values().next().value;
        if (first && !first.disabled) first.focus();
      }
    };
  }

  /* ------------------------------ Переливания ------------------------------ */

  function renderPour(host, cfg) {
    const caps = cfg.capacities.slice();
    const unit = cfg.unit || 'унц.';
    const unitOf = cfg.unit ? unit : 'унций';
    const names = Array.isArray(cfg.names) && cfg.names.length === caps.length
      ? cfg.names.slice()
      : caps.map(function (c, i) { return 'Сосуд ' + (i + 1); });
    const initial = cfg.initial.slice();
    const goal = cfg.goal.slice();
    let amounts = initial.slice();
    let selected = null;
    let pours = 0;
    let locked = false;
    let note = '';

    const maxCap = Math.max.apply(null, caps);
    const sizes = caps.map(function (cap) {
      const ratio = maxCap ? cap / maxCap : 1;
      return { w: Math.round(38 + 22 * ratio), h: Math.round(74 + 102 * ratio) };
    });

    host.innerHTML = '<div class="pour-wrap">' +
      '<div class="pour-vessels" role="group" aria-label="Сосуды с волшебным напитком"></div>' +
      '<div class="pour-bar">' +
        '<p class="pour-status" aria-live="polite"></p>' +
        '<div class="pour-side">' +
          '<span class="pour-counter" aria-live="polite">Переливаний: 0</span>' +
          '<button type="button" class="pour-reset">Сбросить</button>' +
        '</div>' +
      '</div>' +
      '</div>';
    const wrap = host.querySelector('.pour-wrap');
    const vesselsEl = host.querySelector('.pour-vessels');
    const statusEl = host.querySelector('.pour-status');
    const counterEl = host.querySelector('.pour-counter');
    const resetBtn = host.querySelector('.pour-reset');
    const vessels = [];

    caps.forEach(function (cap, i) {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'vessel';
      btn.dataset.index = String(i);
      btn.setAttribute('aria-pressed', 'false');
      const name = names[i];
      btn.innerHTML = '<span class="vessel-glass" style="--w:' + sizes[i].w + 'px;--h:' + sizes[i].h + 'px">' +
          '<span class="vessel-liquid" style="height:0%"></span>' +
          '<span class="vessel-amount">0</span>' +
        '</span>' +
        '<span class="vessel-name">' + esc(name) + '</span>' +
        '<span class="vessel-cap">' + cap + ' ' + unit + '</span>';
      btn.addEventListener('click', function () { onVessel(i); });
      vesselsEl.appendChild(btn);
      vessels.push({
        btn: btn,
        name: name,
        cap: cap,
        liquid: btn.querySelector('.vessel-liquid'),
        amount: btn.querySelector('.vessel-amount')
      });
    });

    function goalDescription() {
      const parts = [];
      goal.forEach(function (v, i) {
        if (v > 0) parts.push(names[i] + ' — ' + v + ' ' + unit);
      });
      return parts.join(', ');
    }
    function atGoal() { return CORE.isPourGoal(amounts, goal); }
    function defaultStatus() {
      if (atGoal()) {
        return 'Напиток разделён поровну: ' + goalDescription() + ' Нажми «Проверить».';
      }
      if (pours === 0) {
        return 'Нажимай на сосуд с напитком, затем на сосуд, куда перелить. Напиток переливается, пока источник не опустеет или приёмник не наполнится.';
      }
      return 'Переливаний: ' + pours + '. Продолжай, пока напиток не разделится на равные части.';
    }
    function say(text) {
      note = text || '';
      statusEl.textContent = note || defaultStatus();
    }
    function refresh() {
      vessels.forEach(function (v, i) {
        const sel = selected === i;
        v.btn.classList.toggle('is-selected', sel);
        v.btn.setAttribute('aria-pressed', String(sel));
        v.btn.disabled = locked;
        v.liquid.style.height = (v.cap ? (amounts[i] / v.cap) * 100 : 0) + '%';
        v.amount.textContent = String(amounts[i]);
        v.btn.setAttribute('aria-label', v.name + ': ' + amounts[i] + ' из ' + v.cap + ' ' + unitOf + (sel ? '. Выбран сосуд-источник' : ''));
      });
      wrap.classList.toggle('is-goal', atGoal());
      counterEl.textContent = 'Переливаний: ' + pours;
      resetBtn.disabled = locked || pours === 0;
      statusEl.textContent = note || defaultStatus();
    }
    function onVessel(i) {
      if (locked) return;
      note = '';
      if (selected === null) {
        if (amounts[i] <= 0) {
          refresh();
          say('В этом сосуде пусто — выбери сосуд, где есть напиток.');
          return;
        }
        selected = i;
        refresh();
        say('Выбран сосуд «' + vessels[i].name + '». Теперь нажми на сосуд, куда перелить.');
        return;
      }
      if (selected === i) {
        selected = null;
        refresh();
        return;
      }
      const from = selected;
      const to = i;
      const moved = CORE.pourAmount(amounts, caps, from, to);
      if (moved <= 0) {
        refresh();
        say(amounts[from] <= 0
          ? 'В выбранном сосуде пусто — выбери другой сосуд-источник.'
          : 'В сосуде «' + vessels[to].name + '» уже нет места. Выбери другой сосуд.');
        return;
      }
      amounts = CORE.pourState(amounts, caps, from, to);
      pours++;
      selected = null;
      refresh();
    }
    resetBtn.addEventListener('click', function () {
      if (locked) return;
      amounts = initial.slice();
      pours = 0;
      selected = null;
      note = '';
      refresh();
    });
    refresh();

    return {
      precheck: function () {
        if (atGoal()) return null;
        return 'Сначала раздели напиток поровну с помощью сосудов. Нужно получить: ' + goalDescription();
      },
      validate: function () {
        if (atGoal()) return { ok: true, reason: '' };
        return { ok: false, reason: 'Напиток ещё не разделён поровну.' };
      },
      lock: function (message) {
        locked = true;
        selected = null;
        note = message || ('Готово! Напиток разделён поровну: ' + goalDescription());
        refresh();
      },
      reveal: function () {
        amounts = goal.slice();
        pours = cfg.solutionPath ? Math.max(0, cfg.solutionPath.length - 1) : 6;
        locked = true;
        selected = null;
        note = '';
        refresh();
        say('Показан один из способов: ' + pours + ' переливаний. Напиток разделён поровну: ' + goalDescription());
      }
    };
  }

  /* ------------------------ Интерактивные весы ---------------------------- */

  function renderWeigh(host, cfg) {
    const stagesCfg = Array.isArray(cfg && cfg.stages) ? cfg.stages : [];
    const stages = stagesCfg.map(function (c, i) {
      const total = Math.max(1, c.total | 0);
      return {
        index: i,
        total: total,
        fake: Math.min(total, Math.max(1, c.fake | 0)),
        max: Math.max(1, c.maxWeighings | 0),
        revealText: c.revealText || '',
        suspects: Array.from({ length: total }, function (_, k) { return k + 1; }),
        used: 0,
        found: false,
        foundCoin: null,
        lastView: null,
        statusKind: '',
        message: ''
      };
    });
    let active = 0;
    let locked = false;

    function plural(n, forms) {
      const n10 = Math.abs(n) % 10;
      const n100 = Math.abs(n) % 100;
      if (n10 === 1 && n100 !== 11) return forms[0];
      if (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) return forms[1];
      return forms[2];
    }
    function coinsWord(n) { return plural(n, ['монета', 'монеты', 'монет']); }
    function weighingsWord(n) { return plural(n, ['взвешивание', 'взвешивания', 'взвешиваний']); }
    function accCoins(k) {
      const n10 = k % 10, n100 = k % 100;
      return (n10 >= 2 && n10 <= 4 && (n100 < 12 || n100 > 14)) ? 'монеты' : 'монет';
    }
    function rangeText(coins) {
      if (!coins.length) return '—';
      if (coins.length <= 3) return coins.join(', ');
      return coins[0] + '–' + coins[coins.length - 1];
    }
    function outcomeText(o) {
      if (o === 'left') return 'левая чаша легче';
      if (o === 'right') return 'правая чаша легче';
      return 'чаши уравновесились';
    }
    function allFound() { return stages.every(function (s) { return s.found; }); }
    function firstNotSolved() {
      for (let i = 0; i < stages.length; i++) if (!stages[i].found) return i;
      return -1;
    }

    host.innerHTML = '<div class="weigh-wrap">' +
      '<div class="weigh-tabs" role="group" aria-label="Части задачи"></div>' +
      '<div class="weigh-stage"></div>' +
      '</div>';
    const wrap = host.querySelector('.weigh-wrap');
    const tabsEl = host.querySelector('.weigh-tabs');
    const stageEl = host.querySelector('.weigh-stage');

    function coinCircles(coins, cx) {
      if (!coins.length) return '';
      function row(list, y) {
        const n = list.length;
        return list.map(function (_, idx) {
          const x = cx + (idx - (n - 1) / 2) * 14;
          return '<circle cx="' + x + '" cy="' + y + '" r="6.5" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.4"/>' +
            '<circle cx="' + (x - 1.7).toFixed(1) + '" cy="' + (y - 1.9).toFixed(1) + '" r="1.6" fill="rgba(255,255,255,.55)"/>';
        }).join('');
      }
      return row(coins.slice(0, 5), 133) + (coins.length > 5 ? row(coins.slice(5, 10), 120) : '');
    }

    function scaleSvg(view) {
      const left = view ? view.left : [];
      const right = view ? view.right : [];
      const deg = !view ? 0 : (view.outcome === 'left' ? 7 : (view.outcome === 'right' ? -7 : 0));
      return '<svg class="weigh-svg" viewBox="0 0 460 222" role="img" aria-label="Чашечные весы: ' +
        (left.length || right.length ? outcomeText(view.outcome) : 'чаши пусты') + '">' +
        '<ellipse cx="230" cy="214" rx="118" ry="6" fill="rgba(255,255,255,.07)"/>' +
        '<rect x="152" y="196" width="156" height="14" rx="7" fill="#92400e"/>' +
        '<rect x="219" y="66" width="22" height="134" rx="8" fill="#78350f"/>' +
        '<path d="M219 80 Q192 150 219 196 M241 80 Q268 150 241 196" fill="none" stroke="#b45309" stroke-width="4" stroke-linecap="round" opacity=".85"/>' +
        '<g class="weigh-beam" style="transform: rotate(' + deg + 'deg)">' +
          '<rect x="96" y="58" width="268" height="8" rx="4" fill="#fbbf24" stroke="#fef3c7" stroke-width="1.5"/>' +
          '<circle cx="100" cy="62" r="6" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>' +
          '<circle cx="360" cy="62" r="6" fill="#fde68a" stroke="#b45309" stroke-width="1.5"/>' +
          '<path d="M100 62 L58 140 M100 62 L142 140" fill="none" stroke="rgba(226,232,240,.7)" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M360 62 L318 140 M360 62 L402 140" fill="none" stroke="rgba(226,232,240,.7)" stroke-width="2.4" stroke-linecap="round"/>' +
          '<path d="M54 140 H146 L134 162 H66 Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="2" stroke-linejoin="round"/>' +
          '<path d="M314 140 H406 L394 162 H326 Z" fill="#94a3b8" stroke="#e2e8f0" stroke-width="2" stroke-linejoin="round"/>' +
          coinCircles(left, 100) + coinCircles(right, 360) +
        '</g>' +
        '<circle cx="230" cy="62" r="11" fill="#fbbf24" stroke="#fef3c7" stroke-width="2"/>' +
        '<circle cx="230" cy="62" r="3.6" fill="#7c2d12"/>' +
        '<text x="100" y="186" text-anchor="middle" fill="#94a3b8" font-size="12" font-family="Rubik, Segoe UI, sans-serif">левая чаша</text>' +
        '<text x="360" y="186" text-anchor="middle" fill="#94a3b8" font-size="12" font-family="Rubik, Segoe UI, sans-serif">правая чаша</text>' +
        '</svg>';
    }

    function getOptions(st) {
      const n = st.suspects.length;
      const out = [];
      if (n === 3) {
        const s = st.suspects;
        [[s[0], s[1]], [s[1], s[2]], [s[0], s[2]]].forEach(function (pair) {
          out.push({
            left: [pair[0]],
            right: [pair[1]],
            title: 'Взвесить монеты ' + pair[0] + ' и ' + pair[1],
            sub: 'по 1 монете на чашу'
          });
        });
        return out;
      }
      const target = Math.max(1, Math.round(n / 3));
      [target - 1, target, target + 1].forEach(function (k) {
        if (k < 1 || 2 * k > n) return;
        const left = st.suspects.slice(0, k);
        const right = st.suspects.slice(k, 2 * k);
        out.push({
          left: left,
          right: right,
          title: 'По ' + k + ' ' + accCoins(k) + ' на чашу',
          sub: rangeText(left) + '  и  ' + rangeText(right)
        });
      });
      return out;
    }

    function doWeigh(action) {
      if (locked) return;
      const st = stages[active];
      if (!st || st.found) return;
      const left = action.left.slice();
      const right = action.right.slice();
      const n = st.suspects.length;
      const k = left.length;
      let outcome = 'level';
      if (left.indexOf(st.fake) >= 0) outcome = 'left';
      else if (right.indexOf(st.fake) >= 0) outcome = 'right';
      const remainingAfter = st.max - st.used - 1;
      const cap = Math.pow(3, remainingAfter);
      const valid = remainingAfter >= 0 && k <= cap && (n - 2 * k) <= cap;
      st.lastView = { left: left, right: right, outcome: outcome };
      if (!valid) {
        const worst = Math.max(k, n - 2 * k);
        st.statusKind = 'warn';
        st.message = 'Весы показали: ' + outcomeText(outcome) + '. Но такое взвешивание не годится: в другом случае фальшивая могла бы оказаться среди ' +
          worst + ' ' + coinsWord(worst) + ', а за ' + Math.max(0, remainingAfter) + ' ' + weighingsWord(Math.max(0, remainingAfter)) +
          ' столько монет не проверить. Раздели подозрительные монеты на три равные части и попробуй другое взвешивание.';
        renderStage();
        return;
      }
      st.used++;
      if (n === 3) {
        let foundCoin;
        if (outcome === 'left') foundCoin = left[0];
        else if (outcome === 'right') foundCoin = right[0];
        else {
          const weighed = left.concat(right);
          foundCoin = st.suspects.filter(function (c) { return weighed.indexOf(c) < 0; })[0];
        }
        st.found = true;
        st.foundCoin = foundCoin;
        st.suspects = [foundCoin];
        st.statusKind = 'good';
        st.message = 'Весы показали: ' + outcomeText(outcome) + '. Фальшивая монета — №' + foundCoin + '! Она найдена за ' +
          st.used + ' ' + weighingsWord(st.used) + '.';
        renderStage();
        return;
      }
      let nextSuspects;
      if (outcome === 'left') nextSuspects = left.slice();
      else if (outcome === 'right') nextSuspects = right.slice();
      else {
        const weighed = left.concat(right);
        nextSuspects = st.suspects.filter(function (c) { return weighed.indexOf(c) < 0; });
      }
      st.suspects = nextSuspects;
      st.statusKind = '';
      const leftRemain = st.max - st.used;
      st.message = 'Весы показали: ' + outcomeText(outcome) + '. Фальшивая монета — среди ' +
        nextSuspects.length + ' ' + coinsWord(nextSuspects.length) + ': ' + rangeText(nextSuspects) + '. ' +
        (nextSuspects.length === 3
          ? 'Осталось одно взвешивание: выбери, какие две монеты поставить на чаши.'
          : 'Осталось ' + leftRemain + ' ' + weighingsWord(leftRemain) + '. Как разделить подозрительные монеты на три равные части?');
      renderStage();
    }

    function renderTabs() {
      tabsEl.innerHTML = '';
      stages.forEach(function (st, i) {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'weigh-tab' + (i === active ? ' is-active' : '') + (st.found ? ' is-done' : '');
        b.setAttribute('aria-pressed', String(i === active));
        b.disabled = locked;
        b.innerHTML = '<span>Часть ' + (i === 0 ? 'а' : 'б') + ': ' + st.total + ' ' + coinsWord(st.total) + '</span>' +
          '<small>' + st.max + ' ' + weighingsWord(st.max) + (st.found ? ' · найдено ✓' : '') + '</small>';
        b.addEventListener('click', function () {
          if (locked) return;
          active = i;
          renderStage();
        });
        tabsEl.appendChild(b);
      });
    }

    function renderStage() {
      if (!stages.length) { stageEl.innerHTML = '<p class="weigh-status">Весы не настроены.</p>'; return; }
      const st = stages[active];
      renderTabs();
      wrap.classList.toggle('is-solved', allFound());
      const view = st.lastView;
      const leftCoins = view ? view.left : [];
      const rightCoins = view ? view.right : [];
      const remain = Math.max(0, st.max - st.used);

      let html = '<div class="weigh-head">' +
        '<b>Часть ' + (active === 0 ? 'а' : 'б') + ': ' + st.total + ' ' + coinsWord(st.total) + '</b>' +
        '<span>' + (st.found ? 'фальшивая монета найдена' : 'осталось ' + remain + ' ' + weighingsWord(remain)) + '</span>' +
        '</div>';
      html += '<div class="weigh-scene">' + scaleSvg(view) + '</div>';
      html += '<div class="weigh-pans-info">' +
        '<span>Левая чаша: ' + (leftCoins.length ? rangeText(leftCoins) + ' (' + leftCoins.length + ' ' + coinsWord(leftCoins.length) + ')' : 'пусто') + '</span>' +
        '<span>Правая чаша: ' + (rightCoins.length ? rangeText(rightCoins) + ' (' + rightCoins.length + ' ' + coinsWord(rightCoins.length) + ')' : 'пусто') + '</span>' +
        '</div>';
      let status = st.message;
      if (!status) {
        status = remain > 1
          ? 'Фальшивая монета легче настоящих. Выбери, по сколько монет положить на каждую чашу.'
          : 'Фальшивая монета легче настоящих. Выбери, какие две монеты положить на чаши.';
      }
      html += '<p class="weigh-status' + (st.statusKind ? ' is-' + st.statusKind : '') + '" aria-live="polite">' + esc(status) + '</p>';

      if (st.found) {
        const next = firstNotSolved();
        if (next >= 0) {
          html += '<button type="button" class="weigh-next" data-go="' + next + '">Перейти к части ' +
            (next === 0 ? 'а' : 'б') + ': ' + stages[next].total + ' ' + coinsWord(stages[next].total) + ' →</button>';
        } else {
          html += '<p class="weigh-final">Обе части решены! Фальшивые монеты найдены. Теперь нажми «Проверить».</p>';
        }
      } else {
        const opts = getOptions(st);
        html += '<div class="weigh-options" role="group" aria-label="Варианты взвешивания">' +
          opts.map(function (op, oi) {
            return '<button type="button" class="weigh-option" data-option="' + oi + '">' +
              '<span>' + esc(op.title) + '</span><small>' + esc(op.sub) + '</small></button>';
          }).join('') +
          '</div>';
      }

      const suspectsSet = new Set(st.suspects);
      let chips = '';
      for (let c = 1; c <= st.total; c++) {
        let cls = 'weigh-coin';
        if (st.found) cls += (c === st.foundCoin) ? ' is-fake' : ' is-out';
        else if (!suspectsSet.has(c)) cls += ' is-out';
        chips += '<span class="' + cls + '">' + c + '</span>';
      }
      html += '<div class="weigh-coins" aria-label="Монеты: подозрительные выделены цветом">' + chips + '</div>';

      stageEl.innerHTML = html;
      stageEl.querySelectorAll('.weigh-option').forEach(function (btn) {
        btn.addEventListener('click', function () {
          if (locked) return;
          const opts = getOptions(st);
          const op = opts[Number(btn.dataset.option)];
          if (op) doWeigh(op);
        });
      });
      const nextBtn = stageEl.querySelector('.weigh-next');
      if (nextBtn) {
        nextBtn.addEventListener('click', function () {
          if (locked) return;
          active = Number(nextBtn.dataset.go);
          renderStage();
        });
      }
    }

    renderStage();

    return {
      precheck: function () {
        if (allFound()) return null;
        const rest = stages.filter(function (s) { return !s.found; }).map(function (s) { return s.total + ' ' + coinsWord(s.total); });
        return 'Сначала закончи взвешивания и найди фальшивую монету. Осталось: ' + rest.join(' и ') + '.';
      },
      validate: function () {
        if (allFound()) return { ok: true, reason: '' };
        return { ok: false, reason: 'Фальшивая монета ещё не найдена во всех частях.' };
      },
      lock: function (message) {
        locked = true;
        if (message) {
          const st = stages[active];
          if (st) { st.statusKind = 'good'; st.message = message; }
        }
        renderStage();
      },
      reveal: function () {
        locked = true;
        stages.forEach(function (st) {
          const other = st.fake < st.total ? st.fake + 1 : st.fake - 1;
          st.used = st.max;
          st.found = true;
          st.foundCoin = st.fake;
          st.suspects = [st.fake];
          st.statusKind = 'good';
          st.lastView = { left: [st.fake], right: [other], outcome: 'left' };
          st.message = st.revealText || ('Фальшивая монета — №' + st.fake + '.');
        });
        active = 0;
        renderStage();
      },
      focus: function () {
        const first = stageEl.querySelector('.weigh-option') || tabsEl.querySelector('.weigh-tab');
        if (first && !first.disabled) first.focus();
      }
    };
  }

  /* --------------------------- Рисунок треугольника ------------------------ */

  function renderTriangle(host) {
    host.innerHTML = '<figure class="triangle-figure">' +
      '<svg class="triangle-svg" viewBox="0 0 660 360" role="img" aria-label="Треугольник: вершины — дома Снегурочки, Снеговика и Зайки">' +
        '<polygon points="330,58 110,300 550,300" fill="rgba(125,211,252,.08)" stroke="#7dd3fc" stroke-width="5" stroke-linejoin="round"/>' +
        '<g font-family="Rubik, Segoe UI, sans-serif" font-weight="700">' +
          '<text x="330" y="27" text-anchor="middle" fill="#fde68a" font-size="20">Снегурочка</text>' +
          '<text x="24" y="344" text-anchor="start" fill="#bae6fd" font-size="20">Снеговик</text>' +
          '<text x="636" y="344" text-anchor="end" fill="#bbf7d0" font-size="20">Зайка</text>' +
        '</g>' +
        '<g font-family="Rubik, Segoe UI, sans-serif" font-weight="800" text-anchor="middle">' +
          '<circle cx="330" cy="58" r="23" fill="#fbbf24" stroke="#fff7dc" stroke-width="4"/>' +
          '<text x="330" y="66" fill="#0b1e3f" font-size="22">С</text>' +
          '<circle cx="110" cy="300" r="23" fill="#7dd3fc" stroke="#e0f2fe" stroke-width="4"/>' +
          '<text x="110" y="306" fill="#0b1e3f" font-size="18">Сн</text>' +
          '<circle cx="550" cy="300" r="23" fill="#86efac" stroke="#dcfce7" stroke-width="4"/>' +
          '<text x="550" y="307" fill="#0b1e3f" font-size="22">З</text>' +
        '</g>' +
      '</svg>' +
      '<figcaption class="triangle-legend">' +
        '<span class="legend-item"><span class="legend-dot" style="background:#fbbf24"></span>С — Снегурочка</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:#7dd3fc"></span>Сн — Снеговик</span>' +
        '<span class="legend-item"><span class="legend-dot" style="background:#86efac"></span>З — Зайка</span>' +
      '</figcaption>' +
      '</figure>';
  }

  root.NYWidgets = {
    TREE_SLOTS: TREE_SLOTS,
    treeSvgMarkup: treeSvgMarkup,
    renderCut: renderCut,
    renderPour: renderPour,
    renderWeigh: renderWeigh,
    renderTriangle: renderTriangle
  };
})(window);
