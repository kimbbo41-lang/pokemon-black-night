/* 전투 한 판이 실제로 몇 초 걸리는지 잰다.

   헤드리스 크롬의 가상 시간은 setTimeout 에 넘긴 값만큼 performance.now() 를
   앞당긴다. 그래서 전투 시작부터 끝까지의 performance.now() 차이가
   플레이어가 체감하는 길이와 같다.

   주의: 상태를 폴링하면 그 대기도 가상 시간에 더해져 측정이 부풀어 오른다.
   그래서 폴링 대신 engine 의 훅(enableMenu)과 await 만으로 진행한다. */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (c, l) => { if (c) R.pass++; else R.fail.push(l); };

  say = async () => {}; sayAll = async () => {}; ask = async () => 0;
  askYesNo = async () => true; askReplaceMove = async () => 0;
  openPanel = () => {}; closePanel = () => {};
  fadeOut = async () => {}; fadeIn = async () => {}; whiteOut = async () => {};

  // 전투 메뉴가 처음 열리는 순간 = 등장 연출이 끝난 시점
  let introDone = null;
  const engEnable = enableMenu;
  enableMenu = function (on) {
    if (on && introDone === null) introDone = performance.now();
    return engEnable(on);
  };

  const tick = () => new Promise(r => setTimeout(r, 1));

  async function run(startFn) {
    introDone = null;
    const t0 = performance.now();
    const p = startFn();
    // 등장 연출이 끝날 때까지만 짧게 기다린다 (여기 대기는 측정에서 뺀다)
    for (let i = 0; i < 6000 && introDone === null; i++) await tick();
    const startAt = introDone != null ? introDone : t0;

    for (let t = 0; t < 200; t++) {
      if (!BT || BT.over) break;
      const me = S.player[S.pIdx];
      const legal = legalMoves(me);
      await doPlayerTurn(legal.length ? legal[0] : -1);
      if (!BT || BT.over) break;
      if (S.player[S.pIdx].fainted) {
        const nx = S.player.findIndex(m => !m.fainted);
        if (nx < 0) break;
        await chooseSwitch(nx);
      }
      for (let i = 0; i < 50 && S.busy; i++) await tick();   // 드물게만 돈다
    }
    await p;
    return (performance.now() - startAt) / 1000;
  }

  const avg = a => a.reduce((x, y) => x + y, 0) / a.length;

  try {
    /* 야생전 — 레벨이 비슷한 상대 */
    const wild = [];
    for (let i = 0; i < 6; i++) {
      G = newGameState();
      addMon(createMon(814, 30));
      wild.push(await run(() => startWildBattle(822, 28)));
    }

    /* 길 트레이너 — 2마리 */
    const road = [];
    for (let i = 0; i < 4; i++) {
      G = newGameState();
      addMon(createMon(814, 22));
      road.push(await run(() => startTrainerBattle({
        cls: '사냥꾼', name: '비솔', quote: 'q', loseQuote: 'l', prize: 0,
        team: [{ dex: 833, lv: 20 }, { dex: 835, lv: 21 }],
      })));
    }

    /* 수호자 — 4마리 */
    const gym = [];
    for (let i = 0; i < 4; i++) {
      G = newGameState();
      addMon(createMon(814, 38));
      addMon(createMon(832, 36));
      const g = gymById('fairy');
      gym.push(await run(() => startTrainerBattle({
        cls: '수호자', name: g.leader, quote: 'q', loseQuote: 'l', prize: 0, boss: true,
        team: g.team.map(t => ({ dex: t.dex, lv: t.lv })),
      })));
    }

    const w = avg(wild), r = avg(road), gy = avg(gym);
    ok(w > 2 && w < 300, `야생전 길이가 이상하다: ${w.toFixed(1)}초`);
    ok(gy > w, '수호자전이 야생전보다 짧다');

    R.log.push(`야생전 ${w.toFixed(1)}초  [${wild.map(x => x.toFixed(0)).join(' ')}]`);
    R.log.push(`길 트레이너(2) ${r.toFixed(1)}초  [${road.map(x => x.toFixed(0)).join(' ')}]`);
    R.log.push(`수호자(4) ${gy.toFixed(1)}초  [${gym.map(x => x.toFixed(0)).join(' ')}]`);
  } catch (e) {
    R.err = (e && e.stack ? e.stack : String(e)).split('\n').slice(0, 4).join(' | ');
  }

  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
