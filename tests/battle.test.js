/* 통합 점검 — 실제 전투를 끝까지 돌려본다.
   대화창은 입력을 기다리므로, 자동으로 넘어가게 바꿔 끼운 뒤 진행한다. */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (cond, label) => { if (cond) R.pass++; else R.fail.push(label); };

  // 대화·선택지를 자동 진행으로 교체
  say = async () => {};
  sayAll = async () => {};
  ask = async () => 0;
  askYesNo = async () => true;
  askReplaceMove = async () => 0;     // 기술이 꽉 차면 첫 칸을 교체
  openPanel = () => {};
  closePanel = () => {};
  fadeOut = async () => {};
  fadeIn = async () => {};
  whiteOut = async () => {};

  const waitIdle = async (limit) => {
    for (let i = 0; i < (limit || 4000); i++) {
      if (!S.busy) return true;
      await sleep(5);
    }
    return false;
  };

  /** 전투가 끝날 때까지 기술 1번을 계속 쓴다 */
  async function fight(promise, maxTurns) {
    let turns = 0;
    for (;;) {
      if (!BT || BT.over) break;
      if (turns++ > (maxTurns || 300)) { R.fail.push('전투가 끝나지 않는다'); break; }
      await waitIdle();
      if (!BT || BT.over) break;
      // 쓸 수 있는 기술을 고른다 (없으면 발버둥 = -1)
      const p = S.player[S.pIdx];
      const legal = legalMoves(p);
      await doPlayerTurn(legal.length ? legal[0] : -1);
      await waitIdle();
      // 내 포켓몬이 쓰러져 교체 메뉴가 떴으면 살아있는 포켓몬으로 교체
      if (BT && !BT.over && S.player[S.pIdx].fainted) {
        const nx = S.player.findIndex(m => !m.fainted);
        if (nx < 0) break;
        await chooseSwitch(nx);
        await waitIdle();
      }
    }
    return promise;
  }

  try {
    /* ───── 1. 야생 전투에서 승리 + 경험치 ───── */
    G = newGameState();
    const me = createMon(813, 12);          // 염버니 Lv12
    addMon(me);
    const expBefore = me.exp;
    const lvBefore = me.lv;

    let res = await fight(startWildBattle(401, 3));   // 귀뚤뚜기 Lv3 (약함)
    ok(res === 'win', `야생 전투 결과가 win 이 아니다: ${res}`);
    ok(me.exp > expBefore, '전투에서 이겼는데 경험치가 안 올랐다');
    ok(me.lv >= lvBefore, '레벨이 내려갔다');
    ok(BT === null, '전투가 끝났는데 BT 가 남아있다');
    R.log.push(`야생전: ${res}, 경험치 ${expBefore}→${me.exp}, Lv.${lvBefore}→${me.lv}`);

    /* ───── 2. 전투 후 HP/PP 가 소지 개체에 반영되는가 ───── */
    ok(me.hp <= me.maxHp && me.hp > 0, `전투 후 HP 이상: ${me.hp}/${me.maxHp}`);
    ok(me.pp.length === me.moves.length, 'PP 배열 길이가 기술 수와 다르다');
    ok(me.pp.some((v, i) => v < maxPpOf(me.moves[i])), '전투했는데 PP가 하나도 줄지 않았다');

    /* ───── 3. 포획 ───── */
    G = newGameState();
    const catcher = createMon(813, 30);
    addMon(catcher);
    bagAdd('master', 5);
    const partyBefore = G.party.length;

    const p3 = startWildBattle(396, 5);
    await waitIdle();
    await throwBall('master');              // 마스터볼은 반드시 잡힌다
    res = await p3;
    ok(res === 'caught', `포획 결과가 caught 이 아니다: ${res}`);
    ok(G.party.length === partyBefore + 1, '잡았는데 파티에 들어오지 않았다');
    ok(G.dexCaught['396'] === 1, '도감에 포획 기록이 안 남았다');
    ok(bagCount('master') === 4, '마스터볼이 소모되지 않았다');
    R.log.push(`포획: 파티 ${partyBefore}→${G.party.length}`);

    /* ───── 4. 트레이너전 — 상대 3마리를 모두 쓰러뜨려야 끝난다 ───── */
    G = newGameState();
    const ace = createMon(813, 45);         // 충분히 강하게
    addMon(ace);
    const aceExp = ace.exp;
    const moneyBefore = G.money;

    res = await fight(startTrainerBattle({
      cls: '테스트', name: '시험관', quote: '간다!', loseQuote: '졌다.',
      prize: 500,
      team: [{ dex: 74, lv: 10 }, { dex: 438, lv: 10 }, { dex: 95, lv: 12 }],
    }));
    ok(res === 'win', `트레이너전 결과가 win 이 아니다: ${res}`);
    ok(G.money === moneyBefore + 500, `상금이 들어오지 않았다: ${G.money}`);
    ok(ace.exp > aceExp, '트레이너전 경험치가 안 들어왔다');
    R.log.push(`트레이너전: ${res}, 경험치 +${ace.exp - aceExp}, 상금 ${G.money - moneyBefore}`);

    /* ───── 5. 패배 처리 ───── */
    G = newGameState();
    const weak = createMon(401, 2);         // 귀뚤뚜기 Lv2
    weak.moves = ['Tackle'];
    weak.pp = [10];
    addMon(weak);
    res = await fight(startWildBattle(95, 60));   // 롱스톤 Lv60 — 이길 수 없다
    ok(res === 'lose', `패배해야 하는데 결과가 ${res}`);
    ok(weak.hp === 0, '패배했는데 HP가 남아있다');
    R.log.push(`패배전: ${res}`);

    /* ───── 6. 레벨업으로 기술을 배우는가 ───── */
    G = newGameState();
    const learner = createMon(396, 4);      // 찌르꼬
    learner.moves = learner.moves.slice(0, 1);
    learner.pp = [maxPpOf(learner.moves[0])];
    addMon(learner);
    const movesBefore = learner.moves.length;
    const up = giveExp(learner, expAt('396', 15) - learner.exp + 1);
    ok(up.levels.length > 0, '레벨이 안 올랐다');
    for (const L of up.learned) {
      ok(!!DATA.moves[L.move], '없는 기술을 배우려 한다: ' + L.move);
    }
    ok(up.learned.length > 0, `Lv.${learner.lv} 까지 올렸는데 배우는 기술이 없다`);
    // 실제로 배우게 해 본다
    for (const L of up.learned) learnMove(learner, L.move);
    ok(learner.moves.length > movesBefore, '기술을 배우지 못했다');
    ok(learner.moves.length <= 4, '기술이 4개를 넘었다: ' + learner.moves.length);
    ok(learner.pp.length === learner.moves.length, '기술과 PP 개수가 안 맞는다');
    R.log.push(`레벨업: Lv.4→${learner.lv}, 기술 ${movesBefore}→${learner.moves.length}개`);

    /* ───── 7. 진화가 전투 중에 일어나도 깨지지 않는가 ───── */
    G = newGameState();
    const evoMon = createMon(390, 13);      // 불꽃숭이 — Lv14 진화
    addMon(evoMon);
    res = await fight(startWildBattle(401, 2));
    ok(res === 'win', `진화 테스트 전투 결과: ${res}`);
    // 레벨 13→14 가 됐다면 진화했어야 한다
    if (evoMon.lv >= 14) {
      ok(evoMon.dex === '391', `Lv.${evoMon.lv} 인데 진화하지 않았다 (dex ${evoMon.dex})`);
      ok(evoMon.hp > 0 && evoMon.hp <= evoMon.maxHp, '진화 후 HP 이상');
    }
    R.log.push(`진화 테스트: Lv.${evoMon.lv}, dex ${evoMon.dex}`);

    /* ───── 8. 도망 ───── */
    G = newGameState();
    const runner = createMon(813, 50);      // 빠르다
    addMon(runner);
    const p8 = startWildBattle(401, 2);
    await waitIdle();
    let fled = false;
    for (let i = 0; i < 20 && BT && !BT.over; i++) {
      await runAway();
      await waitIdle();
    }
    res = await p8;
    fled = res === 'fled';
    ok(fled, `도망치지 못했다: ${res}`);
    R.log.push(`도망: ${res}`);

  } catch (e) {
    R.err = (e && e.stack ? e.stack : String(e)).split('\n').slice(0, 5).join(' | ');
  }

  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
