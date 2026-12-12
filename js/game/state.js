/* ─────────────────────────────────────────────────────────────────────
   게임 상태 + 저장/불러오기

   G 하나에 모험의 모든 영속 상태가 들어간다. 저장은 G 를 직렬화하는 것이다.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

const SAVE_KEY = 'pokemon-adventure-save-v1';
const SAVE_VERSION = 1;

/* ===== 가방 아이템 ===== */
// DATA.items 는 배틀용 지닌물건이다. 이쪽은 필드에서 쓰는 도구.
const FIELD_ITEMS = {
  // 볼
  poke:   { ko: '몬스터볼', kind: 'ball', price: 200, desc: '야생 포켓몬에게 던져 포획한다.' },
  great:  { ko: '슈퍼볼',   kind: 'ball', price: 600, desc: '몬스터볼보다 잘 잡힌다.' },
  ultra:  { ko: '하이퍼볼', kind: 'ball', price: 1200, desc: '매우 잘 잡히는 볼.' },
  master: { ko: '마스터볼', kind: 'ball', price: 0, desc: '반드시 잡히는 볼.' },
  // 회복
  potion:      { ko: '상처약',     kind: 'heal', price: 300, heal: 20, desc: 'HP를 20 회복한다.' },
  superpotion: { ko: '좋은상처약', kind: 'heal', price: 700, heal: 60, desc: 'HP를 60 회복한다.' },
  hyperpotion: { ko: '고급상처약', kind: 'heal', price: 1200, heal: 120, desc: 'HP를 120 회복한다.' },
  fullrestore: { ko: '회복약',     kind: 'heal', price: 3000, heal: 9999, cure: 'all', desc: 'HP와 상태이상을 모두 회복한다.' },
  revive:      { ko: '기력의조각', kind: 'revive', price: 1500, ratio: 0.5, desc: '기절한 포켓몬을 절반 HP로 되살린다.' },
  // 상태이상
  antidote:   { ko: '해독제',   kind: 'cure', price: 100, cure: ['psn', 'tox'], desc: '독을 치료한다.' },
  burnheal:   { ko: '화상치료', kind: 'cure', price: 250, cure: ['brn'], desc: '화상을 치료한다.' },
  iceheal:    { ko: '얼음상태회복', kind: 'cure', price: 250, cure: ['frz'], desc: '얼음 상태를 치료한다.' },
  awakening:  { ko: '잠깨는약', kind: 'cure', price: 250, cure: ['slp'], desc: '잠듦을 치료한다.' },
  paralyzeheal: { ko: '마비회복', kind: 'cure', price: 200, cure: ['par'], desc: '마비를 치료한다.' },
  // 진화의 돌 (PokeAPI 아이템 이름과 맞춘다 — 진화 조건 검사에 그대로 쓰인다)
  'fire-stone':    { ko: '불의돌',   kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  'water-stone':   { ko: '물의돌',   kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  'thunder-stone': { ko: '천둥의돌', kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  'leaf-stone':    { ko: '리프의돌', kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  'moon-stone':    { ko: '달의돌',   kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  'sun-stone':     { ko: '태양의돌', kind: 'stone', price: 3000, desc: '특정 포켓몬을 진화시킨다.' },
  // 중요한 도구
  bike:    { ko: '자전거',   kind: 'key', desc: '이동 속도가 두 배가 된다.' },
  rod:     { ko: '낚싯대',   kind: 'key', desc: '물가에서 포켓몬을 낚는다.' },
  dexitem: { ko: '포켓몬도감', kind: 'key', desc: '만난 포켓몬이 기록된다.' },
  expshare: { ko: '학습장치', kind: 'key',
    desc: '싸우지 않은 포켓몬도 경험치를 절반 받는다. 지니고 있기만 하면 된다.' },
};

const ITEM_ORDER = ['ball', 'heal', 'revive', 'cure', 'stone', 'key'];

/* ===== 상태 ===== */

function newGameState() {
  return {
    v: SAVE_VERSION,
    playerName: '민',
    rivalName: '태양',
    chapter: 1,
    money: 3000,
    coins: 0,            // 노름막에서만 쓰는 돈
    badges: [],
    flags: {},          // 스토리 진행 플래그
    party: [],          // 소지 개체 배열 (최대 6)
    box: [],            // 보관함
    bag: { poke: 5, potion: 3 },
    map: 'home_room',
    x: 6, y: 6, dir: 'down',
    dexSeen: {},
    dexCaught: {},
    startedAt: Date.now(),
    playMs: 0,
    // 마지막으로 회복한 장소 (전멸 시 돌아갈 곳)
    respawn: { map: 'home_room', x: 6, y: 6 },
  };
}

let G = newGameState();

/* ===== 파티 / 박스 ===== */

function partyAlive() {
  return G.party.filter(m => m.hp > 0);
}

function partyFull() {
  return G.party.length >= 6;
}

/** 포켓몬을 파티에 넣는다. 꽉 차면 박스로. @returns 'party'|'box' */
function addMon(inst) {
  markCaught(inst.dex);
  if (!partyFull()) {
    G.party.push(inst);
    return 'party';
  }
  G.box.push(inst);
  return 'box';
}

function healParty() {
  G.party.forEach(healMon);
}

/* ===== 도감 ===== */

function markSeen(dex) {
  G.dexSeen[String(dex)] = 1;
}

function markCaught(dex) {
  G.dexSeen[String(dex)] = 1;
  G.dexCaught[String(dex)] = 1;
}

function dexCounts() {
  return {
    seen: Object.keys(G.dexSeen).length,
    caught: Object.keys(G.dexCaught).length,
    total: Object.keys(DATA.species).length,
  };
}

/* ===== 가방 ===== */

function bagCount(id) {
  return G.bag[id] || 0;
}

function bagAdd(id, n) {
  G.bag[id] = Math.max(0, bagCount(id) + (n == null ? 1 : n));
  if (!G.bag[id]) delete G.bag[id];
}

function bagUse(id, n) {
  n = n == null ? 1 : n;
  if (bagCount(id) < n) return false;
  bagAdd(id, -n);
  return true;
}

/** 가방 내용을 종류별로 정렬해 반환 */
function bagList(kinds) {
  const out = [];
  for (const kind of ITEM_ORDER) {
    if (kinds && !kinds.includes(kind)) continue;
    for (const id of Object.keys(FIELD_ITEMS)) {
      if (FIELD_ITEMS[id].kind !== kind) continue;
      const n = bagCount(id);
      if (n > 0) out.push({ id, n, ...FIELD_ITEMS[id] });
    }
  }
  return out;
}

/* ===== 플래그 ===== */

function flag(name) {
  return !!G.flags[name];
}

/** 플래그에 저장한 '값'을 꺼낸다. flag() 는 참/거짓만 알려준다. */
function flagVal(name) {
  return G.flags[name];
}

function setFlag(name, v) {
  if (v === false) delete G.flags[name];
  else G.flags[name] = v == null ? 1 : v;
}

function hasBadge(id) {
  return G.badges.includes(id);
}

/** 배지 수에 따른 '말을 듣는' 레벨 상한 (교환 개체 폭주 방지와 같은 역할) */
function obeyLevel() {
  const n = G.badges.length;
  return [20, 30, 40, 50, 60, 70, 80, 100][Math.min(7, n)];
}

/* ===== 저장 / 불러오기 ===== */

function saveGame() {
  try {
    const data = {
      ...G,
      v: SAVE_VERSION,
      party: G.party.map(serializeMon),
      box: G.box.map(serializeMon),
      playMs: G.playMs + (Date.now() - G.startedAt),
      savedAt: Date.now(),
    };
    delete data.startedAt;
    localStorage.setItem(SAVE_KEY, JSON.stringify(data));
    G.startedAt = Date.now();
    G.playMs = data.playMs;
    return true;
  } catch (e) {
    console.warn('저장 실패', e);
    return false;
  }
}

function loadGame() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return false;
    const d = JSON.parse(raw);
    if (d.v !== SAVE_VERSION) return false;
    G = {
      ...newGameState(),
      ...d,
      party: (d.party || []).map(deserializeMon).filter(Boolean),
      box: (d.box || []).map(deserializeMon).filter(Boolean),
      startedAt: Date.now(),
    };
    return true;
  } catch (e) {
    console.warn('불러오기 실패', e);
    return false;
  }
}

function hasSave() {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const d = JSON.parse(raw);
    if (d.v !== SAVE_VERSION) return null;
    return {
      badges: (d.badges || []).length,
      party: (d.party || []).length,
      caught: Object.keys(d.dexCaught || {}).length,
      playMs: d.playMs || 0,
      map: d.map,
    };
  } catch (e) {
    return null;
  }
}

function deleteSave() {
  try { localStorage.removeItem(SAVE_KEY); } catch (e) {}
}

function playTimeText() {
  const ms = G.playMs + (Date.now() - G.startedAt);
  const h = Math.floor(ms / 3600000);
  const m = Math.floor(ms / 60000) % 60;
  return `${h}시간 ${String(m).padStart(2, '0')}분`;
}
