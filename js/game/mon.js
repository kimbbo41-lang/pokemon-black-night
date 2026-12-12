/* ─────────────────────────────────────────────────────────────────────
   포켓몬 개체 모델

   배틀 엔진(js/engine/battle.js)이 쓰는 '배틀 개체'와, 모험 중 들고 다니는
   '소지 개체'를 구분한다.

     소지 개체(inst) — 저장되는 영속 데이터. 레벨/경험치/개체값/기술/HP…
     배틀 개체(mon)  — 엔진이 한 번의 전투 동안 쓰는 객체. makeMon() 이 만든다.

   toBattleMon(inst) 로 변환하고, writeBack(mon) 으로 전투 결과를 되돌려 쓴다.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/* ===== 경험치 곡선 ===== */
// PokeAPI growth_rate 이름 → 누적 경험치 함수
const EXP_CURVE = {
  fast(n) { return Math.floor(4 * n * n * n / 5); },
  medium(n) { return n * n * n; },
  'medium-slow'(n) {
    return Math.max(0, Math.floor(1.2 * n ** 3 - 15 * n * n + 100 * n - 140));
  },
  slow(n) { return Math.floor(5 * n ** 3 / 4); },
  // 불규칙 (slow-then-very-fast)
  'slow-then-very-fast'(n) {
    const c = n ** 3;
    if (n < 50) return Math.floor(c * (100 - n) / 50);
    if (n < 68) return Math.floor(c * (150 - n) / 100);
    if (n < 98) return Math.floor(c * Math.floor((1911 - 10 * n) / 3) / 500);
    return Math.floor(c * (160 - n) / 100);
  },
  // 변동 (fast-then-very-slow)
  'fast-then-very-slow'(n) {
    const c = n ** 3;
    if (n < 15) return Math.floor(c * (Math.floor((n + 1) / 3) + 24) / 50);
    if (n < 36) return Math.floor(c * (n + 14) / 50);
    return Math.floor(c * (Math.floor(n / 2) + 32) / 50);
  },
};

const MAX_LV = 100;

function curveOf(dex) {
  const g = (DATA.mon[dex] && DATA.mon[dex].growth) || 'medium';
  return EXP_CURVE[g] || EXP_CURVE.medium;
}

/** 해당 레벨에 도달하기 위한 누적 경험치 */
function expAt(dex, lv) {
  return curveOf(dex)(Math.max(1, Math.min(MAX_LV, lv)));
}

/** 누적 경험치로부터 레벨 */
function levelFromExp(dex, exp) {
  const f = curveOf(dex);
  let lv = 1;
  while (lv < MAX_LV && f(lv + 1) <= exp) lv++;
  return lv;
}

/** 다음 레벨까지의 진행도 {cur, need, ratio} */
function expProgress(inst) {
  if (inst.lv >= MAX_LV) return { cur: 0, need: 0, ratio: 1 };
  const base = expAt(inst.dex, inst.lv);
  const next = expAt(inst.dex, inst.lv + 1);
  const cur = inst.exp - base;
  const need = next - base;
  return { cur, need, ratio: need > 0 ? Math.max(0, Math.min(1, cur / need)) : 1 };
}

/* ===== 성격 / 개체값 ===== */
const NATURE_NAMES = Object.keys(NATURE_KR);

function randNature() {
  return NATURE_NAMES[Math.floor(Math.random() * NATURE_NAMES.length)];
}

function randIv() {
  return [0, 0, 0, 0, 0, 0].map(() => Math.floor(Math.random() * 32));
}

/* ===== 기술 습득표 ===== */

/** 해당 레벨까지 배우는 기술 목록(레벨 순) */
function movesUpTo(dex, lv) {
  const learn = (DATA.mon[dex] && DATA.mon[dex].learn) || [];
  return learn.filter(([l]) => l <= lv).map(([, k]) => k);
}

/** 그 레벨에서 새로 배우는 기술 */
function movesAtLevel(dex, lv) {
  const learn = (DATA.mon[dex] && DATA.mon[dex].learn) || [];
  return learn.filter(([l]) => l === lv).map(([, k]) => k);
}

/** 레벨에 맞는 기본 기술 4개 (가장 최근에 배우는 것 우선) */
function defaultMoves(dex, lv) {
  const all = movesUpTo(dex, lv);
  if (!all.length) return ['__struggle__'];
  return all.slice(-4);
}

/* ===== 개체 생성 ===== */

/**
 * 소지 개체를 만든다.
 * @param {number|string} dex 전국도감 번호
 * @param {number} lv 레벨
 * @param {object} opt {moves, nature, iv, item, ability, nickname, shiny}
 */
function createMon(dex, lv, opt) {
  dex = String(dex);
  opt = opt || {};
  const sp = DATA.species[dex];
  if (!sp) throw new Error('알 수 없는 포켓몬 번호: ' + dex);

  const inst = {
    dex,
    lv,
    exp: expAt(dex, lv),
    nature: opt.nature || randNature(),
    iv: opt.iv || randIv(),
    ev: opt.ev || [0, 0, 0, 0, 0, 0],
    ability: opt.ability || pickAbility(sp.abs || []),
    item: opt.item || '',
    moves: (opt.moves || defaultMoves(dex, lv)).slice(0, 4),
    nickname: opt.nickname || null,
    friendship: opt.friendship != null ? opt.friendship : 70,
    shiny: opt.shiny != null ? opt.shiny : Math.random() < 1 / 1024,
    status: null,
    met: opt.met || null,       // 만난 장소
  };
  inst.pp = inst.moves.map(k => maxPpOf(k));
  inst.maxHp = computeMaxHp(inst);
  inst.hp = inst.maxHp;
  return inst;
}

function maxPpOf(key) {
  const mo = DATA.moves[key];
  return Math.floor(((mo && mo.pp) || 5) * 8 / 5); // 엔진과 동일 (포인트업 상당)
}

/** 소지 개체의 최대 HP (배틀 개체를 만들지 않고 계산) */
function computeMaxHp(inst) {
  const base = DATA.species[inst.dex].base.hp;
  return buildStat(base, inst.iv[0], inst.ev[0], 1, true, inst.lv);
}

/** 표시용 이름 */
function monName(inst) {
  return inst.nickname || DATA.species[inst.dex].ko;
}

/* ===== 배틀 개체 변환 ===== */

/** 소지 개체 → 엔진이 쓰는 배틀 개체 */
function toBattleMon(inst) {
  const set = {
    d: inst.dex,
    lv: inst.lv,
    m: inst.moves.slice(),
    n: inst.nature,
    e: inst.ev.slice(),
    it: inst.item || '',
    ability: inst.ability,
  };
  const mon = makeMon(set, inst.iv);
  // 영속 상태를 덮어쓴다 (makeMon 은 만전 상태로 만든다)
  mon.hp = Math.max(0, Math.min(mon.maxHp, inst.hp));
  mon.fainted = mon.hp <= 0;
  mon.status = inst.status || null;
  if (inst.pp) {
    inst.pp.forEach((v, i) => { if (i < mon.pp.length) mon.pp[i] = v; });
  }
  mon.nickname = inst.nickname || null;
  mon.ko = monName(inst);
  mon.shiny = !!inst.shiny;
  mon.inst = inst;      // 전투 후 되돌려 쓰기 위한 역참조
  return mon;
}

/** 전투 결과를 소지 개체에 반영 */
function writeBack(mon) {
  const inst = mon && mon.inst;
  if (!inst) return;
  inst.hp = Math.max(0, mon.hp);
  inst.status = mon.status || null;
  inst.pp = mon.pp.slice(0, inst.moves.length);
  inst.maxHp = mon.maxHp;
}

/** 야생/트레이너용 개체 (즉석 생성) */
function wildMon(dex, lv, opt) {
  return createMon(dex, lv, opt);
}

/* ===== 회복 ===== */

function healMon(inst) {
  inst.maxHp = computeMaxHp(inst);
  inst.hp = inst.maxHp;
  inst.status = null;
  inst.pp = inst.moves.map(k => maxPpOf(k));
}

/* ===== 경험치 / 레벨업 ===== */

/**
 * 쓰러뜨린 상대로부터 얻는 경험치.
 * @param {object} foe 배틀 개체(상대)
 * @param {number} participants 전투에 참가한 수
 * @param {boolean} trainer 트레이너전이면 1.5배
 */
function expGain(foe, participants, trainer) {
  const baseExp = (DATA.mon[foe.dex] && DATA.mon[foe.dex].baseExp) || 64;
  let e = Math.floor(baseExp * foe.lv / 5 / Math.max(1, participants));
  if (trainer) e = Math.floor(e * 1.5);
  return Math.max(1, e);
}

/**
 * 경험치를 주고 레벨업 결과를 반환한다. (기술 습득·진화는 호출자가 연출)
 * @returns {{levels:number[], learned:Array<{lv:number,move:string}>, evolve:?object}}
 */
function giveExp(inst, amount) {
  const out = { gained: 0, levels: [], learned: [], evolve: null };
  if (inst.lv >= MAX_LV) return out;

  const cap = expAt(inst.dex, MAX_LV);
  const before = inst.lv;
  inst.exp = Math.min(cap, inst.exp + amount);
  out.gained = amount;

  const after = levelFromExp(inst.dex, inst.exp);
  for (let lv = before + 1; lv <= after; lv++) {
    inst.lv = lv;
    out.levels.push(lv);
    for (const mv of movesAtLevel(inst.dex, lv)) {
      if (!inst.moves.includes(mv)) out.learned.push({ lv, move: mv });
    }
  }
  if (after > before) {
    const keepRatio = inst.maxHp > 0 ? inst.hp / inst.maxHp : 1;
    inst.maxHp = computeMaxHp(inst);
    // 레벨업하면 올라간 만큼 HP도 늘어난다 (비율 유지가 아니라 증가분 가산)
    inst.hp = Math.min(inst.maxHp, Math.max(1, Math.round(inst.maxHp * keepRatio) + 0));
    out.evolve = checkEvolution(inst);
  }
  return out;
}

/** 기술을 배운다. 자리가 없으면 false (호출자가 교체 UI) */
function learnMove(inst, key) {
  if (inst.moves.includes(key)) return true;
  if (inst.moves.length < 4) {
    inst.moves.push(key);
    inst.pp.push(maxPpOf(key));
    return true;
  }
  return false;
}

/** 기술을 자리 i 에 덮어쓴다 */
function replaceMove(inst, i, key) {
  inst.moves[i] = key;
  inst.pp[i] = maxPpOf(key);
}

/* ===== 진화 ===== */

/**
 * 지금 진화 조건을 만족하는지 검사.
 * 레벨업 진화와 돌 진화만 다룬다 (교환·장소·시간 조건은 레벨 조건으로 대체하지 않는다).
 * @returns {?{to:string, by:'level'|'item', item?:string}}
 */
function checkEvolution(inst, useItem) {
  const rec = DATA.mon[inst.dex];
  if (!rec || !rec.evo) return null;

  for (const e of rec.evo) {
    if (!DATA.species[String(e.to)]) continue;   // 데이터에 없는 종으로는 진화하지 않는다

    if (useItem) {
      if (e.trigger === 'use-item' && e.item === useItem) {
        return { to: String(e.to), by: 'item', item: e.item };
      }
      continue;
    }
    if (e.trigger !== 'level-up') continue;
    if (!e.lv) {
      // 친밀도 진화
      if (e.happiness && inst.friendship >= e.happiness) {
        return { to: String(e.to), by: 'level' };
      }
      continue;
    }
    if (inst.lv >= e.lv) return { to: String(e.to), by: 'level' };
  }
  return null;
}

/** 진화를 실제로 적용한다 */
function evolveTo(inst, toDex) {
  const keepRatio = inst.maxHp > 0 ? inst.hp / inst.maxHp : 1;
  inst.dex = String(toDex);
  const sp = DATA.species[inst.dex];
  // 진화 후 특성: 기존 특성이 새 종에도 있으면 유지, 없으면 새로 고른다
  if (!(sp.abs || []).includes(inst.ability)) {
    inst.ability = pickAbility(sp.abs || []);
  }
  inst.maxHp = computeMaxHp(inst);
  inst.hp = Math.max(1, Math.round(inst.maxHp * keepRatio));
  // 경험치 곡선이 바뀔 수 있으므로 현재 레벨에 맞게 보정
  inst.exp = Math.max(inst.exp, expAt(inst.dex, inst.lv));
  return inst;
}

/* ===== 포획 ===== */

// 볼 보정치
const BALLS = {
  poke: { ko: '몬스터볼', rate: 1 },
  great: { ko: '슈퍼볼', rate: 1.5 },
  ultra: { ko: '하이퍼볼', rate: 2 },
  master: { ko: '마스터볼', rate: 255 },
};

const STATUS_CATCH_BONUS = { slp: 2, frz: 2, par: 1.5, psn: 1.5, tox: 1.5, brn: 1.5 };

/**
 * 포획 판정 — 3세대 공식.
 * @returns {{caught:boolean, shakes:number}} shakes 0~3 (연출용)
 */
function tryCatch(foe, ballKey) {
  const ball = BALLS[ballKey] || BALLS.poke;
  if (ball.rate >= 255) return { caught: true, shakes: 3 };

  const rate = (DATA.mon[foe.dex] && DATA.mon[foe.dex].catch) || 45;
  const bonus = STATUS_CATCH_BONUS[foe.status] || 1;

  let a = ((3 * foe.maxHp - 2 * foe.hp) * rate * ball.rate) / (3 * foe.maxHp);
  a = Math.floor(a * bonus);

  if (a >= 255) return { caught: true, shakes: 3 };
  if (a < 1) a = 1;

  const b = Math.floor(1048560 / Math.floor(Math.sqrt(Math.floor(Math.sqrt(Math.floor(16711680 / a))))));
  let shakes = 0;
  for (let i = 0; i < 4; i++) {
    if (Math.floor(Math.random() * 65536) >= b) {
      return { caught: false, shakes };
    }
    shakes++;
  }
  return { caught: true, shakes: 3 };
}

/* ===== 직렬화 ===== */

function serializeMon(inst) {
  return {
    d: inst.dex, l: inst.lv, x: inst.exp, n: inst.nature,
    iv: inst.iv, ev: inst.ev, ab: inst.ability, it: inst.item,
    m: inst.moves, pp: inst.pp, nk: inst.nickname, f: inst.friendship,
    s: inst.shiny ? 1 : 0, hp: inst.hp, st: inst.status, mt: inst.met,
  };
}

function deserializeMon(o) {
  if (!o) return null;
  const inst = {
    dex: String(o.d), lv: o.l, exp: o.x, nature: o.n,
    iv: o.iv, ev: o.ev || [0, 0, 0, 0, 0, 0], ability: o.ab, item: o.it || '',
    moves: o.m.slice(), pp: (o.pp || []).slice(), nickname: o.nk || null,
    friendship: o.f != null ? o.f : 70, shiny: !!o.s,
    status: o.st || null, met: o.mt || null,
  };
  inst.maxHp = computeMaxHp(inst);
  inst.hp = Math.max(0, Math.min(inst.maxHp, o.hp != null ? o.hp : inst.maxHp));
  if (inst.pp.length !== inst.moves.length) inst.pp = inst.moves.map(k => maxPpOf(k));
  return inst;
}
