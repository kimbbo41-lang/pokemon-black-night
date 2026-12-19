/* ─────────────────────────────────────────────────────────────────────
   필드 — 타일 맵, 이동, 야생 조우, 워프, 말 걸기

   맵은 문자 격자로 쓴다 (js/world/maps.js). 통행 여부와 조우 여부는 타일이,
   대화·이벤트는 맵의 npcs / warps / events 목록이 담당한다.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

const TILE = 36;              // 타일 한 변 (픽셀)
// 보이는 칸 수는 화면 폭에 맞춰 정한다 (좁은 화면에서 가로 스크롤이 생기지 않게)
let VIEW_W = 22, VIEW_H = 14;
const WALK_MS = 135;          // 한 칸 걷는 시간
const RUN_MS = 82;            // 달릴 때 (Shift)
const TURN_MS = 68;           // 제자리에서 방향만 바꾸는 시간

/* ===== 타일 정의 ===== */
const TILES = {
  '.': { pass: true, art: 'grass' },
  ',': { pass: true, art: 'tall', encounter: true },
  '=': { pass: true, art: 'path' },
  'f': { pass: true, art: 'flower' },
  '#': { pass: false, art: 'tree' },
  'R': { pass: false, art: 'rock' },
  '~': { pass: false, art: 'water' },
  'W': { pass: false, art: 'wall' },
  'B': { pass: false, art: 'build' },
  'D': { pass: true, art: 'door' },
  'F': { pass: true, art: 'floor' },
  'M': { pass: true, art: 'mat' },
  'c': { pass: false, art: 'counter' },
  'T': { pass: false, art: 'table' },
  'S': { pass: false, art: 'sign' },
  'b': { pass: false, art: 'bed' },
  'P': { pass: false, art: 'pc' },
  'L': { pass: true, art: 'ledge', ledge: true },
};

function tileAt(map, x, y) {
  if (y < 0 || y >= map.tiles.length) return null;
  const row = map.tiles[y];
  if (x < 0 || x >= row.length) return null;
  return TILES[row[x]] || null;
}

/* ===== 필드 상태 ===== */
const W = {
  canvas: null,
  ctx: null,
  map: null,
  // 플레이어 위치는 G.x / G.y (타일 단위). 이동 중에는 보간값을 쓴다.
  moving: null,       // {fromX,fromY,toX,toY,t0}
  stepCount: 0,       // 조우 판정용 걸음 수
  frame: 0,
  busy: false,        // 이벤트 진행 중 입력 차단
  raf: null,
  held: {},           // 눌려 있는 방향
  order: [],          // 눌린 순서 (마지막에 누른 방향을 우선한다)
  run: false,         // Shift 를 누르고 있으면 달린다
  turning: null,      // 제자리에서 도는 중
  bump: 0,            // 벽에 부딪힌 연출
  lastMoveEnd: -9999, // 직전 한 칸이 끝난 시각 (이어 걷기 판정)
  scene: false,       // 연출로 걷는 중 (조우·워프를 멈춘다)
  lastFrom: null,     // 직전 한 칸을 어디서 떼었는지
  lastTime: 0,
};

const DIR_DELTA = {
  up: [0, -1], down: [0, 1], left: [-1, 0], right: [1, 0],
};

/* ===== 진입 ===== */

function enterMap(id, x, y, dir) {
  const map = MAPS[id];
  if (!map) throw new Error('없는 맵: ' + id);
  G.map = id;
  if (x != null) G.x = x;
  if (y != null) G.y = y;
  if (dir) G.dir = dir;
  W.map = map;
  W.moving = null;
  W.stepCount = 0;
  if (map.onEnter) map.onEnter();
  drawWorld();
}

/** 화면 크기에 맞는 보이는 칸 수 */
/**
 * 가로로 누운 휴대전화처럼 '넓고 낮은' 화면인가.
 * 이럴 때는 세로로 쌓으면 화면에 들어가지 않으므로
 * 조작부를 업어 올려 캔버스 위에 띄운다.
 */
function wantsOverlay() {
  return window.matchMedia('(orientation: landscape) and (max-height: 560px)').matches;
}

function pickViewport() {
  // CSS 가 같은 판단을 따라올 수 있게 몸에 표시해 둔다
  const over = wantsOverlay();
  document.body.classList.toggle('overlay-pad', over);

  // 조작부가 화면 위로 올라가면 세로를 거의 다 쓸 수 있다
  // 바깥 틀의 안여백과 테두리도 세로를 먹는다. 그만큼 더 빼 둔다.
  const reserve = over ? 36 : 330;
  const wrap = W.canvas && W.canvas.parentElement;
  const wrapW = wrap ? wrap.clientWidth : 0;
  const availW = Math.min(wrapW > 80 ? wrapW : window.innerWidth - 56, 820);
  const availH = window.innerHeight - reserve;

  VIEW_W = Math.max(8, Math.min(22, Math.floor(availW / TILE)));
  VIEW_H = Math.max(7, Math.min(14, Math.floor(availH / TILE)));
  W.availH = Math.max(120, availH);
  W.reserve = reserve;   // 검사에서 '다 들어가는지' 따져보려고 남긴다
}

/**
 * 조작부를 화면 양끝까지 밀어붙인다.
 *
 * 몸·틀·걸치가 제각각 안여백을 먹고 있어서 몇 px 인지 미리 알 수 없다.
 * 그래서 당기기 전에 한 번 재고, 잰 만큼 당긴다.
 */
function pinTouchEdges() {
  const host = document.getElementById('touch');
  if (!host || host.classList.contains('hidden')) return;
  const root = document.documentElement;
  root.style.setProperty('--touch-pull', '0px');
  // 틀(#app) 은 overflow:hidden 이다. 그 안쪽 모서리보다 더 당기면
  // 조작부가 잘려 보이지 않게 된다. 거기까지만 당긴다.
  const app = document.getElementById('app');
  let edge = 0;
  if (app) {
    const ar = app.getBoundingClientRect();
    edge = ar.left + (parseFloat(getComputedStyle(app).borderLeftWidth) || 0);
  }
  const left = host.getBoundingClientRect().left;
  root.style.setProperty('--touch-pull', Math.max(0, Math.round(left - edge)) + 'px');
}

function sizeCanvas() {
  pickViewport();
  const dpr = Math.min(2, window.devicePixelRatio || 1);
  W.canvas.width = VIEW_W * TILE * dpr;
  W.canvas.height = VIEW_H * TILE * dpr;
  // 폭을 못 박지 않는다. 그래야 화면이 더 좁아도 CSS 가 줄여서 맞춰 준다.
  W.canvas.style.width = '100%';
  W.canvas.style.height = 'auto';
  // 세로가 모자라면 폭도 같이 줄여야 비율이 유지된다.
  // 비율을 고정한 채 높이만 깎으면 그림이 눌려버린다.
  const wMax = Math.min(VIEW_W * TILE, Math.floor(W.availH * VIEW_W / VIEW_H));
  W.canvas.style.maxWidth = wMax + 'px';
  W.ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  W.ctx.imageSmoothingEnabled = false;
  pinTouchEdges();
  if (W.map) drawWorld();
}

function startWorld() {
  W.canvas = document.getElementById('world-canvas');
  W.ctx = W.canvas.getContext('2d');
  sizeCanvas();

  pushInput(worldInput);
  window.addEventListener('keyup', (e) => {
    const k = keyKind(e);
    if (k && DIR_DELTA[k]) releaseDir(k);
    if (e.key === 'Shift') W.run = false;
  });
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Shift') W.run = true;
  });
  // 창에서 포커스가 빠지면 눌린 키가 그대로 남지 않도록
  window.addEventListener('blur', () => { W.held = {}; W.order = []; W.run = false; });

  let rz;
  window.addEventListener('resize', () => { clearTimeout(rz); rz = setTimeout(sizeCanvas, 160); });

  setupTouch();
  if (!W.raf) W.raf = requestAnimationFrame(worldLoop);
}

/* ===== 터치 조작 ===== */

/* 추적 중인 엄지 하나. 다른 손가락(A·B 단추)이 끼어들지 않게
   식별자로 잡아 둔다. */
const TOUCH = { id: null, ox: 0, oy: 0, dirs: [] };

const STICK_DEAD = 14;   // 중립에서 이만큼은 밀어야 움직인다 (px)
const STICK_R = 46;      // 혹이 따라갈 수 있는 반지름 (px)
const CARD_BIAS = 12;    // 상하좌우를 대각선보다 넓게 친다 (°)
const KEEP_BIAS = 8;     // 쥐고 있던 방향을 조금 더 붙잡는다 (°)

/** 방향판이 가리키는 방향들을 눌린 것으로 친다 */
function setTouchDirs(dirs) {
  for (const d of ['up', 'down', 'left', 'right']) {
    if (dirs.includes(d)) {
      if (!W.held[d]) {
        W.held[d] = true;
        W.order = W.order.filter(x => x !== d);
        W.order.push(d);
      }
    } else if (W.held[d]) {
      releaseDir(d);
    }
  }
}

/**
 * 엄지가 중립에서 밀려난 거리를 방향으로 옮긴다.
 *
 * 칸 단위로 걷는 게임이라 상하좌우가 주가 되어야 한다.
 * 여덟 방향을 고르게 45°씩 나누면 엄지가 조금만 흔들려도
 * 대각선으로 빠져 방향이 떨린다. 그래서 상하좌우에 57°,
 * 대각선에 33°를 주고, 쥐고 있던 방향은 한 번 더 붙잡는다.
 */
function stickDirs(dx, dy, prev) {
  if (Math.hypot(dx, dy) < STICK_DEAD) return [];
  const a = (Math.atan2(dy, dx) * 180 / Math.PI + 360) % 360;
  const SECT = [
    [0, ['right']], [45, ['right', 'down']], [90, ['down']], [135, ['left', 'down']],
    [180, ['left']], [225, ['left', 'up']], [270, ['up']], [315, ['right', 'up']],
  ];
  let best = [], score = Infinity;
  for (const [deg, dirs] of SECT) {
    let d = Math.abs(a - deg);
    if (d > 180) d = 360 - d;
    if (dirs.length === 1) d -= CARD_BIAS;
    if (prev.length === dirs.length && dirs.every(x => prev.includes(x))) d -= KEEP_BIAS;
    if (d < score) { score = d; best = dirs; }
  }
  return best;
}

function setupTouch() {
  const pad = document.getElementById('dpad');
  if (!pad) return;
  // 두 번 매지 않는다. 같은 단추에 핸들러가 겹치면 한 번 누른 것이
  // 두 번 입력된다.
  if (pad.dataset.bound) return;
  pad.dataset.bound = '1';
  const hub = pad.querySelector('.hub');

  const place = (x, y) => { if (hub) hub.style.transform = `translate(${x}px, ${y}px)`; };
  const mine = (e) => {
    for (const t of e.changedTouches) if (t.identifier === TOUCH.id) return t;
    return null;
  };

  // 엄지를 대는 곳이 중립이 된다. 작은 판을 정확히 누를
  // 필요 없이, 대충 잡고 밀면 그 방향으로 간다.
  pad.addEventListener('touchstart', (e) => {
    if (TOUCH.id !== null) return;
    const t = e.changedTouches[0];
    if (!t) return;
    e.preventDefault();
    const r = pad.getBoundingClientRect();
    TOUCH.id = t.identifier;
    TOUCH.ox = t.clientX - r.left;
    TOUCH.oy = t.clientY - r.top;
    TOUCH.dirs = [];
    pad.classList.add('on');
    place(TOUCH.ox - r.width / 2, TOUCH.oy - r.height / 2);
  }, { passive: false });

  pad.addEventListener('touchmove', (e) => {
    const t = mine(e);
    if (!t) return;
    e.preventDefault();
    const r = pad.getBoundingClientRect();
    const dx = (t.clientX - r.left) - TOUCH.ox;
    const dy = (t.clientY - r.top) - TOUCH.oy;
    TOUCH.dirs = stickDirs(dx, dy, TOUCH.dirs);
    setTouchDirs(TOUCH.dirs);
    pad.dataset.dir = TOUCH.dirs.join('-');
    const k = Math.min(1, STICK_R / (Math.hypot(dx, dy) || 1));
    place(TOUCH.ox - r.width / 2 + dx * k, TOUCH.oy - r.height / 2 + dy * k);
  }, { passive: false });

  const lift = (e) => {
    if (!mine(e)) return;
    e.preventDefault();
    TOUCH.id = null;
    TOUCH.dirs = [];
    setTouchDirs([]);
    pad.dataset.dir = '';
    pad.classList.remove('on');
    place(0, 0);
  };
  pad.addEventListener('touchend', lift, { passive: false });
  pad.addEventListener('touchcancel', lift, { passive: false });

  // 단추는 한 번만 들어가야 한다.
  // touchstart 뒤에 click 이 따라붙어 두 번씩 입력되던 것을 막는다.
  const bind = (id, kind) => {
    const b = document.getElementById(id);
    if (!b) return;
    let last = 0;
    b.addEventListener('touchstart', (e) => {
      e.preventDefault();
      last = Date.now();
      sendInput(kind);
    }, { passive: false });
    b.addEventListener('click', () => {
      if (Date.now() - last < 700) return;   // 방금 터치로 처리한 것
      sendInput(kind);
    });
  };
  bind('btn-a', 'confirm');
  bind('btn-b', 'cancel');

  const runBtn = document.getElementById('btn-run-toggle');
  if (runBtn) {
    const toggle = () => {
      W.run = !W.run;
      runBtn.classList.toggle('on', W.run);
      runBtn.textContent = W.run ? '달리기 ON' : '달리기';
    };
    let last = 0;
    runBtn.addEventListener('touchstart', (e) => {
      e.preventDefault(); last = Date.now(); toggle();
    }, { passive: false });
    runBtn.addEventListener('click', () => { if (Date.now() - last < 700) return; toggle(); });
  }

  // 터치 기기라면 조작부를 보여 준다
  const touchable = window.matchMedia('(pointer: coarse)').matches || 'ontouchstart' in window;
  const wrap = document.getElementById('touch');
  if (wrap && touchable) {
    wrap.classList.remove('hidden');
    pinTouchEdges();
  }
}

/* ===== 연출 =====
   중요한 사건에서는 주인공을 그 자리에 세우고, 사람이 걸어가는 것을
   눈으로 좇게 한다. 화면은 주인공을 따라가므로, 사람이 멀어지면
   플레이어가 직접 따라 걸어야 한다. */

/** 누르고 있던 키를 모두 놓은 것으로 친다 */
function stopPlayer() {
  W.held = {};
  W.order = [];
  W.run = false;
  if (typeof TOUCH !== 'undefined') { TOUCH.id = null; TOUCH.dirs = []; }
  const pad = document.getElementById('dpad');
  if (pad) { pad.dataset.dir = ''; pad.classList.remove('on'); }
  const runBtn = document.getElementById('btn-run-toggle');
  if (runBtn) { runBtn.classList.remove('on'); runBtn.textContent = '달리기'; }
}

/**
 * 다음 그림 한 장을 기다린다.
 * 탭이 뒤로 가면 requestAnimationFrame 은 멈춘다.
 * 그때 연술이 중간에서 얼어붙지 않게 시계도 같이 건다.
 */
function nextFrame() {
  return new Promise(res => {
    let done = false;
    const fin = () => { if (!done) { done = true; res(); } };
    requestAnimationFrame(fin);
    setTimeout(fin, 50);
  });
}

/**
 * 주인공을 지정한 길로 걷게 한다 (조작 없이).
 * @param dirs 'down' 같은 방향 목록. 'down down right' 처럼 글로 줘도 된다.
 */
async function playerWalk(dirs, opt) {
  const list = typeof dirs === 'string' ? dirs.split(/\s+/).filter(Boolean) : dirs;
  const ms = (opt && opt.ms) || WALK_MS;
  const was = W.scene;
  W.scene = true;
  for (const dir of list) {
    G.dir = dir;
    const [dx, dy] = DIR_DELTA[dir] || [0, 0];
    if (!passableAt(G.x + dx, G.y + dy)) { await sleep(ms); continue; }
    W.moving = { fromX: G.x, fromY: G.y, toX: G.x + dx, toY: G.y + dy,
                 t0: performance.now(), dur: ms };
    // 루프가 돌고 있으면 루프가 끝낸다.
    // 멈춰 있으면 여기서 직접 끝낸다 — 어느 쪽이든 한 번만 마무리된다.
    while (W.moving && performance.now() - W.moving.t0 < W.moving.dur) await nextFrame();
    if (W.moving) {
      G.x = W.moving.toX; G.y = W.moving.toY;
      W.lastMoveEnd = performance.now();
      W.moving = null;
      drawWorld();
    }
  }
  W.scene = was;
}

/** 등장인물을 지정한 길로 걷게 한다 */
async function npcWalk(npc, dirs, opt) {
  if (!npc) return;
  const list = typeof dirs === 'string' ? dirs.split(/\s+/).filter(Boolean) : dirs;
  const ms = (opt && opt.ms) || WALK_MS;
  if (!npc.home) npc.home = { x: npc.x, y: npc.y, dir: npc.dir };
  for (const dir of list) {
    npc.dir = dir;
    const [dx, dy] = DIR_DELTA[dir] || [0, 0];
    const t = tileAt(W.map, npc.x + dx, npc.y + dy);
    if (!t || !t.pass) { await sleep(ms); continue; }
    // 칸은 먼저 옮기고 그림만 뒤에서 따라오게 한다
    npc.x += dx; npc.y += dy;
    const t0 = performance.now();
    for (;;) {
      const k = Math.min(1, (performance.now() - t0) / ms);
      npc.ox = -dx * TILE * (1 - k);
      npc.oy = -dy * TILE * (1 - k);
      if (k >= 1) break;
      await nextFrame();
      drawWorld();
    }
    npc.ox = 0; npc.oy = 0;
  }
}

/** 걸어 나갔던 사람을 제자리로 되돌린다 (맵 데이터는 두고두고 남으므로) */
function npcHome(npc) {
  if (!npc || !npc.home) return;
  npc.x = npc.home.x;
  npc.y = npc.home.y;
  npc.dir = npc.home.dir;
  npc.ox = 0; npc.oy = 0;
}

/** 지금 맵에서 대본 이름으로 사람을 찾는다 */
function npcByScript(script) {
  return (W.map.npcs || []).find(n => n.script === script) || null;
}

/* ===== 입력 ===== */

function worldInput(kind, e) {
  if (currentScreen() !== 'world') return false;
  if (W.busy) return;
  if (DIR_DELTA[kind]) {
    if (!W.held[kind]) {
      W.held[kind] = true;
      W.order = W.order.filter(d => d !== kind);
      W.order.push(kind);          // 마지막에 누른 방향이 주축이 된다
    }
    return;
  }
  if (kind === 'confirm') { interact(); return; }
  if (kind === 'cancel') { openMainMenu(); return; }
}

function releaseDir(kind) {
  delete W.held[kind];
  W.order = W.order.filter(d => d !== kind);
}

const PERP = { up: ['left', 'right'], down: ['left', 'right'],
               left: ['up', 'down'], right: ['up', 'down'] };

/**
 * 지금 가려는 방향.
 * 마지막에 누른 쪽이 주축이고, 그와 수직인 방향이 함께 눌려 있으면 대각선이 된다.
 */
function wantDir() {
  const held = W.order.filter(d => W.held[d]);
  if (!held.length) return null;
  const primary = held[held.length - 1];
  const secondary = held.slice(0, -1).reverse().find(d => PERP[primary].includes(d)) || null;
  return { primary, secondary };
}

/* ===== 루프 ===== */

function worldLoop(now) {
  W.raf = requestAnimationFrame(worldLoop);
  if (currentScreen() !== 'world') return;
  W.frame++;

  if (W.moving) {
    if (now - W.moving.t0 >= W.moving.dur) {
      const mv = W.moving;
      W.moving = null;
      W.lastMoveEnd = now;
      W.lastFrom = { x: mv.fromX, y: mv.fromY };   // 길목을 어느 쪽에서 밟았는지
      G.x = mv.toX; G.y = mv.toY;
      onStepDone();
    }
  } else if (W.turning) {
    if (now - W.turning.t0 >= TURN_MS) {
      W.turning = null;
      const w = wantDir();
      if (w && !W.busy) tryWalk(w, now);
    }
  } else if (!W.busy) {
    const w = wantDir();
    if (w) tryWalk(w, now);
  }
  if (W.bump > 0) W.bump--;
  drawWorld(now);
}

/* ===== 이동 ===== */

function passableAt(x, y) {
  const t = tileAt(W.map, x, y);
  return !!t && t.pass && !npcAt(W.map, x, y);
}

/**
 * 한 칸 간다.
 * @param want {primary, secondary} — secondary 가 있으면 대각선을 시도한다
 */
function tryWalk(want, now) {
  if (W.moving || W.turning || W.busy) return;
  now = now || performance.now();

  const dir = want.primary;

  // 멈춰 서 있다가 새 방향을 눌렀을 때만 제자리에서 돈다.
  // 걷는 중(직전 한 칸이 막 끝난 직후)이라면 그대로 이어서 간다.
  if (G.dir !== dir) {
    const flowing = (now - (W.lastMoveEnd || -9999)) < 220;
    G.dir = dir;
    if (!flowing) {
      W.turning = { t0: now };
      return;
    }
  }

  const [px, py] = DIR_DELTA[dir];
  let dx = px, dy = py, diagonal = false;

  if (want.secondary) {
    const [sx, sy] = DIR_DELTA[want.secondary];
    // 모서리에 끼지 않도록 양옆이 모두 뚫려 있을 때만 비스듬히 간다
    if (passableAt(G.x + px + sx, G.y + py + sy)
        && passableAt(G.x + px, G.y + py)
        && passableAt(G.x + sx, G.y + sy)) {
      dx = px + sx; dy = py + sy; diagonal = true;
    }
  }

  const nx = G.x + dx, ny = G.y + dy;
  if (!passableAt(nx, ny)) {
    // 대각선이 막혔으면 주축 방향만으로 다시 시도한다
    if (diagonal && passableAt(G.x + px, G.y + py)) {
      W.moving = { fromX: G.x, fromY: G.y, toX: G.x + px, toY: G.y + py,
                   t0: now, dur: W.run ? RUN_MS : WALK_MS };
      return;
    }
    if (!W.bump) W.bump = 8;
    return;
  }

  const base = W.run ? RUN_MS : WALK_MS;
  W.moving = {
    fromX: G.x, fromY: G.y, toX: nx, toY: ny, t0: now,
    // 비스듬히 가면 거리가 √2 배이므로 시간도 그만큼 준다
    dur: diagonal ? Math.round(base * 1.32) : base,
  };
}

async function onStepDone() {
  // 연출로 걷는 중에는 워프도 조우도 일어나지 않는다
  if (W.scene) return;
  // 워프
  const wp = (W.map.warps || []).find(w => w.x === G.x && w.y === G.y);
  if (wp) {
    await doWarp(wp);
    return;
  }
  // 이벤트 타일
  // 사건은 한 칸이 아니라 띠로 깔 수 있다 (w/h). 길이 두 칸 폭이라
  // 한 칸짜리 사건은 옆으로 비껴 지나가 버린다.
  const ev = (W.map.events || []).find(e => !e.done
    && G.x >= e.x && G.x < e.x + (e.w || 1)
    && G.y >= e.y && G.y < e.y + (e.h || 1));
  if (ev && (!ev.when || ev.when())) {
    W.busy = true;
    stopPlayer();            // 누르고 있던 쪽으로 계속 걸어 나가지 않게
    await runEvent(ev);
    W.busy = false;
    return;
  }
  // 조우
  const t = tileAt(W.map, G.x, G.y);
  if (t && t.encounter) {
    W.stepCount++;
    const rate = W.map.encounterRate != null ? W.map.encounterRate : 0.14;
    if (Math.random() < rate) {
      await doWildEncounter();
    }
  }
}

async function doWarp(wp) {
  W.busy = true;
  W.held = {};
  await fadeOut();
  enterMap(wp.to, wp.tx, wp.ty, wp.dir || G.dir);
  await fadeIn();
  W.busy = false;
}

/* ===== 야생 조우 ===== */

function pickEncounter(map) {
  const list = map.encounters || [];
  if (!list.length) return null;
  const total = list.reduce((s, e) => s + (e.w || 1), 0);
  let r = Math.random() * total;
  for (const e of list) {
    r -= (e.w || 1);
    if (r <= 0) return e;
  }
  return list[list.length - 1];
}

async function doWildEncounter() {
  const e = pickEncounter(W.map);
  if (!e) return;
  if (!partyAlive().length) return;

  const lv = Array.isArray(e.lv)
    ? e.lv[0] + Math.floor(Math.random() * (e.lv[1] - e.lv[0] + 1))
    : e.lv;

  W.busy = true;
  W.held = {};
  await fadeOut(260);
  const result = await startWildBattle(e.dex, lv);
  await afterBattle(result);
  W.busy = false;
}

/** 전투가 끝난 뒤 필드로 돌아오는 공통 처리 */
async function afterBattle(result) {
  if (result === 'lose') {
    await whiteOut();
    return;
  }
  showScreen('world');
  await fadeIn(260);
  drawWorld();
}

/** 전멸 → 마지막 회복 장소로 */
async function whiteOut() {
  showScreen('world');
  await fadeIn(200);
  healParty();
  const r = G.respawn || { map: 'home_room', x: 6, y: 6 };
  enterMap(r.map, r.x, r.y, 'down');
  await say('...<br>정신을 차려 보니 익숙한 곳이었다.<br>포켓몬들은 모두 회복되어 있다.');
  saveGame();
}

/* ===== 말 걸기 / 조사 ===== */

function npcAt(map, x, y) {
  return (map.npcs || []).find(n => n.x === x && n.y === y && (!n.when || n.when()));
}

async function interact() {
  if (W.busy) return;
  const [dx, dy] = DIR_DELTA[G.dir];
  const tx = G.x + dx, ty = G.y + dy;

  const npc = npcAt(W.map, tx, ty);
  if (npc) {
    W.busy = true;
    // 말을 걸면 플레이어를 바라본다
    npc.face = oppositeDir(G.dir);
    drawWorld();
    await runNpc(npc);
    W.busy = false;
    return;
  }

  // 표지판 등 조사 가능한 타일
  const sign = (W.map.signs || []).find(s => s.x === tx && s.y === ty);
  if (sign) {
    W.busy = true;
    await sayAll(sign.text);
    W.busy = false;
    return;
  }

  // 바닥 아이템
  const item = (W.map.items || []).find(i => i.x === tx && i.y === ty && !flag(i.flag));
  if (item) {
    W.busy = true;
    setFlag(item.flag);
    bagAdd(item.id, item.n || 1);
    const it = FIELD_ITEMS[item.id];
    sfx('heal');
    await say(`${G.playerName}은(는) <b>${it.ko}</b>${item.n > 1 ? ` ${item.n}개` : ''}을(를) 주웠다!`);
    saveGame();
    W.busy = false;
    drawWorld();
  }
}

function oppositeDir(d) {
  return { up: 'down', down: 'up', left: 'right', right: 'left' }[d] || 'down';
}

/* ===== 렌더 ===== */

function cameraOf(now) {
  // 이동 중이면 부드럽게 따라간다
  let px = G.x, py = G.y;
  if (W.moving) {
    const p = Math.min(1, ((now || performance.now()) - W.moving.t0) / W.moving.dur);
    px = W.moving.fromX + (W.moving.toX - W.moving.fromX) * p;
    py = W.moving.fromY + (W.moving.toY - W.moving.fromY) * p;
  }
  const mapW = W.map.tiles[0].length, mapH = W.map.tiles.length;
  let cx = px - (VIEW_W - 1) / 2;
  let cy = py - (VIEW_H - 1) / 2;
  if (mapW <= VIEW_W) cx = (mapW - VIEW_W) / 2;
  else cx = Math.max(0, Math.min(mapW - VIEW_W, cx));
  if (mapH <= VIEW_H) cy = (mapH - VIEW_H) / 2;
  else cy = Math.max(0, Math.min(mapH - VIEW_H, cy));
  return { cx, cy, px, py };
}

function drawWorld(now) {
  if (!W.ctx || !W.map) return;
  const ctx = W.ctx;
  const { cx, cy, px, py } = cameraOf(now);

  ctx.fillStyle = W.map.indoor ? '#2a2420' : '#16343f';
  ctx.fillRect(0, 0, VIEW_W * TILE, VIEW_H * TILE);

  const x0 = Math.floor(cx) - 1, y0 = Math.floor(cy) - 1;
  for (let ty = y0; ty < y0 + VIEW_H + 3; ty++) {
    for (let tx = x0; tx < x0 + VIEW_W + 3; tx++) {
      const sx = (tx - cx) * TILE, sy = (ty - cy) * TILE;
      drawTile(ctx, W.map, tx, ty, sx, sy);
    }
  }

  // NPC
  for (const n of (W.map.npcs || [])) {
    if (n.when && !n.when()) continue;
    drawChar(ctx, (n.x - cx) * TILE + (n.ox || 0), (n.y - cy) * TILE + (n.oy || 0),
      n.face || n.dir || 'down', n.char || 'villager', { frame: W.frame });
  }

  // 바닥 아이템
  for (const it of (W.map.items || [])) {
    if (flag(it.flag)) continue;
    drawBall(ctx, (it.x - cx) * TILE, (it.y - cy) * TILE);
  }

  // 플레이어
  let shake = 0;
  if (W.bump > 0) shake = Math.sin(W.bump * 1.6) * 1.6;   // 벽에 부딪힌 흔들림
  drawChar(ctx, (px - cx) * TILE + shake, (py - cy) * TILE,
    G.dir, G.look || 'player', { walking: !!W.moving, frame: W.frame });

  // 맵 이름
  if (W.map.name) {
    ctx.save();
    ctx.font = 'bold 13px "Malgun Gothic", sans-serif';
    const t = W.map.name;
    const w = ctx.measureText(t).width + 18;
    ctx.fillStyle = 'rgba(13,27,42,.82)';
    roundRect(ctx, 8, 8, w, 26, 7);
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,203,5,.55)';
    ctx.lineWidth = 1;
    roundRect(ctx, 8, 8, w, 26, 7);
    ctx.stroke();
    ctx.fillStyle = '#ffcb05';
    ctx.textBaseline = 'middle';
    ctx.fillText(t, 17, 22);
    ctx.restore();
  }
}

/** 좌표로부터 고정된 난수 (같은 타일은 늘 같은 모양) */
function tileRnd(x, y, salt) {
  let h = (x * 73856093) ^ (y * 19349663) ^ ((salt || 0) * 83492791);
  h = (h ^ (h >>> 13)) * 1274126177;
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function drawTile(ctx, map, tx, ty, sx, sy) {
  const t = tileAt(map, tx, ty);
  const art = t ? t.art : (map.indoor ? null : 'void');
  const r = tileRnd(tx, ty, 1);
  // 소품(바위·표지판 등) 아래 깔리는 바닥. 실내에서 잔디가 보이면 안 된다.
  const ground = map.indoor ? ((tx + ty) % 2 ? '#c6a883' : '#bb9e79') : '#56974c';

  switch (art) {
    case 'grass':
      ctx.fillStyle = r < .5 ? '#4f8f46' : '#56974c';
      ctx.fillRect(sx, sy, TILE, TILE);
      if (r > .8) {
        ctx.fillStyle = '#5fa554';
        ctx.fillRect(sx + 6 + r * 14, sy + 8 + r * 12, 4, 3);
      }
      break;
    case 'tall':
      ctx.fillStyle = '#3f7a3a';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#2f6630';
      for (let i = 0; i < 5; i++) {
        const bx = sx + 3 + i * 7, by = sy + TILE - 4;
        const h = 9 + tileRnd(tx, ty, i) * 7;
        ctx.beginPath();
        ctx.moveTo(bx, by);
        ctx.quadraticCurveTo(bx + 2, by - h, bx + 5, by - h * .6);
        ctx.quadraticCurveTo(bx + 3, by - h * .3, bx + 4, by);
        ctx.fill();
      }
      break;
    case 'path':
      ctx.fillStyle = '#c8ad7e';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = 'rgba(160,133,92,.5)';
      if (r > .6) ctx.fillRect(sx + 5 + r * 18, sy + 6 + r * 20, 3, 3);
      break;
    case 'flower':
      ctx.fillStyle = ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      const fc = ['#f2d14c', '#ef7fa8', '#f0f0f0'][Math.floor(r * 3)];
      ctx.fillStyle = fc;
      for (const [ox, oy] of [[0, -4], [4, 0], [0, 4], [-4, 0]]) {
        ctx.beginPath();
        ctx.arc(sx + TILE / 2 + ox, sy + TILE / 2 + oy, 3.2, 0, 7);
        ctx.fill();
      }
      ctx.fillStyle = '#e8a33c';
      ctx.beginPath(); ctx.arc(sx + TILE / 2, sy + TILE / 2, 2.4, 0, 7); ctx.fill();
      break;
    case 'tree':
      ctx.fillStyle = ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#6b4423';
      ctx.fillRect(sx + TILE / 2 - 3, sy + TILE - 12, 6, 11);
      const g = ctx.createRadialGradient(sx + TILE / 2 - 4, sy + 10, 2, sx + TILE / 2, sy + 14, 17);
      g.addColorStop(0, '#4e9b48'); g.addColorStop(1, '#27602c');
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(sx + TILE / 2, sy + 15, 15, 0, 7); ctx.fill();
      break;
    case 'rock':
      ctx.fillStyle = ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#8d8575';
      ctx.beginPath();
      ctx.moveTo(sx + 5, sy + TILE - 4);
      ctx.lineTo(sx + 10, sy + 9);
      ctx.lineTo(sx + 24, sy + 7);
      ctx.lineTo(sx + TILE - 4, sy + TILE - 4);
      ctx.closePath(); ctx.fill();
      ctx.fillStyle = 'rgba(255,255,255,.18)';
      ctx.beginPath();
      ctx.moveTo(sx + 11, sy + 10); ctx.lineTo(sx + 23, sy + 8); ctx.lineTo(sx + 18, sy + 18);
      ctx.closePath(); ctx.fill();
      break;
    case 'water': {
      const t2 = (W.frame * .05) + tx * .6 + ty * .4;
      ctx.fillStyle = '#2f6fa8';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.strokeStyle = 'rgba(190,230,255,.35)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      for (let i = 0; i < 2; i++) {
        const yy = sy + 10 + i * 14 + Math.sin(t2 + i) * 2;
        ctx.moveTo(sx + 4, yy);
        ctx.quadraticCurveTo(sx + TILE / 2, yy + 3, sx + TILE - 4, yy);
      }
      ctx.stroke();
      break;
    }
    case 'wall':
      ctx.fillStyle = '#6d5a4a';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.strokeStyle = 'rgba(0,0,0,.25)';
      ctx.lineWidth = 1;
      ctx.strokeRect(sx + .5, sy + .5, TILE - 1, TILE - 1);
      break;
    case 'build': {
      ctx.fillStyle = '#9c5c4e';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = 'rgba(0,0,0,.18)';
      ctx.fillRect(sx, sy + TILE - 6, TILE, 6);
      if (r > .55) {
        ctx.fillStyle = '#bcd7e8';
        ctx.fillRect(sx + 8, sy + 8, TILE - 16, TILE - 18);
        ctx.strokeStyle = 'rgba(0,0,0,.3)';
        ctx.strokeRect(sx + 8.5, sy + 8.5, TILE - 17, TILE - 19);
      }
      break;
    }
    case 'door':
      ctx.fillStyle = map.indoor ? '#5a4a3a' : '#9c5c4e';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#4a3326';
      ctx.fillRect(sx + 7, sy + 5, TILE - 14, TILE - 5);
      ctx.fillStyle = '#e8c86a';
      ctx.beginPath(); ctx.arc(sx + TILE - 12, sy + TILE / 2 + 2, 2, 0, 7); ctx.fill();
      break;
    case 'floor':
      ctx.fillStyle = (tx + ty) % 2 ? '#c6a883' : '#bb9e79';
      ctx.fillRect(sx, sy, TILE, TILE);
      break;
    case 'mat':
      ctx.fillStyle = '#b5593f';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = 'rgba(255,255,255,.2)';
      ctx.fillRect(sx + 4, sy + 4, TILE - 8, TILE - 8);
      break;
    case 'counter':
      ctx.fillStyle = '#d9c7a8';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#8c6f4e';
      ctx.fillRect(sx, sy + TILE - 10, TILE, 10);
      break;
    case 'table':
      ctx.fillStyle = (tx + ty) % 2 ? '#c6a883' : '#bb9e79';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#8c6f4e';
      roundRect(ctx, sx + 3, sy + 5, TILE - 6, TILE - 10, 5); ctx.fill();
      break;
    case 'bed':
      ctx.fillStyle = (tx + ty) % 2 ? '#c6a883' : '#bb9e79';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#d8dde8';
      roundRect(ctx, sx + 2, sy + 2, TILE - 4, TILE - 4, 6); ctx.fill();
      ctx.fillStyle = '#6f8fd0';
      roundRect(ctx, sx + 2, sy + TILE * .45, TILE - 4, TILE * .5, 5); ctx.fill();
      break;
    case 'pc':
      ctx.fillStyle = (tx + ty) % 2 ? '#c6a883' : '#bb9e79';
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#44506a';
      roundRect(ctx, sx + 5, sy + 6, TILE - 10, TILE - 14, 3); ctx.fill();
      ctx.fillStyle = '#7fe0c0';
      ctx.fillRect(sx + 8, sy + 9, TILE - 16, TILE - 22);
      break;
    case 'sign':
      ctx.fillStyle = ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#7a5433';
      ctx.fillRect(sx + TILE / 2 - 2, sy + 16, 4, TILE - 18);
      ctx.fillStyle = '#b98b53';
      roundRect(ctx, sx + 5, sy + 6, TILE - 10, 14, 3); ctx.fill();
      ctx.fillStyle = 'rgba(0,0,0,.35)';
      ctx.fillRect(sx + 9, sy + 10, TILE - 18, 2);
      ctx.fillRect(sx + 9, sy + 14, TILE - 22, 2);
      break;
    case 'ledge':
      ctx.fillStyle = ground;
      ctx.fillRect(sx, sy, TILE, TILE);
      ctx.fillStyle = '#9c8257';
      ctx.fillRect(sx, sy + TILE - 12, TILE, 12);
      ctx.fillStyle = 'rgba(0,0,0,.2)';
      ctx.fillRect(sx, sy + TILE - 4, TILE, 4);
      break;
    default:
      ctx.fillStyle = map.indoor ? '#1d1916' : '#14303a';
      ctx.fillRect(sx, sy, TILE, TILE);
  }
}

function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + w, y, x + w, y + h, r);
  ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r);
  ctx.arcTo(x, y, x + w, y, r);
  ctx.closePath();
}

/* 인물 그리기는 js/world/chars.js 의 drawChar 가 맡는다. */

/** 바닥에 놓인 아이템 볼 */
function drawBall(ctx, sx, sy) {
  const cx = sx + TILE / 2, cy = sy + TILE / 2 + Math.sin(W.frame / 18) * 1.5;
  ctx.fillStyle = 'rgba(0,0,0,.22)';
  ctx.beginPath(); ctx.ellipse(cx, sy + TILE - 6, 8, 3, 0, 0, 7); ctx.fill();
  ctx.fillStyle = '#e8403a';
  ctx.beginPath(); ctx.arc(cx, cy, 8, Math.PI, 0); ctx.fill();
  ctx.fillStyle = '#f4f4f4';
  ctx.beginPath(); ctx.arc(cx, cy, 8, 0, Math.PI); ctx.fill();
  ctx.fillStyle = '#2a2a33';
  ctx.fillRect(cx - 8, cy - 1.2, 16, 2.4);
  ctx.beginPath(); ctx.arc(cx, cy, 2.8, 0, 7); ctx.fill();
  ctx.fillStyle = '#f4f4f4';
  ctx.beginPath(); ctx.arc(cx, cy, 1.4, 0, 7); ctx.fill();
}

/* ===== 화면 전환 효과 ===== */

function fade(to, ms) {
  const el = document.getElementById('fade');
  el.style.transition = `opacity ${ms || 300}ms`;
  el.style.opacity = to;
  el.classList.remove('hidden');
  return sleep(ms || 300);
}

async function fadeOut(ms) { await fade(1, ms); }
async function fadeIn(ms) {
  await fade(0, ms);
  document.getElementById('fade').classList.add('hidden');
}
