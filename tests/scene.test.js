/* 연출 — 중요한 사건에서 멈추고, 사람이 걸어가고, 따라잡는가 */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (cond, label) => { if (cond) R.pass++; else R.fail.push(label); };

  try {
    for (let i = 0; i < 80 && !(window.DATA && DATA.species && document.body.dataset.screen); i++) {
      await new Promise(r => setTimeout(r, 50));
    }
    // 대사창은 키 입력을 기다린다. 검사에서는 바로 넘기고 줄 수만 센다.
    let lines = 0;
    window.say = () => { lines++; return Promise.resolve(); };
    window.sayAll = (a) => { lines += a.length; return Promise.resolve(); };

    G.playerName = '시험';
    G.party = [createMon(813, 12)];
    showScreen('world');
    startWorld();

    /* ── 1. 사건이 '띠' 라서 옆으로 비껴 갈 수 없는가 ── */
    // 선잠의 숲 울음소리는 y=20 을 가로지른다. 길(x22,23)에서 멀리 떨어진
    // x=8 로 건너도 떠야 한다.
    enterMap('weald', 8, 21, 'up');
    W.scene = false;
    G.y = 20;
    await onStepDone();
    ok(flag('wealdHowl'), '길에서 멀리 떨어진 칸으로 건넜더니 울음소리가 뜨지 않았다');
    ok(lines > 5, `울음소리 장면의 대사가 너무 적다: ${lines}줄`);
    R.log.push(`길 밖(x=8)으로 건너도 사건이 뜬다 · 대사 ${lines}줄`);

    /* ── 2. 사건이 터지면 그 자리에 서는가 ── */
    W.held = { up: true, right: true };
    W.order = ['up', 'right'];
    W.run = true;
    stopPlayer();
    ok(Object.keys(W.held).length === 0 && W.order.length === 0 && !W.run,
       `사건이 터졌는데 키가 눌린 채다: ${JSON.stringify(W.held)} run=${W.run}`);
    R.log.push('사건이 터지면 누르고 있던 키를 놓는다');

    /* ── 3. 이루가 실제로 걸어 올라갔는가 (울음소리 장면이 돌린다) ── */
    ok(flag('howlMoved'), '이루가 앞서 가지 않았다');
    const iru = (MAPS.weald.npcs || []).find(n => n.script === 'rival_howl' && n.when && n.when());
    ok(!!iru, '따라잡을 이루가 보이지 않는다');
    if (iru) {
      ok(iru.y < 19, `이루가 북쪽으로 가지 않았다 (y=${iru.y})`);
      R.log.push(`이루가 서 있는 곳 (${iru.x},${iru.y}) — 처음은 (22,19)`);
    }

    /* ── 4. 따라잡으면 다음 장면이 뜨는가 ── */
    ok(!flag('wealdHowl2'), '따라잡기도 전에 다음 장면이 떴다');
    G.x = 22; G.y = 14;
    await onStepDone();
    ok(flag('wealdHowl2'), '따라잡았는데 다음 장면이 뜨지 않았다');
    R.log.push('북쪽으로 따라가면 다음 장면이 뜬다');

    /* ── 5. 연출로 걷는 동안에는 야생이 튀어나오지 않는가 ── */
    const before = currentScreen();
    W.scene = true;
    G.x = 10; G.y = 10;                 // 수풀 한가운데
    for (let i = 0; i < 40; i++) await onStepDone();
    ok(currentScreen() === before, '연출 중에 야생 전투가 끼어들었다');
    W.scene = false;
    R.log.push('연출 중에는 조우가 멈춘다 (수풀에서 40걸음)');

    /* ── 6. 주인공을 대본대로 걷게 할 수 있는가 ── */
    enterMap('weald', 23, 30, 'up');
    const y0 = G.y;
    await playerWalk('up up up', { ms: 30 });
    ok(G.y === y0 - 3, `대본대로 세 칸 올라가지 않았다: ${y0} → ${G.y}`);
    R.log.push(`주인공 자동 보행 (23,${y0}) → (${G.x},${G.y})`);

    /* ── 7. 사람을 대본대로 걷게 할 수 있는가 ── */
    const n2 = { x: 20, y: 30, dir: 'down', char: 'rival', script: 'rival_howl' };
    await npcWalk(n2, 'up up', { ms: 30 });
    ok(n2.y === 28 && n2.ox === 0 && n2.oy === 0,
       `사람이 대본대로 걷지 않았다: (${n2.x},${n2.y}) 어긋남 ${n2.ox},${n2.oy}`);
    npcHome(n2);
    ok(n2.y === 30, `제자리로 돌아가지 않았다: y=${n2.y}`);
    R.log.push('사람 자동 보행 · 제자리 복귀');

  } catch (e) {
    R.err = (e && e.stack) || String(e);
  }
  window.__RES = R;
  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
