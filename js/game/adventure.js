/* ─────────────────────────────────────────────────────────────────────
   전투 흐름 (어드벤처)

   배틀 엔진은 '한 판의 전투 규칙'만 안다. 야생/트레이너 구분, 포획, 경험치,
   레벨업·진화, 전멸 처리는 모두 이 파일이 맡는다.

   엔진이 호출하는 훅 세 개를 여기서 구현한다.
     onFoeFainted(mon) — 상대 한 마리를 쓰러뜨렸을 때
     winRound()        — 상대를 전멸시켰을 때
     loseGame()        — 내가 전멸했을 때
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/** 현재 전투 문맥. 전투 중에만 값이 있다. */
let BT = null;

/* ===== 엔진 함수 감싸기 ===== */
// 엔진의 renderBattle / enableMenu 에 어드벤처 UI(경험치 바, 가방·도망 버튼)를 덧붙인다.
const _engRenderBattle = renderBattle;
const _engEnableMenu = enableMenu;
const _engOnSwitchIn = onSwitchIn;

renderBattle = function () {
  _engRenderBattle();
  renderExpBar();
  renderBallCount();
};

enableMenu = function (on) {
  _engEnableMenu(on);
  const canAct = !!on && !!BT && !BT.over;
  setBtn('btn-bag', canAct);
  setBtn('btn-run', canAct);
  setBtn('btn-ball', canAct && BT && BT.kind === 'wild');
};

onSwitchIn = async function (m, side) {
  // 내보낸 포켓몬은 경험치 분배 대상에 들어간다
  if (side === 'p' && BT && m && m.inst) BT.participants.add(m.inst);
  return _engOnSwitchIn(m, side);
};

function setBtn(id, on) {
  const b = document.getElementById(id);
  if (!b) return;
  b.classList.toggle('hidden', !BT);
  b.disabled = !on;
}

/* ===== 경험치 바 ===== */

function renderExpBar() {
  const el = document.getElementById('exp-bar');
  if (!el) return;
  const p = S.player && S.player[S.pIdx];
  if (!p || !p.inst) { el.classList.add('hidden'); return; }
  el.classList.remove('hidden');
  const pr = expProgress(p.inst);
  el.querySelector('i').style.width = (pr.ratio * 100) + '%';
  el.querySelector('span').textContent =
    p.inst.lv >= MAX_LV ? 'Lv.MAX' : `다음 레벨까지 ${pr.need - pr.cur}`;
}

function renderBallCount() {
  const el = document.getElementById('ball-count');
  if (el) el.textContent = bagCount('poke') + bagCount('great') + bagCount('ultra') + bagCount('master');
}

/* ===== 전투 상태 초기화 ===== */

/** 엔진의 전투 상태를 깨끗하게 만든다 (팩토리 startRound 과 동일한 항목) */
function resetFieldState() {
  reset();
  S.weather = null; S.weatherN = 0;
  S.pHaz = {}; S.eHaz = {}; S._eSwitchCd = 0;
  S.pScreen = { reflect: 0, light: 0 }; S.eScreen = { reflect: 0, light: 0 };
  S.pSide = { safeguard: 0, tailwind: 0 }; S.eSide = { safeguard: 0, tailwind: 0 };
  S.pFuture = null; S.eFuture = null; S.pWish = null; S.eWish = null;
  S.trickRoom = 0; S.waterSport = 0; S.mudSport = 0;
  S.gimmick = null; S.gimmickUsed = false; S.gArmed = false;
}

/** 내 파티를 배틀 개체로 올린다 */
function loadPlayerTeam() {
  S.player = G.party.map(toBattleMon);
  S.pIdx = S.player.findIndex(m => !m.fainted);
  if (S.pIdx < 0) S.pIdx = 0;
}

/* ===== 야생 전투 ===== */

/**
 * @param {number|string} dex
 * @param {number} lv
 * @param {object} opt {canFlee:true, intro:'...'}
 * @returns {Promise<'win'|'lose'|'caught'|'fled'>}
 */
function startWildBattle(dex, lv, opt) {
  opt = opt || {};
  const foe = wildMon(dex, lv);
  markSeen(foe.dex);

  return new Promise(async (resolve) => {
    BT = {
      kind: 'wild', over: false, resolve,
      participants: new Set(),
      escapeTries: 0,
      canFlee: opt.canFlee !== false,
      wildInst: foe,
    };
    resetFieldState();
    loadPlayerTeam();
    S.enemy = [toBattleMon(foe)];
    S.eIdx = 0;

    showScreen('battle');
    S.busy = true;
    const es = $('enemy-sprite'), ps = $('player-sprite');
    renderBattle(); enableMenu(false);
    es.style.visibility = 'hidden'; ps.style.visibility = 'hidden';

    msg(opt.intro || `앗! 야생 <b>${eActive().ko}</b>이(가) 튀어나왔다!`);
    sfx('select'); await sleep(1100);

    es.style.visibility = 'visible';
    es.classList.remove('slide-in-right'); void es.offsetWidth; es.classList.add('slide-in-right');
    await sleep(500);

    ps.style.visibility = 'visible';
    ps.classList.remove('slide-in-left'); void ps.offsetWidth; ps.classList.add('slide-in-left');
    msg(`가라, ${active().ko}!`); sfx('select'); await sleep(850);

    await onSwitchIn(eActive(), 'e');
    await onSwitchIn(active(), 'p');
    bgmStart();
    S.busy = false;
    msg('무엇을 할까?');
    enableMenu(true);
  });
}

/* ===== 트레이너 전투 ===== */

/**
 * @param {object} def {cls,name,icon,quote,loseQuote,team:[{dex,lv,moves,item,nature,iv}],prize}
 * @returns {Promise<'win'|'lose'>}
 */
function startTrainerBattle(def) {
  return new Promise(async (resolve) => {
    BT = {
      kind: 'trainer', over: false, resolve,
      participants: new Set(),
      trainer: def,
      canFlee: false,
    };
    resetFieldState();
    loadPlayerTeam();
    S.enemy = def.team.map(t => {
      const inst = createMon(t.dex, t.lv, {
        moves: t.moves, item: t.item, nature: t.nature,
        iv: t.iv != null ? (Array.isArray(t.iv) ? t.iv : [t.iv, t.iv, t.iv, t.iv, t.iv, t.iv]) : undefined,
        ability: t.ability,
      });
      markSeen(inst.dex);
      const m = toBattleMon(inst);
      m.inst = null;          // 상대 개체는 되돌려 쓸 필요가 없다
      m.lv = t.lv;
      return m;
    });
    S.eIdx = 0;
    S.trainer = def;

    showScreen('battle');
    S.busy = true;
    const es = $('enemy-sprite'), ps = $('player-sprite');
    renderBattle(); enableMenu(false);
    es.style.visibility = 'hidden'; ps.style.visibility = 'hidden';

    msg(`${def.boss ? '⚡ ' : ''}${def.icon ? def.icon + ' ' : ''}${def.cls || ''} <b>${def.name}</b>이(가) 승부를 걸어왔다!`);
    sfx(def.boss ? 'win' : 'select'); await sleep(1200);
    if (def.quote) { msg(`${def.name}: 「${def.quote}」`); await sleep(1500); }

    es.style.visibility = 'visible';
    es.classList.remove('slide-in-right'); void es.offsetWidth; es.classList.add('slide-in-right');
    msg(`${def.name}은(는) ${eActive().ko}을(를) 내보냈다!`); sfx('select'); await sleep(1050);

    ps.style.visibility = 'visible';
    ps.classList.remove('slide-in-left'); void ps.offsetWidth; ps.classList.add('slide-in-left');
    msg(`가라, ${active().ko}!`); sfx('select'); await sleep(850);

    await onSwitchIn(eActive(), 'e');
    await onSwitchIn(active(), 'p');
    bgmStart();
    S.busy = false;
    msg('무엇을 할까?');
    enableMenu(true);
  });
}

/* ===== 엔진 훅: 상대 1마리 격파 → 경험치 ===== */

/**
 * 상대를 한 마리 쓰러뜨렸다.
 *
 * 싸운 포켓몬은 경험치를 그대로 받고, 학습장치가 있으면 파티의 나머지도
 * 절반씩 받는다. 이게 없으면 파티를 키우는 데 필요한 경험치를 거의 전부
 * 야생에서 메워야 해서 풀숲을 수백 번 돌게 된다.
 */
async function onFoeFainted(foe) {
  if (!BT || !foe) return;

  const parts = [...BT.participants].filter(i => i && i.hp > 0);
  if (!parts.length) return;

  const trainer = BT.kind === 'trainer';
  const full = expGain(foe, parts.length, trainer);

  // 싸운 쪽은 한 마리씩 보여 준다
  for (const inst of parts) {
    const res = giveExp(inst, full);
    if (!res.gained) continue;
    msg(`${monName(inst)}은(는) 경험치 ${full}를 얻었다!`);
    renderBattle();
    await sleep(850);
    await showGrowth(inst, res);
  }

  if (!hasExpShare()) return;

  // 학습장치 몫은 한 줄로 묶는다.
  // 파티마다 한 줄씩 띄우면 전투가 두 배로 길어진다.
  const half = Math.max(1, Math.floor(full / 2));
  const rest = [];
  for (const inst of G.party) {
    if (inst.hp <= 0 || parts.includes(inst)) continue;
    const res = giveExp(inst, half);
    if (res.gained) rest.push({ inst, res });
  }
  if (!rest.length) return;

  msg(`학습장치 — ${rest.map(r => monName(r.inst)).join(', ')}도 경험치 ${half}를 얻었다!`);
  renderBattle();
  await sleep(900);

  // 레벨이 오른 아이만 따로 보여 준다
  for (const { inst, res } of rest) await showGrowth(inst, res);
}

/** 레벨업 · 기술 습득 · 진화 연출 (경험치 메시지 뒤에 이어 붙인다) */
async function showGrowth(inst, res) {
  for (const lv of res.levels) {
    sfx('heal');
    msg(`${monName(inst)}은(는) <b>Lv.${lv}</b>(으)로 올랐다!`);
    syncBattleMon(inst);
    renderBattle();
    await sleep(900);
  }
  for (const L of res.learned) await teachMove(inst, L.move);
  if (res.evolve) await doEvolve(inst, res.evolve.to);
}

/** 학습장치를 지니고 있는가 */
function hasExpShare() {
  return bagCount('expshare') > 0;
}

/** 소지 개체의 레벨/최대HP 변화를 배틀 개체에 반영 */
function syncBattleMon(inst) {
  const m = S.player.find(x => x && x.inst === inst);
  if (!m) return;
  const fresh = toBattleMon(inst);
  m.lv = inst.lv;
  m.maxHp = fresh.maxHp;
  m.stats = fresh.stats;
  m.hp = Math.min(m.maxHp, inst.hp);
}

/* ===== 기술 습득 ===== */

async function teachMove(inst, key) {
  const mo = DATA.moves[key];
  if (!mo) return;
  if (learnMove(inst, key)) {
    msg(`${monName(inst)}은(는) <b>${mo.ko}</b>을(를) 배웠다!`);
    sfx('heal');
    syncMoves(inst);
    await sleep(1100);
    return;
  }
  // 자리가 없다 → 교체 선택
  const pick = await askReplaceMove(inst, key);
  if (pick < 0) {
    msg(`${monName(inst)}은(는) ${mo.ko}을(를) 배우지 않았다.`);
    await sleep(900);
    return;
  }
  const oldKo = DATA.moves[inst.moves[pick]].ko;
  replaceMove(inst, pick, key);
  msg(`${monName(inst)}은(는) ${oldKo}을(를) 잊고 <b>${mo.ko}</b>을(를) 배웠다!`);
  sfx('heal');
  syncMoves(inst);
  await sleep(1200);
}

/** 기술 변경을 배틀 개체에 반영 */
function syncMoves(inst) {
  const m = S.player.find(x => x && x.inst === inst);
  if (!m) return;
  m.moves = inst.moves.slice();
  m.pp = inst.pp.slice();
  m.maxpp = inst.moves.map(k => maxPpOf(k));
}

/* ===== 진화 ===== */

async function doEvolve(inst, toDex) {
  const fromKo = DATA.species[inst.dex].ko;
  const toKo = DATA.species[String(toDex)].ko;
  msg(`...? ${monName(inst)}의 모습이...!`);
  sfx('select');
  await sleep(1300);

  evolveTo(inst, toDex);
  markCaught(inst.dex);
  syncBattleMon(inst);
  const m = S.player.find(x => x && x.inst === inst);
  if (m) {
    const fresh = toBattleMon(inst);
    m.dex = inst.dex; m.spriteId = inst.dex;
    m.ko = monName(inst);
    m.types = fresh.types.slice(); m.origTypes = fresh.origTypes.slice();
    m.base = fresh.base;
    m.ability = fresh.ability; m.abilityKo = fresh.abilityKo;
  }
  renderBattle();
  sfx('win');
  msg(`축하합니다! ${fromKo}은(는) <b>${toKo}</b>(으)로 진화했다!`);
  await sleep(1800);

  // 진화 직후 배우는 기술
  for (const mv of movesAtLevel(inst.dex, inst.lv)) {
    if (!inst.moves.includes(mv)) await teachMove(inst, mv);
  }
}

/* ===== 포획 ===== */

async function throwBall(ballId) {
  if (!BT || BT.over || S.busy) return;
  if (BT.kind !== 'wild') {
    S._note = '다른 사람의 포켓몬에게 볼을 던질 수는 없다!';
    msg(S._note); S._note = null;
    return;
  }
  if (!bagUse(ballId, 1)) return;

  S.busy = true;
  enableMenu(false);
  const foe = eActive();
  const ball = BALLS[ballId];
  msg(`${G.playerName}은(는) ${ball.ko}을(를) 던졌다!`);
  sfx('select');
  renderBallCount();
  await sleep(900);

  const res = tryCatch(foe, ballId);
  const es = $('enemy-sprite');
  es.style.transition = 'opacity .3s';
  es.style.opacity = '0.25';
  await sleep(400);

  for (let i = 0; i < Math.max(1, res.shakes); i++) {
    msg('…'.repeat(i + 1));
    sfx('hit');
    await sleep(650);
  }

  if (!res.caught) {
    es.style.opacity = '1';
    msg(`앗! ${foe.ko}이(가) 볼에서 튀어나왔다!`);
    sfx('faint');
    await sleep(1100);
    S.busy = false;
    // 포획 시도는 한 턴을 쓴다 → 상대 행동
    await foeFreeTurn();
    return;
  }

  // 포획 성공
  sfx('win');
  msg(`축하합니다! <b>${foe.ko}</b>을(를) 잡았다!`);
  await sleep(1500);

  const inst = BT.wildInst;
  writeBack(foe);
  inst.met = currentMapName();
  const where = addMon(inst);
  msg(where === 'party'
    ? `${monName(inst)}을(를) 파티에 넣었다.`
    : `파티가 가득 차서 ${monName(inst)}을(를) 보관함으로 보냈다.`);
  await sleep(1300);

  if (!flag('firstCatch')) {
    setFlag('firstCatch');
    msg('포켓몬 도감에 새로운 데이터가 등록되었다!');
    await sleep(1300);
  }
  endBattle('caught');
}

/**
 * 포획 실패·도구 사용처럼 내가 기술을 쓰지 않고 턴을 소비했을 때, 상대만 행동시킨다.
 *
 * 엔진의 runTurn(pMove,eMove) 는 양쪽 기술 이름을 모두 요구하므로(M(null) 에서 예외)
 * 그대로 쓸 수 없다. runTurn 의 '상대 행동 + 턴 종료' 절차만 같은 순서로 재현한다.
 */
async function foeFreeTurn() {
  if (!BT || BT.over) return;
  S.busy = true;
  enableMenu(false);

  // 도구를 쓴 턴에 상대가 교체까지 하면 어색하므로 교체는 막는다
  const dec = enemyDecide(false);
  const eMove = dec && dec.name ? dec.name : '__struggle__';

  S._queued = { p: null, e: eMove };   // 기습 판정용 (null 가드 있음)
  active()._acted = false;
  eActive()._acted = false;

  if (!active().fainted && !eActive().fainted) {
    await useMove(eActive(), active(), eMove, 'e');
  }
  let fr = await handleFaints();
  if (fr === 'stop') { S.busy = false; return; }
  await handlePivot('e');

  if (fr !== 'ended') {
    const endOrder = speedOf(active()) >= speedOf(eActive()) ? ['p', 'e'] : ['e', 'p'];
    for (const who of endOrder) await endTurn(who === 'p' ? active() : eActive(), who);
    if ((await handleFaints()) === 'stop') { S.busy = false; return; }
  }
  await resolveFuture('p');
  await resolveFuture('e');
  if ((await handleFaints()) === 'stop') { S.busy = false; return; }

  endOfTurnCleanup();
  renderBattle();
  S.busy = false;
  finishTurn();
}

/* ===== 도망 ===== */

async function runAway() {
  if (!BT || BT.over || S.busy) return;
  if (BT.kind === 'trainer') {
    msg('트레이너와의 승부에서는 도망칠 수 없다!');
    await sleep(1100);
    msg('무엇을 할까?');
    return;
  }
  S.busy = true;
  enableMenu(false);
  BT.escapeTries++;

  const p = active(), e = eActive();
  // 3세대 도주 공식
  const a = effStat(p, 'spe'), b = effStat(e, 'spe');
  const odds = b > 0 ? (Math.floor(a * 128 / b) + 30 * BT.escapeTries) % 256 : 256;
  const ok = a > b || Math.floor(Math.random() * 256) < odds;

  if (ok) {
    msg('무사히 도망쳤다!');
    sfx('select');
    await sleep(1000);
    endBattle('fled');
  } else {
    msg('도망칠 수 없었다!');
    await sleep(900);
    S.busy = false;
    await foeFreeTurn();
  }
}

/* ===== 엔진 훅: 전투 종료 ===== */

async function winRound() {
  if (!BT || BT.over) return;
  if (BT.kind === 'trainer') {
    const def = BT.trainer;
    msg(`${def.cls || ''} ${def.name}을(를) 쓰러뜨렸다!`);
    sfx('win');
    await sleep(1300);
    if (def.loseQuote) {
      msg(`${def.name}: 「${def.loseQuote}」`);
      await sleep(1600);
    }
    if (def.prize) {
      G.money += def.prize;
      msg(`상금으로 ${def.prize}원을 받았다!`);
      await sleep(1200);
    }
  } else {
    msg(`야생 ${eActive().ko}을(를) 쓰러뜨렸다!`);
    sfx('win');
    await sleep(1100);
  }
  endBattle('win');
}

async function loseGame() {
  if (!BT || BT.over) return;
  msg(`${G.playerName}에게는 싸울 수 있는 포켓몬이 없다!`);
  sfx('faint');
  await sleep(1400);
  msg('눈앞이 캄캄해졌다...');
  await sleep(1500);
  endBattle('lose');
}

/** 전투를 끝내고 결과를 반환한다 */
function endBattle(result) {
  if (!BT || BT.over) return;
  BT.over = true;
  bgmStop();

  // 내 포켓몬 상태를 소지 개체로 되돌려 쓴다
  S.player.forEach(m => { revertGimmick(m); writeBack(m); });

  const resolve = BT.resolve;
  BT = null;
  enableMenu(false);
  saveGame();
  if (resolve) resolve(result);
}

function currentMapName() {
  const m = MAPS[G.map];
  return m ? m.name : '어딘가';
}

/* ===== 가방 (전투 중) ===== */

async function useItemInBattle(id) {
  const it = FIELD_ITEMS[id];
  if (!it || !BT || BT.over) return false;

  if (it.kind === 'ball') {
    await throwBall(id);
    return true;
  }
  const target = active();
  if (!target || !target.inst) return false;

  if (it.kind === 'heal') {
    if (target.hp >= target.maxHp && !it.cure) return false;
    if (!bagUse(id, 1)) return false;
    S.busy = true; enableMenu(false);
    const before = target.hp;
    target.hp = Math.min(target.maxHp, target.hp + it.heal);
    if (it.cure === 'all') target.status = null;
    writeBack(target);
    renderBattle();
    msg(`${monName(target.inst)}의 HP가 ${target.hp - before} 회복되었다!`);
    sfx('heal');
    await sleep(1100);
    S.busy = false;
    await foeFreeTurn();
    return true;
  }
  if (it.kind === 'cure') {
    if (!target.status || !it.cure.includes(target.status)) return false;
    if (!bagUse(id, 1)) return false;
    S.busy = true; enableMenu(false);
    target.status = null;
    writeBack(target);
    renderBattle();
    msg(`${monName(target.inst)}의 상태이상이 회복되었다!`);
    sfx('heal');
    await sleep(1100);
    S.busy = false;
    await foeFreeTurn();
    return true;
  }
  return false;
}
