/* 첫 승부가 공평한지 잰다.

   라이벌은 내 스타터에 강한 타입을 가져간다. 그런데 Lv5 습득표가 종마다 달라서,
   어떤 조합은 상대만 자속 효과굉장 기술을 들고 시작한다.
   양쪽 모두 엔진의 전략 AI 로 두어 승률을 센다. */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (c, l) => { if (c) R.pass++; else R.fail.push(l); };

  say = async () => {}; sayAll = async () => {}; ask = async () => 0;
  askYesNo = async () => true; askReplaceMove = async () => 0;
  openPanel = () => {}; closePanel = () => {};
  fadeOut = async () => {}; fadeIn = async () => {}; whiteOut = async () => {};

  const tick = () => new Promise(r => setTimeout(r, 1));

  /** 내 쪽도 AI 로 둔다 — '아무 기술이나' 보다 실제 플레이에 가깝다 */
  function bestMoveIdx() {
    const me = active(), foe = eActive();
    const legal = legalMoves(me);
    if (!legal.length) return -1;
    const name = enemyChooseMove(me, foe);        // 엔진의 전략 선택
    const i = me.moves.indexOf(name);
    return legal.includes(i) ? i : legal[0];
  }

  async function playOnce(mine, theirs) {
    G = newGameState();
    setFlag('gotStarter', String(mine));
    addMon(createMon(mine, 5));
    const p = startTrainerBattle({
      cls: '소꿉동무', name: '이루', quote: 'q', loseQuote: 'l', prize: 0,
      team: rivalTeam(0),
    });
    for (let i = 0; i < 4000 && S.busy; i++) await tick();
    for (let t = 0; t < 120; t++) {
      if (!BT || BT.over) break;
      await doPlayerTurn(bestMoveIdx());
      if (!BT || BT.over) break;
      if (S.player[S.pIdx].fainted) {
        const nx = S.player.findIndex(m => !m.fainted);
        if (nx < 0) break;
        await chooseSwitch(nx);
      }
      for (let i = 0; i < 60 && S.busy; i++) await tick();
    }
    return p;
  }

  try {
    // 주사위를 고정한다.
    // 승률을 재는 검사라 표본이 적으면 같은 코드에도 붙었다 떨어졌다 한다.
    // 실제로 N=8 에서는 참승률 67% 짜리 대결이 38% 로 나오기도 했다.
    let seed = 20251219;
    Math.random = () => {
      seed |= 0; seed = (seed + 0x6D2B79F5) | 0;
      let x = Math.imul(seed ^ (seed >>> 15), 1 | seed);
      x = (x + Math.imul(x ^ (x >>> 7), 61 | x)) ^ x;
      return ((x ^ (x >>> 14)) >>> 0) / 4294967296;
    };

    const N = 30;
    for (const mine of STARTERS) {
      const theirs = RIVAL_PICK[mine];
      let win = 0;
      for (let i = 0; i < N; i++) {
        const r = await playOnce(mine, theirs);
        if (r === 'win') win++;
      }
      const pct = Math.round(win / N * 100);
      const myKo = DATA.species[String(mine)].ko;
      const foeKo = DATA.species[String(theirs)].ko;
      R.log.push(`${myKo} → ${foeKo} : 승률 ${pct}% (${win}/${N})`);
      // 첫 승부는 지면 진행이 막히므로 어느 스타터를 골라도 이길 만해야 한다
      ok(pct >= 45, `${myKo} 를 고르면 첫 승부가 불리하다 (승률 ${pct}%)`);
    }
  } catch (e) {
    R.err = (e && e.stack ? e.stack : String(e)).split('\n').slice(0, 4).join(' | ');
  }

  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
