/* 기본 점검 — 데이터·개체 모델·맵이 제대로 올라오는지 */
(async () => {
  const R = { pass: 0, fail: [], err: null };
  const ok = (cond, label) => { if (cond) R.pass++; else R.fail.push(label); };
  const eq = (a, b, label) => ok(a === b, `${label}: ${JSON.stringify(a)} ≠ ${JSON.stringify(b)}`);

  try {
    /* ── 데이터 ── */
    // 종 수는 늘어날 수 있으므로 고정값 대신 '서로 맞는지'를 본다
    const nSp = Object.keys(DATA.species).length;
    const nMv = Object.keys(DATA.moves).length;
    ok(nSp >= 400, `종이 너무 적다: ${nSp}`);
    ok(Object.keys(DATA.mon).length === nSp, `species ${nSp} 와 mon ${Object.keys(DATA.mon).length} 가 다르다`);
    ok(nMv >= 500, `기술이 너무 적다: ${nMv}`);
    ok(!!DATA.moves['__struggle__'], '발버둥이 등록되지 않았다');

    // 스타터 3종이 데이터에 있고 진화까지 이어지는가
    for (const d of STARTERS) {
      ok(!!DATA.species[String(d)], `스타터 #${d} 가 데이터에 없다`);
      ok((DATA.mon[String(d)].evo || []).length > 0, `스타터 #${d} 의 진화 정보가 없다`);
      ok(DATA.mon[String(d)].learn.some(([lv]) => lv <= 5), `스타터 #${d} 가 Lv5 이하에 배우는 기술이 없다`);
    }
    ok(Object.keys(RIVAL_PICK).length === 3, '라이벌 선택표가 3개가 아니다');
    for (const [mine, theirs] of Object.entries(RIVAL_PICK)) {
      ok(STARTERS.includes(+mine) && STARTERS.includes(theirs), `라이벌 선택표가 스타터와 안 맞는다: ${mine}→${theirs}`);
    }

    // 모든 종이 습득표를 가지는가
    const noLearn = Object.keys(DATA.mon).filter(k => !DATA.mon[k].learn.length);
    ok(noLearn.length === 0, '습득표가 빈 종: ' + noLearn.join(','));

    // 습득표의 모든 기술 키가 실존하는가
    const badMove = [];
    for (const [dex, rec] of Object.entries(DATA.mon)) {
      for (const [, k] of rec.learn) if (!DATA.moves[k]) badMove.push(dex + ':' + k);
    }
    ok(badMove.length === 0, '습득표에 없는 기술 키: ' + badMove.slice(0, 5).join(','));

    /* ── 맵 ── */
    const mapErrs = validateMaps();
    ok(mapErrs.length === 0, '맵 검사 실패:\n   ' + mapErrs.join('\n   '));

    /* ── 경험치 곡선 ── */
    // 이상해씨는 medium-slow 곡선이라 레벨 1 누적 경험치가 0 이다 (원작과 동일)
    ok(expAt('1', 1) >= 0, '레벨1 누적 경험치가 음수');
    for (const L of [1, 5, 17, 36, 50, 99, 100]) {
      eq(levelFromExp('1', expAt('1', L)), L, `경험치↔레벨 왕복 Lv.${L}`);
    }
    ok(expAt('1', 100) > expAt('1', 99), '경험치 곡선이 단조 증가하지 않는다');
    for (const g of ['fast', 'medium', 'medium-slow', 'slow', 'slow-then-very-fast', 'fast-then-very-slow']) {
      const f = EXP_CURVE[g];
      let mono = true;
      for (let l = 2; l <= 100; l++) if (f(l) < f(l - 1)) mono = false;
      ok(mono, `${g} 곡선이 단조 증가하지 않는다`);
    }

    /* ── 개체 생성 ── */
    const a = createMon(390, 5);                 // 불꽃숭이
    eq(a.lv, 5, '레벨');
    ok(a.moves.length >= 1 && a.moves.length <= 4, '기술 수: ' + a.moves.length);
    ok(a.moves.every(k => !!DATA.moves[k]), '없는 기술이 들어갔다');
    ok(a.hp === a.maxHp && a.maxHp > 0, '최대 HP 이상: ' + a.maxHp);
    eq(levelFromExp(a.dex, a.exp), 5, '경험치→레벨 역산');

    // 레벨 50 개체는 레벨 5 개체보다 강해야 한다
    const b = createMon(390, 50);
    ok(b.maxHp > a.maxHp, '레벨이 높은데 HP가 더 낮다');

    /* ── 배틀 개체 변환 ── */
    const bm = toBattleMon(a);
    eq(bm.lv, 5, '배틀 개체 레벨');
    eq(bm.maxHp, a.maxHp, '배틀 개체 최대 HP');
    ok(bm.stats.atk > 0 && bm.stats.spe > 0, '능력치가 0이다');
    ok(bm.inst === a, '소지 개체 역참조가 끊겼다');

    // 개체값이 능력치에 반영되는가 (0 vs 31)
    const lowIv = toBattleMon(createMon(390, 50, { iv: [0, 0, 0, 0, 0, 0], nature: 'Hardy' }));
    const hiIv = toBattleMon(createMon(390, 50, { iv: [31, 31, 31, 31, 31, 31], nature: 'Hardy' }));
    ok(hiIv.stats.atk > lowIv.stats.atk, '개체값이 공격에 반영되지 않는다');
    ok(hiIv.maxHp > lowIv.maxHp, '개체값이 HP에 반영되지 않는다');

    /* ── 레벨별 데미지 (전역 LEVEL 제거 검증) ── */
    // 같은 기술·같은 상대라도 공격측 레벨이 높으면 데미지가 커야 한다
    const foe = toBattleMon(createMon(74, 50, { iv: [15, 15, 15, 15, 15, 15], nature: 'Hardy' }));
    const atkLo = toBattleMon(createMon(390, 10, { iv: [15, 15, 15, 15, 15, 15], nature: 'Hardy', moves: ['Tackle'] }));
    const atkHi = toBattleMon(createMon(390, 80, { iv: [15, 15, 15, 15, 15, 15], nature: 'Hardy', moves: ['Tackle'] }));
    const mo = DATA.moves['Tackle'];
    let dLo = 0, dHi = 0;
    for (let i = 0; i < 40; i++) {
      dLo += estimateDamage(atkLo, foe, mo);
      dHi += estimateDamage(atkHi, foe, mo);
    }
    ok(dHi > dLo * 2, `레벨이 데미지에 반영되지 않는다 (Lv10 ${dLo} vs Lv80 ${dHi})`);

    /* ── 타입 상성 ── */
    eq(typeMult('water', ['rock', 'ground']), 4, '물 → 바위/땅');
    eq(typeMult('electric', ['ground']), 0, '전기 → 땅');
    eq(typeMult('normal', ['ghost']), 0, '노말 → 고스트');

    /* ── 진화 ── */
    const chim = createMon(390, 13);             // 불꽃숭이 Lv14 진화
    ok(!checkEvolution(chim), '레벨 13에 이미 진화 조건을 만족한다');
    chim.lv = 14;
    const evo = checkEvolution(chim);
    ok(evo && evo.to === '391', '불꽃숭이가 Lv14에 진화하지 않는다: ' + JSON.stringify(evo));
    evolveTo(chim, evo.to);
    eq(chim.dex, '391', '진화 후 도감 번호');
    ok(chim.hp > 0, '진화 후 HP가 0');

    /* ── 포획 ── */
    // 체력이 가득한 쪽이 더 안 잡혀야 한다
    const full = toBattleMon(createMon(396, 5));
    const hurt = toBattleMon(createMon(396, 5));
    hurt.hp = 1;
    let cFull = 0, cHurt = 0;
    for (let i = 0; i < 400; i++) {
      if (tryCatch(full, 'poke').caught) cFull++;
      if (tryCatch(hurt, 'poke').caught) cHurt++;
    }
    ok(cHurt > cFull, `체력이 낮은데 더 안 잡힌다 (만전 ${cFull} vs 빈사 ${cHurt})`);
    ok(tryCatch(full, 'master').caught, '마스터볼이 실패했다');

    /* ── 경험치 지급 ── */
    const grow = createMon(396, 5);
    const before = grow.lv;
    const res = giveExp(grow, 100000);
    ok(grow.lv > before, '경험치를 줬는데 레벨이 안 올랐다');
    ok(res.levels.length > 0, '레벨업 기록이 비었다');
    ok(grow.lv <= 100, '레벨이 100을 넘었다: ' + grow.lv);

    /* ── 저장/불러오기 ── */
    G = newGameState();
    G.playerName = '테스트';
    G.money = 1234;
    addMon(createMon(393, 7, { nickname: '팽이' }));
    G.badges.push('rock');
    setFlag('gotStarter', '393');
    ok(saveGame(), '저장 실패');

    const snapshot = { name: G.playerName, money: G.money, hp: G.party[0].hp, dex: G.party[0].dex };
    G = newGameState();                            // 날려버리고
    ok(loadGame(), '불러오기 실패');
    eq(G.playerName, snapshot.name, '이름 복원');
    eq(G.money, snapshot.money, '소지금 복원');
    eq(G.party.length, 1, '파티 수 복원');
    eq(G.party[0].dex, snapshot.dex, '포켓몬 복원');
    eq(G.party[0].nickname, '팽이', '별명 복원');
    eq(G.party[0].hp, snapshot.hp, 'HP 복원');
    ok(hasBadge('rock'), '배지 복원');
    ok(flagVal('gotStarter') === '393', '플래그 복원');
    deleteSave();

    /* ── 스토리 스크립트 ── */
    const missing = [];
    for (const m of Object.values(MAPS)) {
      for (const n of (m.npcs || [])) if (!SCRIPTS[n.script]) missing.push(n.script);
      for (const e of (m.events || [])) if (!SCRIPTS[e.script]) missing.push(e.script);
    }
    ok(missing.length === 0, '없는 스크립트: ' + missing.join(','));

    // 스토리에 등장하는 모든 트레이너 포켓몬이 실존하는가
    const storySrc = Object.values(SCRIPTS).map(f => f.toString()).join(' ');
    const dexRefs = [...storySrc.matchAll(/dex:\s*(\d+)/g)].map(m => m[1]);
    const badDex = [...new Set(dexRefs.filter(d => !DATA.species[d]))];
    ok(dexRefs.length > 0, '트레이너 포켓몬을 찾지 못했다');
    ok(badDex.length === 0, '없는 포켓몬을 쓰는 트레이너: ' + badDex.join(','));

    /* ── 가라르 지방 ── */
    // 체육관 8곳이 모두 있고, 팀의 포켓몬이 전부 실존하는가
    eq(GYMS.length, 8, '체육관 수');
    for (const g of GYMS) {
      ok(!!PLACES[g.place], `체육관 ${g.id} 의 지명 '${g.place}' 가 PLACES 에 없다`);
      ok(!!MAPS[g.place], `체육관 ${g.id} 의 맵 '${g.place}' 가 없다`);
      ok(g.team.length > 0, `체육관 ${g.id} 의 팀이 비었다`);
      for (const t of g.team) {
        ok(!!DATA.species[String(t.dex)], `체육관 ${g.id} 에 없는 포켓몬 #${t.dex}`);
      }
      if (g.alt) for (const t of g.alt.team) {
        ok(!!DATA.species[String(t.dex)], `체육관 ${g.id}(반대 버전) 에 없는 포켓몬 #${t.dex}`);
      }
    }
    for (const t of LORD_BATTLE.team) {
      ok(!!DATA.species[String(t.dex)], `왕도의 공 팀에 없는 포켓몬 #${t.dex}`);
    }
    // 인물 생김새가 모두 정의돼 있는가
    for (const g of GYMS) ok(!!CHARS[g.char], `수호자 ${g.id} 의 생김새 '${g.char}' 가 없다`);
    for (const [k, c] of Object.entries(CAST)) ok(!!CHARS[c.char], `${k} 의 생김새 '${c.char}' 가 없다`);
    for (const m of Object.values(MAPS)) {
      for (const n of (m.npcs || [])) {
        ok(!n.char || !!CHARS[n.char], `NPC 생김새 '${n.char}' 가 없다`);
      }
    }
    // 조우표의 모든 종이 실존하는가
    for (const [place, list] of Object.entries(ENCOUNTERS)) {
      ok(!!PLACES[place], `조우표의 지명 '${place}' 가 PLACES 에 없다`);
      for (const e of list) {
        ok(!!DATA.species[String(e.dex)], `${place} 조우표에 없는 포켓몬 #${e.dex}`);
      }
    }
    // 라이벌 팀이 모든 단계에서 유효한가
    for (const starter of STARTERS) {
      setFlag('gotStarter', String(starter));
      for (let st = 0; st <= 4; st++) {
        for (const t of rivalTeam(st)) {
          ok(!!DATA.species[String(t.dex)], `라이벌 ${st}단계에 없는 포켓몬 #${t.dex}`);
        }
      }
    }
    // 할론마을에서 슛시티까지 워프로 이어지는가
    const seen = new Set(['home_room']);
    const stack = ['home_room'];
    while (stack.length) {
      const cur = stack.pop();
      for (const w of (MAPS[cur].warps || [])) {
        if (!seen.has(w.to)) { seen.add(w.to); stack.push(w.to); }
      }
    }
    for (const need of ['halon', 'brush', 'weald', 'wilds', 'forge', 'earhill', 'bend',
                        'cliff', 'lamptown', 'snowtown', 'shade', 'dragonkeep',
                        'capital', 'throne', 'abyss']) {
      ok(seen.has(need), `집에서 '${need}' 까지 길이 이어지지 않는다`);
    }

  } catch (e) {
    R.err = (e && e.stack ? e.stack : String(e)).split('\n').slice(0, 4).join(' | ');
  }

  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
