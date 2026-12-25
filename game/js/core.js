/*
 * «Наряди ёлку» / «Разряди ёлку» — чистые функции проверки ответов и виджетов.
 * Используются движком игры и автотестами (tests/quest.test.html).
 */
(function (root) {
  'use strict';

  /* ------------------------------ Ответы ---------------------------------- */

  function cleanNumber(raw) {
    return String(raw == null ? '' : raw)
      .replace(/[\s\u00A0\u202F\u2009]/g, '')
      .replace(/[^\d]/g, '');
  }

  function numberValue(raw) {
    const s = cleanNumber(raw);
    if (!s) return null;
    return parseInt(s, 10);
  }

  function normalizeText(raw) {
    return String(raw == null ? '' : raw)
      .toLowerCase()
      .replace(/ё/g, 'е')
      .replace(/[^a-zа-я0-9]+/g, ' ')
      .trim()
      .replace(/\s+/g, ' ');
  }

  function fieldType(field) {
    return (field && field.type) || 'number';
  }

  function fieldAccept(field) {
    return field && Array.isArray(field.accept) ? field.accept : [];
  }

  function isFieldEmpty(field, rawValue) {
    const type = fieldType(field);
    if (type === 'choice') return rawValue == null || String(rawValue) === '';
    if (type === 'text') return normalizeText(rawValue) === '';
    return numberValue(rawValue) == null;
  }

  function isFieldCorrect(field, rawValue) {
    const type = fieldType(field);
    const accept = fieldAccept(field);
    if (!accept.length) return false;
    if (type === 'number') {
      const value = numberValue(rawValue);
      if (value == null) return false;
      return accept.some(function (a) { return numberValue(a) === value; });
    }
    const value = normalizeText(rawValue);
    if (!value) return false;
    return accept.some(function (a) { return normalizeText(a) === value; });
  }

  // Что показать в поле, если открыт разбор решения.
  function revealValue(field) {
    const accept = fieldAccept(field);
    return accept.length ? String(accept[0]) : '';
  }

  /* ----------------------------- Разрезание ------------------------------- */

  // kind: 'v' — вертикальная линия между (r,c) и (r,c+1); 'h' — горизонтальная между (r,c) и (r+1,c).
  function cutEdgeKey(kind, r, c) {
    return kind + '-' + r + '-' + c;
  }

  function hasEdge(edges, key) {
    if (!edges) return false;
    if (typeof edges.has === 'function') return edges.has(key);
    return !!edges[key];
  }

  // Разбиение прямоугольной сетки rows × cols на связные части.
  // Рёбра-стенки: 'v-r-c' — между (r,c) и (r,c+1); 'h-r-c' — между (r,c) и (r+1,c).
  function rectComponents(rows, cols, edges) {
    const total = rows * cols;
    const comp = new Array(total).fill(-1);
    const comps = [];
    for (let start = 0; start < total; start++) {
      if (comp[start] !== -1) continue;
      const id = comps.length;
      const cells = [];
      const stack = [start];
      comp[start] = id;
      while (stack.length) {
        const idx = stack.pop();
        const r = Math.floor(idx / cols);
        const c = idx % cols;
        cells.push([r, c]);

        if (c + 1 < cols && !hasEdge(edges, cutEdgeKey('v', r, c))) {
          const ni = idx + 1;
          if (comp[ni] === -1) { comp[ni] = id; stack.push(ni); }
        }
        if (c - 1 >= 0 && !hasEdge(edges, cutEdgeKey('v', r, c - 1))) {
          const ni = idx - 1;
          if (comp[ni] === -1) { comp[ni] = id; stack.push(ni); }
        }
        if (r + 1 < rows && !hasEdge(edges, cutEdgeKey('h', r, c))) {
          const ni = idx + cols;
          if (comp[ni] === -1) { comp[ni] = id; stack.push(ni); }
        }
        if (r - 1 >= 0 && !hasEdge(edges, cutEdgeKey('h', r - 1, c))) {
          const ni = idx - cols;
          if (comp[ni] === -1) { comp[ni] = id; stack.push(ni); }
        }
      }
      cells.sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; });
      comps.push(cells);
    }
    const partOf = new Array(total);
    comps.forEach(function (cells, ci) {
      cells.forEach(function (p) { partOf[p[0] * cols + p[1]] = ci; });
    });
    return { count: comps.length, comps: comps, partOf: partOf };
  }

  // Квадратная сетка size × size — частный случай прямоугольной.
  function cutComponents(size, edges) {
    return rectComponents(size, size, edges);
  }

  // Границы частей для прямоугольной матрицы номеров частей rows × cols.
  function edgesFromRectAssignment(rows, cols, assign) {
    const set = new Set();
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        if (c + 1 < cols && assign[r][c] !== assign[r][c + 1]) set.add(cutEdgeKey('v', r, c));
        if (r + 1 < rows && assign[r][c] !== assign[r + 1][c]) set.add(cutEdgeKey('h', r, c));
      }
    }
    return set;
  }

  // Квадрат ли это по клеткам (стороны параллельны линиям сетки): ширина = высота, клетки заполняют весь прямоугольник.
  function squarePieceInfo(cells) {
    if (!cells || !cells.length) return { square: false, w: 0, h: 0 };
    let minR = Infinity, maxR = -Infinity, minC = Infinity, maxC = -Infinity;
    cells.forEach(function (p) {
      if (p[0] < minR) minR = p[0];
      if (p[0] > maxR) maxR = p[0];
      if (p[1] < minC) minC = p[1];
      if (p[1] > maxC) maxC = p[1];
    });
    const h = maxR - minR + 1;
    const w = maxC - minC + 1;
    return { square: w === h && cells.length === w * h, w: w, h: h };
  }

  // Разрезание прямоугольника rows × cols на targetParts квадратов (без требования одинаковости).
  function validateSquareCut(rows, cols, edges, targetParts) {
    const target = targetParts || 8;
    const info = rectComponents(rows, cols, edges);
    const pieces = info.comps.map(squarePieceInfo);
    const sizes = pieces.map(function (p) { return p.w + '×' + p.h; });
    const squareCount = pieces.filter(function (p) { return p.square; }).length;
    const allSquares = info.count > 0 && squareCount === info.count;
    return {
      ok: info.count === target && allSquares,
      count: info.count,
      target: target,
      allSquares: allSquares,
      squareCount: squareCount,
      sizes: sizes,
      comps: info.comps,
      partOf: info.partOf
    };
  }

  function canonicalShape(cells) {
    function normalize(coords) {
      let minR = Infinity, minC = Infinity;
      coords.forEach(function (p) {
        if (p[0] < minR) minR = p[0];
        if (p[1] < minC) minC = p[1];
      });
      return coords
        .map(function (p) { return [p[0] - minR, p[1] - minC]; })
        .sort(function (a, b) { return a[0] - b[0] || a[1] - b[1]; })
        .map(function (p) { return p.join(','); })
        .join(';');
    }
    // Все 8 симметрий квадрата: повороты и отражения.
    const transforms = [
      function (p) { return [p[0], p[1]]; },
      function (p) { return [p[0], -p[1]]; },
      function (p) { return [-p[0], p[1]]; },
      function (p) { return [-p[0], -p[1]]; },
      function (p) { return [p[1], p[0]]; },
      function (p) { return [p[1], -p[0]]; },
      function (p) { return [-p[1], p[0]]; },
      function (p) { return [-p[1], -p[0]]; }
    ];
    let best = null;
    transforms.forEach(function (fn) {
      const key = normalize(cells.map(fn));
      if (best === null || key < best) best = key;
    });
    return best;
  }

  // Разрез задан множеством/объектом рёбер-стенок. Части одинаковы с точностью до поворота и отражения.
  function validateCut(size, chips, edges) {
    const info = cutComponents(size, edges);
    const sameSize = info.comps.every(function (cells) { return cells.length === 4; });
    const shapes = info.comps.map(canonicalShape);
    const equalShapes = shapes.length === 4 && shapes.every(function (s) { return s === shapes[0]; });
    const chipCounts = info.comps.map(function (cells) {
      return cells.reduce(function (sum, p) {
        return sum + (chips && chips[p[0]] && chips[p[0]][p[1]] ? 1 : 0);
      }, 0);
    });
    const chipSetOk = chipCounts.slice().sort(function (a, b) { return a - b; }).join(',') === '1,2,3,4';
    const ok = info.count === 4 && sameSize && equalShapes && chipSetOk;
    return {
      ok: ok,
      count: info.count,
      sameSize: sameSize,
      equalShapes: equalShapes,
      chipSetOk: chipSetOk,
      chipCounts: chipCounts,
      shapes: shapes,
      comps: info.comps,
      partOf: info.partOf
    };
  }

  // Рёбра-границы между разными частями по матрице номеров частей (квадрат size × size).
  function edgesFromAssignment(size, assign) {
    return edgesFromRectAssignment(size, size, assign);
  }

  /* ----------------------------- Переливания ------------------------------ */

  function isPourGoal(state, goal) {
    if (!Array.isArray(state) || !Array.isArray(goal) || state.length !== goal.length) return false;
    for (let i = 0; i < state.length; i++) {
      if (state[i] !== goal[i]) return false;
    }
    return true;
  }

  function pourAmount(state, caps, from, to) {
    if (from === to || from < 0 || to < 0 || from >= state.length || to >= state.length) return 0;
    return Math.max(0, Math.min(state[from], caps[to] - state[to]));
  }

  function pourState(state, caps, from, to) {
    const amount = pourAmount(state, caps, from, to);
    const next = state.slice();
    if (amount > 0) {
      next[from] -= amount;
      next[to] += amount;
    }
    return next;
  }

  function pourNeighbors(state, caps) {
    const out = [];
    for (let from = 0; from < state.length; from++) {
      if (state[from] <= 0) continue;
      for (let to = 0; to < state.length; to++) {
        if (to === from) continue;
        if (pourAmount(state, caps, from, to) > 0) out.push(pourState(state, caps, from, to));
      }
    }
    return out;
  }

  // Минимальное число переливаний (BFS по всем состояниям); -1, если цель недостижима.
  function minPourMoves(caps, start, goal) {
    if (isPourGoal(start, goal)) return 0;
    const seen = new Set([start.join(',')]);
    let frontier = [start.slice()];
    let dist = 0;
    while (frontier.length) {
      dist++;
      const next = [];
      for (let i = 0; i < frontier.length; i++) {
        const neighbours = pourNeighbors(frontier[i], caps);
        for (let j = 0; j < neighbours.length; j++) {
          const s = neighbours[j];
          const key = s.join(',');
          if (seen.has(key)) continue;
          seen.add(key);
          if (isPourGoal(s, goal)) return dist;
          next.push(s);
        }
      }
      frontier = next;
    }
    return -1;
  }

  root.NYQuestCore = {
    cleanNumber: cleanNumber,
    numberValue: numberValue,
    normalizeText: normalizeText,
    fieldType: fieldType,
    isFieldEmpty: isFieldEmpty,
    isFieldCorrect: isFieldCorrect,
    revealValue: revealValue,
    cutEdgeKey: cutEdgeKey,
    cutComponents: cutComponents,
    rectComponents: rectComponents,
    canonicalShape: canonicalShape,
    validateCut: validateCut,
    edgesFromAssignment: edgesFromAssignment,
    edgesFromRectAssignment: edgesFromRectAssignment,
    squarePieceInfo: squarePieceInfo,
    validateSquareCut: validateSquareCut,
    isPourGoal: isPourGoal,
    pourAmount: pourAmount,
    pourState: pourState,
    pourNeighbors: pourNeighbors,
    minPourMoves: minPourMoves
  };
})(window);
