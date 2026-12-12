/* ─────────────────────────────────────────────────────────────────────
   부팅 — 타이틀, 새 게임, 이어하기, 버튼 배선
   ───────────────────────────────────────────────────────────────────── */
'use strict';

function $id(id) { return document.getElementById(id); }

/* ===== 타이틀 ===== */

function refreshTitle() {
  const s = hasSave();
  const cont = $id('btn-continue');
  const del = $id('btn-delete');
  const info = $id('save-info');
  if (s) {
    cont.classList.remove('hidden');
    del.classList.remove('hidden');
    const h = Math.floor(s.playMs / 3600000);
    const m = Math.floor(s.playMs / 60000) % 60;
    const mapName = MAPS[s.map] ? MAPS[s.map].name : '어딘가';
    info.innerHTML = `저장 기록 — ${mapName} · 배지 ${s.badges}개 · 잡은 포켓몬 ${s.caught} · ${h}시간 ${String(m).padStart(2, '0')}분`;
  } else {
    cont.classList.add('hidden');
    del.classList.add('hidden');
    info.textContent = '저장된 기록이 없습니다.';
  }
}

function updateHeader() {
  const el = $id('hdr-info');
  if (!el) return;
  if (currentScreen() === 'title') { el.textContent = '—'; return; }
  const c = dexCounts();
  el.textContent = `배지 ${G.badges.length} · 도감 ${c.caught} · ${G.money.toLocaleString()}원`;
}

/* ===== 새 게임 ===== */

async function startNewGame() {
  audioInit();
  G = newGameState();

  showScreen('world');
  enterMap('home_room', 6, 6, 'down');
  updateHeader();

  await sayAll([
    '…',
    '포켓몬. 이 세계 어디에나 있는 신비한 생물.',
    '들판에, 바다에, 하늘에. 사람과 함께 걷기도 하고 맞서 싸우기도 한다.',
    '그 모든 것을 아직 아무도 전부 알지 못한다.',
  ]);

  const name = prompt('트레이너의 이름을 입력하세요 (6자 이내)', '민');
  if (name && name.trim()) G.playerName = name.trim().slice(0, 6);

  await sayAll([
    `좋아, 너의 이름은 <b>${G.playerName}</b>(이)구나.`,
    `그리고 또 한 명. 네 소꿉친구이자 라이벌 — <b>${G.rivalName}</b>.`,
    '자, 너만의 이야기를 시작해 보자!',
  ]);
  await say('(아침이다. 방에서 나가 보자.)');
  saveGame();
  updateHeader();
}

async function continueGame() {
  audioInit();
  if (!loadGame()) {
    await say('저장된 기록을 읽을 수 없었다…');
    return;
  }
  showScreen('world');
  enterMap(G.map, G.x, G.y, G.dir);
  updateHeader();
  await say(`${MAPS[G.map] ? MAPS[G.map].name : ''}에서 이야기를 이어간다.`);
}

/* ===== 배선 ===== */

function wire() {
  $id('btn-new').onclick = async () => {
    if (hasSave() && !(await askYesNo('저장된 기록이 있습니다. 처음부터 시작하면 지워집니다. 계속할까요?'))) return;
    deleteSave();
    startNewGame();
  };
  $id('btn-continue').onclick = () => continueGame();
  $id('btn-delete').onclick = async () => {
    if (await askYesNo('저장 기록을 정말 지울까요? 되돌릴 수 없습니다.')) {
      deleteSave();
      refreshTitle();
      await say('저장 기록을 지웠다.');
    }
  };

  // 필드 하단 버튼
  $id('btn-menu').onclick = () => { if (!W.busy) openMainMenu(); };
  $id('btn-party').onclick = () => { if (!W.busy) openParty(); };
  $id('btn-bag-field').onclick = () => {
    if (!W.busy) openBag({ onPick: (it) => useItemInField(it) });
  };
  $id('btn-dex').onclick = () => { if (!W.busy) openDex(); };
  $id('btn-save').onclick = async () => {
    if (W.busy) return;
    const ok = saveGame();
    toast(ok ? '저장했습니다' : '저장 실패');
    updateHeader();
  };
  $id('panel-close').onclick = () => closePanel();

  // 전투 버튼 (엔진이 배선하지 않는 어드벤처 전용)
  $id('btn-ball').onclick = () => {
    if (!BT || S.busy) return;
    openBag({
      kinds: ['ball'],
      onPick: async (it) => { closePanel(); await throwBall(it.id); },
    });
  };
  $id('btn-bag').onclick = () => {
    if (!BT || S.busy) return;
    openBag({
      kinds: ['heal', 'cure', 'ball'],
      onPick: async (it) => {
        closePanel();
        const used = await useItemInBattle(it.id);
        if (!used) {
          msg('지금은 효과가 없다!');
          enableMenu(true);
        }
      },
    });
  };
  $id('btn-run').onclick = () => { if (BT && !S.busy) runAway(); };
}

/* ===== 시작 ===== */

window.addEventListener('DOMContentLoaded', () => {
  wire();
  startWorld();
  showScreen('title');
  refreshTitle();

  const errs = validateMaps();
  const c = `포켓몬 ${Object.keys(DATA.species).length}종 · 기술 ${Object.keys(DATA.moves).length}개 · 특성 ${Object.keys(DATA.abilities).length}개`;
  $id('credit').innerHTML = errs.length
    ? `${c}<br><span style="color:#f6c445">맵 데이터 경고 ${errs.length}건 (콘솔 확인)</span>`
    : c;
  if (errs.length) console.warn('맵 검사:\n' + errs.join('\n'));

  setInterval(updateHeader, 2000);
});
