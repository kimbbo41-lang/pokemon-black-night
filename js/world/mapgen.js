/* ─────────────────────────────────────────────────────────────────────
   맵 생성기

   손으로 20×16 격자를 그리면 '넓은 땅'이 나오지 않는다. 그래서 큰 맵은
   짧은 명세에서 찍어낸다. 난수는 시드를 고정했으므로 맵은 항상 똑같다.

   쓰는 법
     genMap({
       place: 'postwick', w: 56, h: 40, seed: 11,
       terrain: [                       // 지형 덩어리 (뒤에 쓴 것이 위에 덮인다)
         { t: 'forest', x: 0,  y: 0,  w: 56, h: 5  },
         { t: 'tall',   x: 6,  y: 12, w: 14, h: 9  },
         { t: 'water',  x: 34, y: 24, w: 16, h: 10 },
       ],
       roads: [ [[28,0],[28,20]], [[8,20],[48,20]] ],   // 길 (꺾임점 목록)
       huts:  [ { x: 8, y: 14, w: 7, h: 5, door: 3 } ], // door = 왼쪽에서 몇 번째 칸
       props: [ { t: 'sign', x: 10, y: 22 } ],
       exits: [ { x: 28, y: 0, to: 'route1', tx: 28, ty: 46 } ],
     })
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/* ===== 고정 난수 ===== */
function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/* ===== 맵 마무리 =====
   행 길이를 맞추고, 지명·조우표를 galar.js 에서 끌어온다.
   genMap/genRoom 뿐 아니라 손으로 쓴 맵도 이 함수를 거친다. */
function mkMap(def) {
  const w = Math.max(...def.tiles.map(r => r.length));
  const fill = def.indoor ? 'W' : '#';
  def.tiles = def.tiles.map(r => r.padEnd(w, fill));
  if (def.place) {
    if (!def.name) def.name = PLACES[def.place].ko;
    if (!def.encounters && ENCOUNTERS[def.place]) def.encounters = ENCOUNTERS[def.place];
  }
  return def;
}

/* ===== 격자 도구 ===== */

function gridNew(w, h, ch) {
  return Array.from({ length: h }, () => new Array(w).fill(ch));
}

function gset(g, x, y, ch) {
  if (y < 0 || y >= g.length) return;
  if (x < 0 || x >= g[0].length) return;
  g[y][x] = ch;
}

function gget(g, x, y) {
  if (y < 0 || y >= g.length) return null;
  if (x < 0 || x >= g[0].length) return null;
  return g[y][x];
}

/** 네모 칠하기 */
function gRect(g, x, y, w, h, ch) {
  for (let j = y; j < y + h; j++) {
    for (let i = x; i < x + w; i++) gset(g, i, j, ch);
  }
}

/**
 * 울퉁불퉁한 덩어리. 네모를 그대로 칠하면 인공적으로 보인다.
 * 가장자리를 난수로 깎아 자연스러운 모양을 만든다.
 */
function gBlob(g, rng, x, y, w, h, ch, softness) {
  const soft = softness == null ? 0.55 : softness;
  const cx = x + w / 2, cy = y + h / 2;
  const rx = w / 2, ry = h / 2;
  for (let j = y - 1; j < y + h + 1; j++) {
    for (let i = x - 1; i < x + w + 1; i++) {
      const dx = (i - cx) / rx, dy = (j - cy) / ry;
      const d = Math.sqrt(dx * dx + dy * dy);
      // 가장자리에 가까울수록 빠질 확률이 올라간다
      if (d <= 1 - soft * 0.25 || (d <= 1.05 && rng() > (d - (1 - soft)) * 2)) {
        gset(g, i, j, ch);
      }
    }
  }
}

/** 길 — 꺾임점을 따라 폭 width 로 깐다 */
function gRoad(g, pts, ch, width) {
  const w = width || 2;
  const half = Math.floor(w / 2);
  const put = (x, y) => {
    for (let j = 0; j < w; j++) {
      for (let i = 0; i < w; i++) gset(g, x + i - half, y + j - half, ch);
    }
  };
  for (let k = 0; k < pts.length - 1; k++) {
    let [x1, y1] = pts[k];
    const [x2, y2] = pts[k + 1];
    // 가로 먼저, 세로 나중 (ㄱ자)
    const sx = Math.sign(x2 - x1), sy = Math.sign(y2 - y1);
    while (x1 !== x2) { put(x1, y1); x1 += sx; }
    while (y1 !== y2) { put(x1, y1); y1 += sy; }
    put(x1, y1);
  }
}

/* ===== 지형 종류 ===== */
// t → [주 타일, 섞어 넣을 타일, 섞는 비율]
const TERRAIN = {
  grass:  ['.', 'f', 0.03],
  tall:   [',', ',', 0],
  forest: ['#', '.', 0.12],
  water:  ['~', '~', 0],
  rock:   ['R', '.', 0.18],
  sand:   ['=', '=', 0],
  floor:  ['F', 'F', 0],
};


/* ===== 끊긴 곳 잇기 =====
   큰 맵에서는 건물이 큰길 위에 얹히거나 호수가 길을 가르면서
   '걸어서 못 가는 섬'이 쉽게 생긴다. 좌표를 일일이 고치는 대신,
   생성 직후에 끊긴 구역을 찾아 길을 뚫어 잇는다. */

function componentsOf(g) {
  const h = g.length, w = g[0].length;
  const comp = Array.from({ length: h }, () => new Array(w).fill(-1));
  const sizes = [];
  const passable = (x, y) => {
    const t = TILES[g[y][x]];
    return t && t.pass;
  };
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (comp[y][x] >= 0 || !passable(x, y)) continue;
      const id = sizes.length;
      let n = 0;
      const st = [[x, y]];
      comp[y][x] = id;
      while (st.length) {
        const [cx, cy] = st.pop();
        n++;
        for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
          const nx = cx + dx, ny = cy + dy;
          if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
          if (comp[ny][nx] >= 0 || !passable(nx, ny)) continue;
          comp[ny][nx] = id;
          st.push([nx, ny]);
        }
      }
      sizes.push(n);
    }
  }
  return { comp, sizes };
}

/** from 에서 목표 구역까지 가장 짧은 길을 뚫는다 (건물은 피해 간다) */
function carvePathTo(g, from, comp, targetIds) {
  const h = g.length, w = g[0].length;
  const prev = new Map();
  const key = (x, y) => y * w + x;
  const q = [from];
  const seen = new Set([key(from[0], from[1])]);
  let hit = null;
  for (let i = 0; i < q.length && !hit; i++) {
    const [x, y] = q[i];
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 1 || ny < 1 || nx >= w - 1 || ny >= h - 1) continue;
      const k = key(nx, ny);
      if (seen.has(k)) continue;
      const ch = g[ny][nx];
      if (ch === 'B') continue;               // 건물은 뚫지 않는다
      seen.add(k);
      prev.set(k, [x, y]);
      if (targetIds.has(comp[ny][nx])) { hit = [nx, ny]; break; }
      q.push([nx, ny]);
    }
  }
  if (!hit) return false;
  let cur = hit;
  while (cur) {
    const [x, y] = cur;
    if (g[y][x] !== 'D' && g[y][x] !== 'B') g[y][x] = '=';
    cur = prev.get(key(x, y));
    if (cur && cur[0] === from[0] && cur[1] === from[1]) break;
  }
  const [fx, fy] = from;
  if (g[fy][fx] !== 'D' && g[fy][fx] !== 'B') g[fy][fx] = '=';
  return true;
}

/**
 * anchors 가 모두 서로 걸어서 닿도록 만든다.
 * 가장 많은 anchor 를 품은 구역을 '본토'로 보고, 나머지를 본토에 잇는다.
 */
function ensureConnected(g, anchors) {
  for (let pass = 0; pass < 6; pass++) {
    const { comp } = componentsOf(g);
    const idOf = ([x, y]) => (comp[y] && comp[y][x] != null) ? comp[y][x] : -1;
    const count = new Map();
    for (const a of anchors) {
      const id = idOf(a);
      if (id >= 0) count.set(id, (count.get(id) || 0) + 1);
    }
    if (count.size <= 1) return true;
    let main = -1, best = -1;
    for (const [id, n] of count) if (n > best) { best = n; main = id; }
    const targets = new Set([main]);
    let fixed = false;
    for (const a of anchors) {
      const id = idOf(a);
      if (id < 0 || id === main) continue;
      if (carvePathTo(g, a, comp, targets)) { fixed = true; break; }
    }
    if (!fixed) return false;
  }
  return false;
}

/* ===== 바깥 맵 생성 ===== */

function genMap(spec) {
  const rng = mulberry32(spec.seed || 1);
  const w = spec.w, h = spec.h;
  const g = gridNew(w, h, spec.base || '.');

  // 바탕에 자잘한 변화 (꽃·수풀)
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      if (g[y][x] !== '.') continue;
      const r = rng();
      if (r < 0.018) g[y][x] = 'f';
      else if (r < 0.030) g[y][x] = ',';
    }
  }

  // 지형 덩어리
  for (const t of (spec.terrain || [])) {
    const [main, mix, ratio] = TERRAIN[t.t] || TERRAIN.grass;
    const sub = gridNew(t.w + 2, t.h + 2, ' ');
    gBlob(sub, rng, 1, 1, t.w, t.h, '*', t.soft);
    for (let j = 0; j < t.h + 2; j++) {
      for (let i = 0; i < t.w + 2; i++) {
        if (sub[j][i] !== '*') continue;
        const ch = (ratio && rng() < ratio) ? mix : main;
        gset(g, t.x + i - 1, t.y + j - 1, ch);
      }
    }
  }

  // 길
  for (const r of (spec.roads || [])) {
    gRoad(g, r, '=', spec.roadWidth || 2);
  }

  // 건물 — 지붕(B)과 문(D)
  const warps = [];
  for (const b of (spec.huts || [])) {
    gRect(g, b.x, b.y, b.w, b.h, 'B');
    const dx = b.x + (b.door != null ? b.door : Math.floor(b.w / 2));
    const dy = b.y + b.h - 1;
    gset(g, dx, dy, 'D');
    // 문 앞 한 칸은 반드시 밟을 수 있게 길을 낸다
    gset(g, dx, dy + 1, '=');
    if (b.warp) warps.push({ x: dx, y: dy, ...b.warp });
    b._door = [dx, dy];
  }

  // 소품
  const signs = [];
  for (const p of (spec.props || [])) {
    if (p.t === 'sign') { gset(g, p.x, p.y, 'S'); signs.push(p); }
    else if (p.t === 'rock') gset(g, p.x, p.y, 'R');
    else if (p.t === 'tree') gset(g, p.x, p.y, '#');
  }

  // 테두리
  const edge = spec.border || '#';
  for (let x = 0; x < w; x++) { gset(g, x, 0, edge); gset(g, x, h - 1, edge); }
  for (let y = 0; y < h; y++) { gset(g, 0, y, edge); gset(g, w - 1, y, edge); }

  // 출구 — 테두리를 뚫는다
  for (const e of (spec.exits || [])) {
    gset(g, e.x, e.y, '=');
    // 출구 안쪽도 길로 이어 둔다
    const iy = e.y === 0 ? 1 : e.y === h - 1 ? h - 2 : e.y;
    const ix = e.x === 0 ? 1 : e.x === w - 1 ? w - 2 : e.x;
    gset(g, ix, iy, '=');
    warps.push({ x: e.x, y: e.y, to: e.to, tx: e.tx, ty: e.ty, dir: e.dir });
  }

  // 걸어서 닿아야 하는 자리들을 모아 끊긴 곳을 잇는다
  const anchors = [];
  for (const b of (spec.huts || [])) anchors.push([b._door[0], b._door[1] + 1]);
  for (const e of (spec.exits || [])) {
    anchors.push([e.y === 0 ? e.x : e.y === h - 1 ? e.x : (e.x === 0 ? 1 : w - 2),
                  e.y === 0 ? 1 : e.y === h - 1 ? h - 2 : e.y]);
  }
  for (const n of (spec.npcs || [])) anchors.push([n.x, n.y]);
  for (const it of (spec.items || [])) anchors.push([it.x, it.y]);
  for (const ev of (spec.events || [])) anchors.push([ev.x, ev.y]);
  if (anchors.length > 1) ensureConnected(g, anchors);

  const def = {
    place: spec.place,
    name: spec.name,
    tiles: g.map(row => row.join('')),
    warps,
    npcs: spec.npcs || [],
    signs: signs.map(p => ({ x: p.x, y: p.y, text: p.text })),
    items: spec.items || [],
    events: spec.events || [],
    encounterRate: spec.encounterRate,
    encounters: spec.encounters,
  };
  if (spec.gym) def.gym = spec.gym;
  if (spec.stock) def.stock = spec.stock;
  if (spec.indoor) def.indoor = true;
  return mkMap(def);
}

/* ===== 실내 생성 ===== */

/**
 * 네모난 실내. 문은 아래쪽 가운데.
 * @param spec {name, w, h, back:{to,tx,ty}, npcs, props, signs}
 */
function genRoom(spec) {
  const w = spec.w, h = spec.h;
  const g = gridNew(w, h, 'F');
  // 벽
  for (let x = 0; x < w; x++) { gset(g, x, 0, 'W'); gset(g, x, h - 1, 'W'); }
  for (let y = 0; y < h; y++) { gset(g, 0, y, 'W'); gset(g, w - 1, y, 'W'); }

  const dx = spec.doorX != null ? spec.doorX : Math.floor(w / 2);
  gset(g, dx, h - 1, 'D');
  gset(g, dx, h - 2, 'M');            // 문 앞 깔개

  for (const p of (spec.props || [])) gset(g, p.x, p.y, p.t);

  const def = {
    name: spec.name,
    indoor: true,
    tiles: g.map(r => r.join('')),
    warps: [{ x: dx, y: h - 1, ...spec.back, dir: 'down' }],
    npcs: spec.npcs || [],
    signs: spec.signs || [],
    events: spec.events || [],
  };
  if (spec.gym) def.gym = spec.gym;
  if (spec.stock) def.stock = spec.stock;
  return mkMap(def);
}

/* ===== 걸어서 닿는지 검사 ===== */

/**
 * 시작 칸에서 출발해 걸어서 닿을 수 있는 칸을 모두 구한다.
 * 맵을 크게 만들면 '길이 끊긴 섬'이 생기기 쉬워서 반드시 확인해야 한다.
 */
function reachable(map, sx, sy) {
  const h = map.tiles.length, w = map.tiles[0].length;
  const seen = new Set();
  const key = (x, y) => y * w + x;
  const t0 = tileAt(map, sx, sy);
  if (!t0 || !t0.pass) return seen;
  const stack = [[sx, sy]];
  seen.add(key(sx, sy));
  while (stack.length) {
    const [x, y] = stack.pop();
    for (const [dx, dy] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const nx = x + dx, ny = y + dy;
      if (nx < 0 || ny < 0 || nx >= w || ny >= h) continue;
      if (seen.has(key(nx, ny))) continue;
      const t = tileAt(map, nx, ny);
      if (!t || !t.pass) continue;
      seen.add(key(nx, ny));
      stack.push([nx, ny]);
    }
  }
  return seen;
}

/** 맵 안에서 '들어온 자리'로부터 모든 출구·NPC·아이템에 닿는지 */
function checkWalkable(map, entry) {
  const w = map.tiles[0].length;
  const seen = reachable(map, entry[0], entry[1]);
  const key = (x, y) => y * w + x;
  const bad = [];
  for (const wp of (map.warps || [])) {
    if (!seen.has(key(wp.x, wp.y))) bad.push(`출구 → ${wp.to} (${wp.x},${wp.y})`);
  }
  for (const n of (map.npcs || [])) {
    // NPC 자체는 못 밟으니, 주변 네 칸 중 하나라도 닿으면 말을 걸 수 있다
    const ok = [[0, -1], [0, 1], [-1, 0], [1, 0]]
      .some(([dx, dy]) => seen.has(key(n.x + dx, n.y + dy)));
    if (!ok) bad.push(`NPC ${n.script} (${n.x},${n.y})`);
  }
  for (const it of (map.items || [])) {
    if (!seen.has(key(it.x, it.y))) bad.push(`아이템 ${it.id} (${it.x},${it.y})`);
  }
  return bad;
}
