/* ─────────────────────────────────────────────────────────────────────
   스토리 — 검은 밤의 시대

   무대는 '검은 밤'이 실제로 일어난 시대다. 전승을 듣는 쪽이 아니라
   전승이 되는 쪽이다.

   ■ 떡밥과 회수
   초반에 흘려 둔 조각들이 증표를 모을수록 하나씩 맞춰진다.

     아버지가 남긴 바랜 지도   → 증표 4 · 아버지는 봉인을 지키던 사람이었다
     "요즘 밤이 길어졌어"      → 봉인은 이미 새고 있었다
     오르베가 말을 흐린다      → 증표 8 · 그의 스승이 봉인을 만들었다
     광산에서 캐가는 무언가    → 증표 7 · 봉인을 여는 열쇠였다
     레골드의 "천 년 뒤"       → 최종장 · 본 것이 아니라 봉인이 보여준 환영이었다
     지상화·벽화의 빈자리      → 에필로그

   ■ 최종장은 3단이다
     1) 왕도에서 레골드와 겨룬다 (아직 무한다이노는 꺼내지 않는다)
     2) 심연의 제단에서 그가 무한다이노를 부린다
     3) 무한다이노가 그의 손을 벗어나 무한다이맥스로 변한다
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/* ===== 공용 ===== */

async function runNpc(npc) {
  const fn = SCRIPTS[npc.script];
  if (!fn) { await say('...'); return; }
  await fn(npc);
}

async function runEvent(ev) {
  if (ev.flag && flag(ev.flag)) return;
  const fn = SCRIPTS[ev.script];
  if (!fn) return;
  if (ev.flag) setFlag(ev.flag);
  await fn(ev);
}

async function npcBattle(def, onWin) {
  const r = await startTrainerBattle(def);
  await afterBattle(r);
  if (r === 'win') {
    saveGame();
    if (onWin) await onWin();
  }
  return r;
}

/** 무한다이맥스 — 데이터에 특수 폼이 있으면 그것을, 없으면 본체를 쓴다 */
const ETERNATUS = 890;
const ETERNAMAX = DATA.species['10190'] ? 10190 : 890;

/** 첫 동료 — 세대를 섞은 3종 */
const STARTERS = [906, 813, 656];
const RIVAL_PICK = { 906: 813, 813: 656, 656: 906 };

/**
 * 첫 승부에서 상대가 쓰는 기술.
 *
 * Lv5 습득표가 종마다 다르다. 개구마르는 Lv5에 거품(물)을, 나오하는 Lv1에
 * 나뭇잎(풀)을 배우는데 염버니는 Lv5까지 불꽃 기술이 없다. 라이벌은 내 타입에
 * 강한 쪽을 가져가므로, 그대로 두면 상대만 자속 효과굉장 기술을 들고 시작한다.
 * (측정해 보니 염버니를 고르면 승률 13%, 개구마르는 25%였다.)
 *
 * 원작도 첫 라이벌전은 양쪽 다 타입 기술을 배우기 전에 붙는다. 같은 방식으로
 * 첫 판만 노말 기술 하나 + 변화 기술 하나로 고정한다. 두 번째 승부부터는
 * 습득표 그대로 쓴다.
 */
const FIRST_MOVES = {
  906: ['Scratch', 'Tail Whip'],   // 나오하
  813: ['Tackle', 'Growl'],        // 염버니
  656: ['Pound', 'Growl'],         // 개구마르
};

/** 이루의 팀 — 증표 수에 따라 자란다 */
function rivalTeam(stage) {
  const mine = +flagVal('gotStarter') || 813;
  const starter = RIVAL_PICK[mine] || 813;
  const line = { 906: [906, 907, 908], 813: [813, 814, 815], 656: [656, 657, 658] }[starter];
  const T = [
    { lv: 5, mon: 0, extra: [] },
    { lv: 18, mon: 1, extra: [[831, 17]] },
    { lv: 30, mon: 1, extra: [[832, 29], [827, 29]] },
    { lv: 42, mon: 2, extra: [[832, 41], [828, 41], [870, 41]] },
    { lv: 56, mon: 2, extra: [[832, 54], [828, 54], [870, 54], [823, 55]] },
  ][Math.min(4, stage)];
  const ace = { dex: line[T.mon], lv: T.lv, ace: true };
  if (stage === 0 && FIRST_MOVES[ace.dex]) ace.moves = FIRST_MOVES[ace.dex];
  return [
    ...T.extra.map(([dex, lv]) => ({ dex, lv })),
    ace,
  ];
}

/* ===== 첫 동료 고르기 ===== */

function chooseStarter() {
  return new Promise((resolve) => {
    openPanel('첫 동료를 고르자', (body) => {
      const info = document.createElement('p');
      info.innerHTML = `${CAST.sage.ko}이(가) 바구니 셋을 내려놓았다. 어느 쪽에 손을 뻗을까?`;
      body.appendChild(info);

      const row = document.createElement('div');
      row.className = 'starter-row';
      const blurb = document.createElement('p');
      blurb.className = 'flavor';
      blurb.textContent = '카드를 가리키면 설명이 나온다.';

      STARTERS.forEach((dex) => {
        const sp = DATA.species[String(dex)];
        const rec = DATA.mon[String(dex)] || {};
        const card = document.createElement('button');
        card.className = 'starter-card';
        card.innerHTML = `
          <img class="sprite" src="${spriteURL(dex)}" width="110" height="110" alt=""
               onerror="this.style.opacity=.25">
          <div class="pc-name">${sp.ko}</div>
          <div class="pc-types">${typeChips(sp.types)}</div>
          <div class="dim">${rec.genus || ''}</div>`;
        const show = () => { blurb.textContent = rec.dex || sp.ko; };
        card.onmouseenter = show;
        card.onfocus = show;
        card.onclick = () => { closePanel(); resolve(dex); };
        row.appendChild(card);
      });

      body.appendChild(row);
      body.appendChild(blurb);
    }, { onClose: () => {} });
  });
}

/* ═══════════════════════════════════════════════════════════════════
   스크립트
   ═══════════════════════════════════════════════════════════════════ */

const SCRIPTS = {

  /* ───────── 길 트레이너 (맵에 데이터만 넣으면 된다) ───────── */

  /**
   * 맵의 NPC 가 trainer 를 들고 있으면 이 하나로 처리한다.
   *   { script:'road_trainer', flag:'xx_done',
   *     hello:'…', trainer:{ cls,name,icon,quote,loseQuote,prize,team } }
   */
  async road_trainer(npc) {
    const t = npc.trainer;
    if (npc.hello) await say(npc.hello);
    await npcBattle(t, async () => {
      if (npc.flag) setFlag(npc.flag);
      if (npc.bye) await say(npc.bye);
    });
  },

  /* ───────── 할론 들녘 ───────── */

  async mother() {
    if (!flag('gotStarter')) {
      await sayAll([
        `${CAST.mother.ko}: 「일어났구나. 밖에 ${CAST.sage.ko} 어른이 와 계셔.」`,
        `${CAST.mother.ko}: 「선잠의 숲에서 내려오신 건 몇 해 만인지…」`,
        `${CAST.mother.ko}: 「…요즘 밤이 길어졌어. 느끼지 못했니?<br>해가 지는 게 조금씩 빨라지고 있어.」`,
      ]);
      return;
    }
    if (G.party.length && partyAlive().length < G.party.length) {
      await say(`${CAST.mother.ko}: 「지쳐 보이는구나. 잠깐 쉬려무나.」`);
      healParty();
      sfx('heal');
      await say('포켓몬들의 기운이 되돌아왔다!');
      G.respawn = { map: 'home_1f', x: 7, y: 9 };
      saveGame();
      return;
    }
    if (flag('loreFather')) {
      await sayAll([
        `${CAST.mother.ko}: 「…네 아버지 이야기를 들었구나.」`,
        `${CAST.mother.ko}: 「그 사람은 북쪽으로 갈 때마다 꼭 같은 말을 했어.<br>'문단속 잘하고 있으마' 하고.」`,
        `${CAST.mother.ko}: 「무슨 문인지는 끝내 말해 주지 않았지만.」`,
      ]);
      G.respawn = { map: 'home_1f', x: 7, y: 9 };
      return;
    }
    await say(`${CAST.mother.ko}: 「몸조심하렴. 밤이 점점 길어지고 있어.」`);
    G.respawn = { map: 'home_1f', x: 7, y: 9 };
  },

  async rival_mom() {
    await sayAll([
      `이웃: 「${CAST.rival.ko} 말이냐? 아침부터 들판으로 뛰어나갔지.」`,
      '이웃: 「그 아이는 늘 한 발 앞서 가려고 해.<br>지는 걸 못 견뎌서 그래.」',
    ]);
  },

  async shepherd() {
    if (G.badges.length >= 4) {
      await sayAll([
        '목동: 「양들이 이제 울지도 않아. 그냥 북쪽만 봐.」',
        '목동: 「짐승이 체념하면 사람도 곧 알게 되는 법이지.」',
      ]);
      return;
    }
    await sayAll([
      '목동: 「요즘 양들이 자꾸 북쪽을 보고 울어.」',
      '목동: 「짐승은 사람보다 먼저 안다고들 하지.<br>뭘 아는 건지는 모르겠지만.」',
    ]);
  },

  async town_kid() {
    if (!flag('gotStarter')) {
      await say('꼬마: 「풀숲엔 들어가면 안 돼! 포켓몬이 있어야 한댔어.」');
      return;
    }
    await say('꼬마: 「형(누나)은 이제 길을 떠나는구나. 멋지다!」');
  },

  /** 마을 어귀의 현자 — 첫 동료를 준다 */
  async halon_guard() {
    await sayAll([
      `${CAST.sage.ko}: 「…자네가 그 아이로군.」`,
      `${CAST.sage.ko}: 「나는 ${CAST.sage.ko}. 선잠의 숲을 지켜 온 사람이다.」`,
      `${CAST.sage.ko}: 「숲이 울고 있다. 오래 잠들어 있던 둘이 뒤척이는 소리야.」`,
      `${CAST.sage.ko}: 「그 말은 곧 — <b>검은 밤</b>이 다시 온다는 뜻이다.」`,
      `${CAST.rival.ko}: 「어른! 저도 갈래요. 저도 한 마리 주세요!」`,
      `${CAST.sage.ko}: 「허허. 그래, 둘 다 골라라.」`,
    ]);

    const dex = await chooseStarter();
    const sp = DATA.species[String(dex)];
    await say(`${CAST.sage.ko}: 「${sp.ko}(이)구나. 서로 잘 맞겠어.」`);

    const inst = createMon(dex, 5, { met: PLACES.halon.ko });
    if (await askYesNo(`${sp.ko}에게 이름을 붙여 줄까?`)) {
      const name = prompt(`${sp.ko}의 이름을 입력하세요 (6자 이내)`, sp.ko);
      if (name && name.trim()) inst.nickname = name.trim().slice(0, 6);
    }
    addMon(inst);
    setFlag('gotStarter', String(dex));
    sfx('win');
    await say(`${monName(inst)}을(를) 손에 넣었다!`);

    bagAdd('poke', 10);
    bagAdd('expshare', 1);
    await sayAll([
      `${CAST.sage.ko}: 「볼도 가져가라. 길에서 만난 것들과 함께 가야 할 테니.」`,
      `${CAST.sage.ko}: 「그리고 이것 — <b>학습장치</b>다.」`,
      `${CAST.sage.ko}: 「지니고만 있으면, 싸우지 않은 아이들도<br>곁에서 보고 배운다.」`,
      `${CAST.sage.ko}: 「혼자만 강해지면 혼자 쓰러진다.<br>…그것도 자네 아버지가 하던 말이야.」`,
      `${CAST.sage.ko}: 「…그러고 보니 자네 아버지도 꼭 그렇게 떠났지.」`,
      `${CAST.rival.ko}: 「좋아! 그럼 바로 겨뤄 보자!」`,
    ]);

    await npcBattle({
      cls: '소꿉동무', name: CAST.rival.ko, icon: '⚔️',
      quote: '먼저 가는 건 나야!',
      loseQuote: '…졌네. 다음엔 안 져.',
      prize: 300,
      team: rivalTeam(0),
    }, async () => {
      await sayAll([
        `${CAST.rival.ko}: 「…좋아, 인정. 하지만 다음은 몰라.」`,
        `${CAST.sage.ko}: 「둘 다 북쪽으로 오너라. 브러시 나루에 내 집이 있다.」`,
        `${CAST.sage.ko}: 「거기서 제대로 이야기해 주마.」`,
      ]);
      setFlag('rival1');
      G.respawn = { map: 'home_1f', x: 7, y: 9 };
      saveGame();
    });
  },

  /* ───────── 브러시 나루 ───────── */

  async brush_guide() {
    await sayAll([
      `주민: 「${PLACES.brush.ko}에 온 걸 환영하네.<br>치유의 집과 장터는 길 양끝에 있어.」`,
      '주민: 「노름막도 있지. …적당히만 하게.」',
    ]);
  },

  async brush_elder() {
    const n = G.badges.length;
    if (n >= 6) {
      await sayAll([
        '노인: 「내 할아비의 할아비가 그랬지.<br>검은 밤은 하늘에서 온 게 아니라고.」',
        '노인: 「땅 밑에서 올라온 거라고 했어.」',
      ]);
      return;
    }
    await sayAll([
      '노인: 「검은 밤이라… 내 할아비의 할아비가 말하던 얘기지.」',
      '노인: 「하늘이 낮게 내려앉고, 낮이 오지 않았다더군.」',
      '노인: 「사흘이었나, 사흘 밤이었나. 그것도 기억이 어긋나.」',
    ]);
  },

  async sage_intro() {
    await say(`${CAST.sage.ko}: 「왔구나. 앉거라.」`);
  },

  async sage() {
    if (!flag('questStart')) {
      await sayAll([
        `${CAST.sage.ko}: 「봉인은 용의 성채 아래에 있다.」`,
        `${CAST.sage.ko}: 「그 안에 무엇이 잠들어 있는지는…」`,
        `${CAST.sage.ko}: 「…나도 모른다.」`,
        '(잠깐 말을 고른 것처럼 보였다.)',
        `${CAST.sage.ko}: 「다만 그것이 깨면 하늘이 검어진다는 것만 안다.」`,
        `${CAST.sage.ko}: 「봉인으로 내려가려면 <b>여덟 증표</b>가 필요해.」`,
        `${CAST.sage.ko}: 「여덟 땅에는 저마다 수호자가 있고,<br>그들이 증표를 하나씩 지니고 있다.」`,
        `${CAST.sage.ko}: 「쉽게 내주지는 않을 게다. 그들도 지킬 것이 있으니.」`,
      ]);
      setFlag('questStart');
      bagAdd('potion', 5);
      sfx('win');
      await sayAll([
        '상처약 5개를 받았다!',
        `${CAST.sage.ko}: 「거친 들을 지나면 쇠부리 성채다.<br>먼저 그쪽으로 가 보거라.」`,
        `${CAST.sage.ko}: 「…그리고 하나 더. 왕도의 ${CAST.lord.ko} 공이<br>요즘 봉인에 대해 캐묻고 다닌다더군. 조심해라.」`,
      ]);
      saveGame();
      return;
    }
    const n = G.badges.length;
    const lines = [
      [`${CAST.sage.ko}: 「증표를 모으고 있느냐. 서둘러라.」`],
      [`${CAST.sage.ko}: 「숲의 울음이 점점 잦아진다.」`,
       `${CAST.sage.ko}: 「그 둘은 봉인을 지키려고 남은 것이야.<br>저들이 깨어났다는 건, 지킬 일이 생겼다는 뜻이지.」`],
      [`${CAST.sage.ko}: 「${CAST.lord.ko} 공이 광산에서 뭔가를 캐내고 있다더구나.」`,
       `${CAST.sage.ko}: 「돌이라고들 하는데… 글쎄.」`],
      [`${CAST.sage.ko}: 「자네 아버지 이야기를 들었다지.」`,
       `${CAST.sage.ko}: 「그 사람은 좋은 문지기였다. 끝까지.」`],
      [`${CAST.sage.ko}: 「여덟이 다 모이면 용의 성채로 가라.<br>수호자 ${gymById('dragon').leader}이(가) 길을 열어 줄 게다.」`],
    ];
    await sayAll(lines[Math.min(lines.length - 1, Math.floor(n / 2))]);
  },

  /* ───────── 선잠의 숲 ───────── */

  async weald_howl() {
    await sayAll([
      '안개가 무릎까지 차오른다.',
      '…',
      '울음소리. 길고 낮은, 아주 오래된 소리가 둘.',
      '안개 너머로 커다란 그림자가 스쳐 지나갔다.<br>하나는 무언가를 물고 있었고, 하나는 무언가를 들고 있었다.',
      `${CAST.rival.ko}: 「지, 지금 봤지? 봤지?!」`,
      `${CAST.rival.ko}: 「…우리를 쫓아낸 게 아니었어.<br>뭔가 보여주려던 것 같았는데.」`,
    ]);
    sfx('select');
    setFlag('heardHowl');

    // 이루가 그림자가 간 쪽으로 앞서 달려간다. 화면은 주인공을 따라가므로
    // 플레이어가 직접 북쪽으로 걸어 따라잡아야 한다.
    const iru = npcByScript('rival_howl');
    if (iru) {
      await sayAll([
        `${CAST.rival.ko}: 「저쪽이야. 안개 걷히는 쪽!」`,
        `${CAST.rival.ko}: 「놓치면 다시는 못 봐. 따라와!」`,
      ]);
      await npcWalk(iru, 'up up up up up up', { ms: 110 });
      npcHome(iru);
      setFlag('howlMoved');
      await say('…이루가 안개 속으로 앞서 갔다. 북쪽이다.');
    }
    saveGame();
  },

  /* 앞서 간 이루를 따라잡았을 때 */
  async weald_howl2() {
    await sayAll([
      '안개가 조금 엷어진 자리에 이루가 쪼그려 앉아 있다.',
      `${CAST.rival.ko}: 「늦었잖아. …이거 봐.」`,
      '땅이 눌린 자국이 둘. 하나는 깊고 하나는 얕다.',
      `${CAST.rival.ko}: 「무거운 쪽이 뭘 지고 있었던 거야. 아까 그 등에 진 거.」`,
      `${CAST.rival.ko}: 「발자국이 북쪽으로만 나 있어. 들어온 자국이 없다고.」`,
      '(…들어온 자국이 없다. 그럼 저것들은 줄곧 이 안에 있었다는 말이 된다.)',
      `${CAST.rival.ko}: 「나 먼저 나가서 어른들한테 말할게. 너는 네 갈 길 가.」`,
      `${CAST.rival.ko}: 「…조심해. 진짜로.」`,
    ]);
    sfx('select');
    saveGame();
  },

  /* 말을 걸었을 때 (따라잡기 전·후) */
  async rival_howl() {
    if (!flag('howlMoved')) {
      await say(`${CAST.rival.ko}: 「뭐 해! 저쪽이라니까!」`);
      return;
    }
    await say(`${CAST.rival.ko}: 「발자국. 북쪽으로만 나 있어. 이상하지?」`);
  },

  /* ───────── 마을 안내 ───────── */

  async wi_camper() {
    await sayAll([
      '들사람: 「여긴 규칙이 없어. 그래서 좋지.」',
      '들사람: 「가끔 터무니없이 큰 녀석이 나오니 조심해.」',
    ]);
  },
  async forge_guide() {
    if (G.badges.length >= 7) {
      await say('대장장이: 「왕도에서 주문이 끊겼어.<br>…뭔가 큰 걸 준비하는 모양이야.」');
      return;
    }
    await say('대장장이: 「우리 마을 불은 백 년째 꺼진 적이 없다네.」');
  },
  async forge_arrive() {
    await sayAll([
      '성문을 넘자 뜨거운 바람이 얼굴을 때린다.',
      '망치 소리가 끊이지 않는다. 이곳이 쇠부리 성채다.',
    ]);
  },
  async eh_guide() {
    await say('주민: 「언덕 위 그림 봤어? 조상들이 새긴 거래.<br>근데 가운데가 비어 있어서 다들 궁금해하지.」');
  },
  async bend_guide() {
    await say('장사꾼: 「등대 불빛을 따라가면 장터가 나와요.<br>요즘 왕도 배가 자주 들어옵니다.」');
  },
  async cliff_guide() {
    await say('주민: 「저 벽화 말이야… 아직 다 그리지 않았대.」');
  },
  async lamp_guide() {
    await say('무녀: 「이 숲의 버섯은 밤에 더 밝게 빛나요.<br>…요즘은 낮에도 빛나지만요.」');
  },
  async snow_guide() {
    await say('노인: 「온천에 몸 좀 담그고 가게.<br>눈이 예년보다 빨리 왔어. 한 달은 빨라.」');
  },
  async shade_guide() {
    await say('주민: 「여긴 왕도의 빛이 안 닿아. 그래서 우리끼리 지키지.」');
  },
  async keep_guide() {
    await say('성채 병사: 「성벽 아래로 내려가는 계단이 있지만,<br>수호자께서 막고 계시네.」');
  },
  async cap_guide() {
    if (G.badges.length >= 8) {
      await say(`주민: 「${CAST.lord.ko} 공께서 아무도 들이지 말라 하셨는데…<br>당신은 들여보내라고 하시더군요.」`);
      return;
    }
    await say(`주민: 「${CAST.lord.ko} 공께서 요즘 통 모습을 안 보이셔.」`);
  },

  /* ───────── 전승: 지상화 · 벽화 ───────── */

  async geoglyph() {
    await sayAll([
      '언덕을 따라 거대한 그림이 새겨져 있다.',
      '커다란 짐승 둘과, 그 앞의 — 빈자리.',
      '사람 하나가 들어갈 만한 자리만 매끄럽게 비어 있다.',
      '주민: 「조상들이 일부러 비워 둔 거래요.」',
      '주민: 「언젠가 그 자리에 설 사람이 올 거라고.」',
      '(…누가 올지 알고 비워 둔 걸까. 아니면 몰라서 비워 둔 걸까.)',
    ]);
    setFlag('loreGeoglyph');
    saveGame();
  },

  async mural() {
    await sayAll([
      '절벽을 통째로 쓴 벽화다.',
      '검을 문 짐승과 방패를 든 짐승이 마주 보고 있다.',
      '그 사이에도 역시 — 사람 하나 자리가 비어 있다.',
      '주민: 「이쪽도 아직 안 그렸죠. 누구를 그려야 할지 모르니까요.」',
      '(짐승 둘의 발밑에, 검은 것이 땅에서 올라오는 모양이 희미하게 남아 있다.)',
    ]);
    setFlag('loreMural');
    saveGame();
  },

  /* ───────── 수호자의 뜰 ───────── */

  async guard_trainer_a() {
    const gym = gymById(W.map.gym);
    if (G.badges.length < gym.order - 1) {
      await say('수호자의 제자: 「아직 차례가 아니야. 순서를 밟고 와.」');
      return;
    }
    const lv = 14 + gym.order * 4;
    await say('수호자의 제자: 「어른께 가려면 날 먼저 넘어라!」');
    await npcBattle({
      cls: '수호자의 제자', name: '선우', icon: '🌿',
      quote: `${TYPE_KR[gym.type]}의 무서움을 알려주지!`,
      loseQuote: '…어른께 가라.',
      prize: 400 * gym.order,
      team: [{ dex: gym.team[0].dex, lv }],
    }, async () => { setFlag('gymA_' + gym.id); });
  },

  async guard_trainer_b() {
    const gym = gymById(W.map.gym);
    if (G.badges.length < gym.order - 1) {
      await say('수호자의 제자: 「아직 차례가 아니야. 순서를 밟고 와.」');
      return;
    }
    const lv = 15 + gym.order * 4;
    await say('수호자의 제자: 「여기서부터는 쉽지 않을걸!」');
    await npcBattle({
      cls: '수호자의 제자', name: '지후', icon: '🌿',
      quote: '어른께 배운 건 폼이 아니야!',
      loseQuote: '…좋아. 통과다.',
      prize: 440 * gym.order,
      team: [
        { dex: gym.team[0].dex, lv: lv - 1 },
        { dex: gym.team[Math.min(1, gym.team.length - 1)].dex, lv },
      ],
    }, async () => { setFlag('gymB_' + gym.id); });
  },

  async guardian() {
    const gym = gymById(W.map.gym);

    // 이미 증표를 받았다면 재대결. 증표는 다시 주지 않고, 회차마다 상대가 자란다.
    // 후반에 레벨 올릴 곳이 풀숲밖에 없는 문제를 메운다.
    if (hasBadge(gym.id)) {
      const r = G.flags['rematch_' + gym.id] || 0;
      const bump = 14 + r * 6;
      await sayAll([
        `${gym.leader}: 「또 왔구나. 그새 자랐나?」`,
        `${gym.leader}: 「이번엔 봐주지 않는다.」`,
      ]);
      if (!(await askYesNo(`${gym.leader}와(과) 다시 겨룬다 (${r + 1}회차 · +${bump}레벨)`))) {
        await say(`${gym.leader}: 「마음이 서면 오너라.」`);
        return;
      }
      await npcBattle({
        cls: '수호자', name: gym.leader, icon: '🏅', boss: true,
        quote: gym.quote, loseQuote: '…또 졌군. 재미있는 아이야.',
        prize: Math.round(gym.prize * (1.5 + r * 0.5)),
        team: gym.team.map(t => ({ ...t, lv: Math.min(95, t.lv + bump) })),
      }, async () => {
        setFlag('rematch_' + gym.id, r + 1);
        healParty();
        sfx('heal');
        await say('수호자가 포켓몬들을 쉬게 해 주었다. 모두 회복되었다!');
      });
      return;
    }

    // 차례가 아니면 돌려보낸다.
    // 지리적으로는 3번 수호자를 1번보다 먼저 지나치기 때문에 필요하다.
    if (G.badges.length < gym.order - 1) {
      const next = nextGym();
      await say(`${gym.leader}: 「${PLACES[gym.place].ko}의 수호자, ${gym.leader}다.」`);
      if (gym.early) await sayAll(gym.early.map(l => `${gym.leader}: ${l}`));
      if (next && next.id !== gym.id) {
        await say(`${gym.leader}: 「${PLACES[next.place].ko}의 ${next.leader}에게 가라.<br>`
          + `증표 ${gym.order - 1}개를 모아 오면 그때 상대해 주마.」`);
      }
      return;
    }

    await say(`${gym.leader}: 「${PLACES[gym.place].ko}의 수호자, ${gym.leader}다.」`);
    // 수호자마다 증표를 내주지 못하는 이유가 있다
    if (gym.scene) await sayAll(gym.scene.map(l => `${gym.leader}: ${l}`));
    await say(`${gym.leader}: 「${gym.quote}」`);
    if (!(await askYesNo(`${gym.leader}와(과) 겨루겠습니까?`))) {
      await say(`${gym.leader}: 「마음이 서면 다시 오너라.」`);
      return;
    }
    await npcBattle({
      cls: '수호자', name: gym.leader, icon: '🏅', boss: true,
      quote: gym.quote, loseQuote: gym.loseQuote,
      prize: gym.prize, team: gym.team,
    }, async () => {
      G.badges.push(gym.id);
      sfx('win');
      await sayAll([
        `${gym.leader}: 「${gym.loseQuote}」`,
        `<b>${gym.badge}</b>를 받았다! (${G.badges.length}/8)`,
      ]);
      bagAdd('superpotion', 2);
      await say('좋은상처약 2개도 함께 받았다!');
      await guardianAfterStory(gym);
      await say(`다음 목적지 — ${journeyHint()}`);
      saveGame();
    });
  },

  /* ───────── 마을 콘텐츠: 노름막 ───────── */

  async dice_host() {
    await sayAll([
      '노름막 주인: 「어서 오시게. 주사위 둘을 굴려 맞히는 놀음이야.」',
      '노름막 주인: 「노름돈으로만 받네. 장터 돈은 여기서 안 통해.」',
    ]);
    for (;;) {
      const pick = await ask(
        `노름돈 <b>${G.coins || 0}</b>개 · 지닌 돈 ${G.money.toLocaleString()}`,
        ['노름돈 사기 (10개에 500)', '홀짝 (2배)', '숫자 맞히기 (5배)', '그만둔다'],
        { cancel: true });

      if (pick < 0 || pick === 3) { await say('노름막 주인: 「또 오시게.」'); return; }

      if (pick === 0) {
        if (G.money < 500) { await say('노름막 주인: 「돈이 모자라네.」'); continue; }
        G.money -= 500;
        G.coins = (G.coins || 0) + 10;
        sfx('select');
        await say(`노름돈 10개를 샀다. (가진 노름돈 ${G.coins})`);
        saveGame();
        continue;
      }

      const bet = pick === 1 ? 2 : 3;
      if ((G.coins || 0) < bet) { await say('노름막 주인: 「노름돈부터 사 오시게.」'); continue; }

      const a = 1 + Math.floor(Math.random() * 6);
      const b = 1 + Math.floor(Math.random() * 6);
      const sum = a + b;

      let win = false, pay = 0, guess;
      if (pick === 1) {
        guess = await ask('두 주사위의 합은?', ['홀', '짝', '취소'], { cancel: true });
        if (guess < 0 || guess === 2) continue;
        G.coins -= bet;
        win = (sum % 2 === 1) === (guess === 0);
        pay = bet * 2;
      } else {
        guess = await ask('합을 맞혀 보게 (5배)',
          ['작다 (2~5)', '가운데 (6~8)', '크다 (9~12)', '취소'], { cancel: true });
        if (guess < 0 || guess === 3) continue;
        G.coins -= bet;
        const band = sum <= 5 ? 0 : sum <= 8 ? 1 : 2;
        win = band === guess;
        pay = bet * 5;
      }

      await say(`주사위가 구른다…<br>⚀ ${a} · ⚁ ${b} — 합 <b>${sum}</b>`);
      if (win) {
        G.coins += pay;
        sfx('win');
        await say(`맞혔다! 노름돈 ${pay}개를 받았다. (가진 노름돈 ${G.coins})`);
      } else {
        sfx('faint');
        await say(`빗나갔다. (가진 노름돈 ${G.coins})`);
      }
      saveGame();
    }
  },

  async dice_prize() {
    const PRIZE = [
      { coins: 20, item: 'great', n: 5, ko: '슈퍼볼 5개' },
      { coins: 40, item: 'hyperpotion', n: 3, ko: '고급상처약 3개' },
      { coins: 60, item: 'revive', n: 2, ko: '기력의조각 2개' },
      { coins: 90, item: 'ultra', n: 5, ko: '하이퍼볼 5개' },
      { coins: 150, mon: 133, lv: 20, ko: '이브이 (Lv.20)' },
      { coins: 250, mon: 147, lv: 25, ko: '미뇽 (Lv.25)' },
    ].filter(p => !p.mon || DATA.species[String(p.mon)]);

    for (;;) {
      await say(`교환소 주인: 「노름돈 <b>${G.coins || 0}</b>개 있군. 뭘 바꿔 갈 텐가?」`);
      const pick = await ask('무엇과 바꿀까?',
        PRIZE.map(p => `${p.ko} — ${p.coins}`).concat(['그만둔다']), { cancel: true });
      if (pick < 0 || pick >= PRIZE.length) { await say('교환소 주인: 「또 오시게.」'); return; }
      const p = PRIZE[pick];
      if ((G.coins || 0) < p.coins) { await say('교환소 주인: 「노름돈이 모자라네.」'); continue; }
      G.coins -= p.coins;
      if (p.mon) {
        const inst = createMon(p.mon, p.lv, { met: '노름막' });
        const where = addMon(inst);
        sfx('win');
        await say(where === 'party'
          ? `${monName(inst)}을(를) 받았다!`
          : `${monName(inst)}을(를) 받아 보관함으로 보냈다.`);
      } else {
        bagAdd(p.item, p.n);
        sfx('select');
        await say(`${p.ko}을(를) 받았다!`);
      }
      saveGame();
    }
  },

  /* ───────── 마을 콘텐츠: 수련장 ───────── */

  async gauntlet() {
    const round = (G.flags.gauntletRound || 0);
    const base = 12 + G.badges.length * 5;
    const pool = [819, 821, 831, 833, 835, 843, 827, 822, 850, 878, 854, 826, 836, 823, 844, 885];
    const pick = () => pool[Math.floor(Math.random() * pool.length)];

    await sayAll([
      '수련장 주인: 「세 사람을 연달아 상대하는 곳일세.」',
      '수련장 주인: 「중간에 쉴 수 없어. 그래도 하겠나?」',
    ]);
    if (!(await askYesNo(`세 연전에 도전한다 (${round + 1}회차 · 상대 Lv.${base}~${base + 6})`))) {
      await say('수련장 주인: 「준비되면 오시게.」');
      return;
    }

    const names = ['문지기 바우', '창잡이 세라', '사범 돌구'];
    for (let i = 0; i < 3; i++) {
      const lv = base + i * 3 + round;
      const r = await startTrainerBattle({
        cls: '수련장', name: names[i], icon: '🥋',
        quote: i === 2 ? '마지막일세. 전력으로 오게!' : '다음은 나다!',
        loseQuote: '좋은 솜씨군.',
        prize: 600 + i * 300 + round * 200,
        team: i === 2
          ? [{ dex: pick(), lv }, { dex: pick(), lv: lv + 1 }, { dex: pick(), lv: lv + 2, ace: true }]
          : [{ dex: pick(), lv }, { dex: pick(), lv: lv + 1 }],
      });
      await afterBattle(r);
      if (r !== 'win') {
        await say('수련장 주인: 「다음에 다시 오시게.」');
        return;
      }
      if (i < 2) await say(`${names[i]}: 「…좋아. 다음 사람이다.」`);
    }

    setFlag('gauntletRound', round + 1);
    healParty();
    sfx('win');
    await sayAll([
      '수련장 주인: 「셋을 모두 넘었군. 훌륭하네.」',
      '포켓몬들을 쉬게 해 주었다. 모두 회복되었다!',
    ]);
    bagAdd('hyperpotion', 2);
    await say('고급상처약 2개를 받았다!');
    saveGame();
  },

  /* ───────── 왕도 ───────── */

  async retainer() {
    const n = G.badges.length;
    if (n >= 6) {
      await sayAll([
        `${CAST.retainer.ko}: 「…공께서 요즘 밤에 혼잣말을 하십니다.」`,
        `${CAST.retainer.ko}: 「'천 년 뒤를 보았다'고. 몇 번이고요.」`,
        `${CAST.retainer.ko}: 「저는… 그게 보신 게 맞는지 모르겠습니다.」`,
      ]);
      return;
    }
    await say(`${CAST.retainer.ko}: 「공께서는 가라르를 위해 일하십니다.<br>…그렇게 믿고 있습니다.」`);
  },

  async cap_rival() {
    if (G.badges.length < 8) {
      await say(`${CAST.rival.ko}: 「증표 여덟 개를 모아야 해. 서둘러!」`);
      return;
    }
    await sayAll([
      `${CAST.rival.ko}: 「여기까지 왔구나.」`,
      `${CAST.rival.ko}: 「…나도 여덟 개를 노렸는데, 넷에서 멈췄어.」`,
      `${CAST.rival.ko}: 「처음엔 분했는데, 지금은 좀 다르다.」`,
      `${CAST.rival.ko}: 「그러니까 마지막으로 한 판만.<br>네가 갈 자격이 있는지 내가 본다!」`,
    ]);
    await npcBattle({
      cls: '소꿉동무', name: CAST.rival.ko, icon: '⚔️', boss: true,
      quote: '여기서 멈출 수는 없어!',
      loseQuote: '…가라. 네가 가야 할 길이었어.',
      prize: 12000,
      team: rivalTeam(4),
    }, async () => {
      setFlag('capRival');
      await say(`${CAST.rival.ko}: 「…분하다. 하지만 지금은 그게 중요한 게 아니지.」`);
    });
  },

  /** 1단: 왕도에서 레골드와 겨룬다 */
  async lord() {
    if (G.badges.length < 8) {
      await sayAll([
        `${CAST.lord.ko} 공: 「증표를 모으는 아이라… 아직 멀었군.」`,
        `${CAST.lord.ko} 공: 「여덟을 모아 오거라. 그때 이야기하지.」`,
      ]);
      return;
    }
    if (!flag('capRival')) {
      await say(`${CAST.lord.ko} 공: 「먼저 네 동무와 이야기를 끝내고 오거라.」`);
      return;
    }
    await sayAll([
      `${CAST.lord.ko} 공: 「여덟을 다 모았구나. 대단하다.」`,
      `${CAST.lord.ko} 공: 「그래서 — 그것을 가지고 무엇을 할 셈이냐?」`,
      `${CAST.lord.ko} 공: 「봉인을 지키겠다고? 어리석다.」`,
      `${CAST.lord.ko} 공: 「이 땅의 힘은 해마다 줄고 있다.<br>백 년 뒤 가라르는 메마른 돌밭이 될 것이야.」`,
      `${CAST.lord.ko} 공: 「나는 보았다. 천 년 뒤를.」`,
      `${CAST.lord.ko} 공: 「봉인 안에는 끝나지 않는 힘이 있다.<br>나는 그것을 꺼내어 이 땅에 나눠 주려는 것이다.」`,
      `${CAST.lord.ko} 공: 「막고 싶거든, 실력으로 막아 보아라.」`,
    ]);
    await npcBattle(LORD_BATTLE, async () => {
      setFlag('lordBeaten');
      await sayAll([
        `${CAST.lord.ko} 공: 「…제법이구나.」`,
        `${CAST.lord.ko} 공: 「하지만 늦었다. 열쇠는 이미 다 모았다.」`,
        `${CAST.retainer.ko}: 「공! 안 됩니다!」`,
        '레골드는 뒤돌아보지 않고 방을 나섰다.',
        `${CAST.rival.ko}: 「성채다! 성채 아래로 갔어!」`,
      ]);
      setFlag('abyssOpen');
      await fadeOut();
      enterMap('dragonkeep', 1, SIZE.dragonkeep[1] >> 1, 'left');
      await fadeIn();
      await say('성벽 서쪽, 심연으로 내려가는 계단이 열려 있다.');
      saveGame();
    });
  },

  /** 2단·3단: 심연의 제단 */
  async finale() {
    if (!flag('lordBeaten')) {
      await say('깊은 곳에서 무언가가 맥동하고 있다. 아직 내려갈 수 없다.');
      return;
    }
    if (flag('blackNightCalmed')) {
      await say('이제는 조용하다. 아주 오래 기다렸던 침묵처럼.');
      return;
    }

    /* ── 2단: 레골드가 무한다이노를 부린다 ── */
    await sayAll([
      '제단 위의 봉인이 갈라져 있다.',
      `${CAST.lord.ko} 공이 그 앞에 서 있다. 손에 든 돌이 검게 빛난다.`,
      `${CAST.lord.ko} 공: 「광산에서 캐낸 것이 무엇인지 궁금했겠지.」`,
      `${CAST.lord.ko} 공: 「이것이다. 봉인을 여는 열쇠.」`,
      '갈라진 틈에서 검은 것이 흘러나온다. 그것이 형태를 갖춘다.',
      `${CAST.sage.ko}: 「…저것이다. 저것이 검은 밤이다!」`,
      `${CAST.lord.ko} 공: 「이름이 있었지. 아주 오래된 이름이.」`,
      `${CAST.lord.ko} 공: 「— 전설을 부숴버려라, <b>무한다이노</b>!!!」`,
    ]);
    sfx('faint');

    const r2 = await startTrainerBattle({
      cls: '왕도의 공', name: CAST.lord.ko, icon: '🐉', boss: true,
      quote: '천 년의 힘이다. 받아 보아라!',
      loseQuote: '…그럴 리가. 내 손에 있었는데.',
      prize: 25000,
      team: [
        { dex: 884, lv: 62 },
        { dex: 887, lv: 63 },
        { dex: ETERNATUS, lv: 65, ace: true },
      ],
    });
    await afterBattle(r2);
    if (r2 !== 'win') return;

    setFlag('lordFinal');
    saveGame();

    /* ── 3단: 통제를 벗어난다 ── */
    await sayAll([
      `${CAST.lord.ko} 공: 「…일어서라. 명령이다.」`,
      '…',
      `${CAST.lord.ko} 공: 「왜 듣지 않는 것이냐. 내가 깨웠는데.」`,
      '검은 것이 레골드를 지나쳐 제단 위로 솟아오른다.',
      '몸이 부풀고, 테두리가 하늘까지 닿는다.',
      `${CAST.sage.ko}: 「본모습이다! 저게 천 년 전 하늘을 덮은 것이야!」`,
      `${CAST.lord.ko} 공: 「…내가 본 천 년 뒤는.」`,
      `${CAST.lord.ko} 공: 「저것이 보여준 것이었나.」`,
      '그때, 선잠의 숲에서 보았던 그림자 둘이 제단으로 뛰어들었다.',
      '검을 문 짐승과 방패를 든 짐승이 양옆에 선다.',
      `${CAST.sage.ko}: 「지금이다! 저 둘이 길을 열어 주는 동안!」`,
    ]);
    sfx('faint');

    const r3 = await startTrainerBattle({
      cls: '재앙', name: '검은 밤', icon: '🌑', boss: true,
      quote: '………',
      loseQuote: '………',
      prize: 0,
      team: [{ dex: ETERNAMAX, lv: 70, ace: true }],
    });
    await afterBattle(r3);
    if (r3 !== 'win') return;

    setFlag('blackNightCalmed');
    sfx('win');
    await sayAll([
      '…',
      '검은 것이 천천히 가라앉는다.',
      '갈라졌던 봉인이 다시 맞물린다.',
      '짐승 둘은 한 번 돌아보고는, 안개 속으로 사라졌다.',
      `${CAST.lord.ko} 공: 「…내가 무엇을 한 것인가.」`,
      `${CAST.sage.ko}: 「돌이킬 수는 없네. 다만 갚을 수는 있지.」`,
      '하늘이 — 밝아진다.',
    ]);
    await epilogue();
    saveGame();
  },

  /* ───────── 카인의 심부름 ─────────
     카인은 주인공보다 한 발 앞서 가며 레골드의 짐을 지고 다닌다.
     마을에서 다시 만날 때마다 제가 세고 있는 것을 하나씩 흘린다. */

  async cain_errand(npc) {
    const fl = 'cain_s' + npc.stage;
    if (flag(fl)) {
      await say('카인: 「…짐이 길을 막았다면 용서하십시오.」');
      return;
    }
    setFlag(fl);
    await sayAll(npc.lines);

    for (const [id, n] of (npc.gift || [])) bagAdd(id, n);
    if (npc.gift) {
      sfx('select');
      await say(npc.giftText);
    }

    const seen = CAIN_STAGES.filter(i => flag('cain_s' + i)).length;
    if (seen === CAIN_STAGES.length && !flag('cainDone')) {
      setFlag('cainDone');
      await sayAll([
        '…카인이 세어 준 숫자들이 한 줄로 놓인다.',
        '열둘을 셀 수 있는 강물, 자라지 않은 보리 수레 둘, 못 삼천 개,',
        '가로 여섯 자 세로 아홉 자의 빈자리, 병에 담긴 버섯 쉰 병,',
        '삼십 년 중 어긋난 한 해, 골목 아이의 입을 막은 값.',
        '전부 삼 년 전 그 밤에서 비롯하고 있다.',
      ]);
      bagAdd('fullrestore', 2);
      sfx('win');
      await say('가진 것을 점검했다. 회복약 2개를 챙겼다.');
    }
    saveGame();
  },

  /* ───────── 길목 ─────────
     아직 갈 수 없는 땅으로 넘어가지 못하게 막는다.
     수호자의 증표가 곧 길을 다닐 수 있다는 표라서, 증표 수로 가른다.
     돌아 나오는 길은 막지 않는다. */

  async road_gate(ev) {
    // 제한 구역 쪽에서 나오는 걸음이면 비켜 준다
    const from = W.lastFrom;
    if (from && ev.back && DIR_DELTA[ev.back]) {
      const [bx, by] = DIR_DELTA[ev.back];
      if ((from.x - G.x) * bx + (from.y - G.y) * by <= 0) return;
    }

    const have = G.badges.length;
    await sayAll(ev.lines.map(l => `${ev.who}: ${l}`));
    await say(`『${ev.sign}』 — 증표 ${ev.need} 개가 있어야 지나갈 수 있다. (지금 ${have}개)`);

    // 왔던 쪽으로 두 칸 물린다
    if (ev.back) await playerWalk([ev.back, ev.back], { ms: 110 });
  },

  /* ───────── 곁길 끝 ───────── */

  async side_oldman() {
    await sayAll([
      '나그네 돌지: 「이 길로 오는 사람은 오랜만이군.」',
      '나그네 돌지: 「예전엔 여기도 사람이 다녔지. 북으로 가는 지름길이었어.」',
      '나그네 돌지: 「지금은 아무도 안 와. 한밤에 땅이 기울었다고들 해서.」',
      '나그네 돌지: 「그런 게 한번 일어나기 시작하면, 다시 일어나는 것도 보게 되는 거지.」',
    ]);
  },

  async side_farmer() {
    if (flag('sideFarmer')) {
      await say('밭지기 보리: 「올해는 글렀어. 내년을 봐야지.」');
      return;
    }
    setFlag('sideFarmer');
    await sayAll([
      '밭지기 보리: 「여기까지 들어오는 사람이 다 있네.」',
      '밭지기 보리: 「이 밭은 버렸소. 씨를 뿌려도 올라오지 않아.」',
      '밭지기 보리: 「땅이 따뜻해진 다음부터지. 더우면 잔다고들 하던데, 씨도 자는 듯하오.」',
      '밭지기 보리: 「…가져가시오. 어차피 나는 못 쓸 것들이오.」',
    ]);
    bagAdd('superpotion', 3);
    sfx('select');
    await say('좋은상처약 3개를 받았다!');
    saveGame();
  },

  async side_climber() {
    await sayAll([
      '들벽지기 늦새: 「여기서 보면 아래 벽화가 한눈에 들어와.」',
      '들벽지기 늦새: 「가운데 빈자리 말인데 — 위에서 보면 알게 되더군.」',
      '들벽지기 늦새: 「사람 하나가 서기에 딱 맞는 넓이야. 덜 그린 게 아니고, 자리를 남긴 거지.」',
      '들벽지기 늦새: 「누가 거기 서기로 돼 있었는지, 그걸 알면 좋았을 텐데.」',
    ]);
  },

  async side_hermit() {
    if (flag('sideHermit')) {
      await say('은자 백훈: 「눈은 여전히 빠르오. 그것뿐이오.」');
      return;
    }
    setFlag('sideHermit');
    await sayAll([
      '은자 백훈: 「사람을 피해 여기 들어온 지 삼십 년이오.」',
      '은자 백훈: 「그동안 눈은 늘 같은 달에 와서 같은 달에 갔지.」',
      '은자 백훈: 「올해만 한 달 빨랐소. 나는 날을 세는 것밖에 할 일이 없으니 틀릴 리가 없지.」',
      '은자 백훈: 「세상은 한번에 바뀐다고들 하지만, 내가 본 건 조용한 것들이었소.」',
      '은자 백훈: 「어디로 가는지는 몰라도, 가는 걸 말리진 않겠소. …이건 가지고 가시오.」',
    ]);
    bagAdd('fullrestore', 1);
    bagAdd('revive', 2);
    sfx('select');
    await say('회복약 1개와 기력의조각 2개를 받았다!');
    saveGame();
  },

  /* ───────── 마을 사건 ───────── */

  /**
   * 여덟 마을에 하나씩 놓인 이변. 전부 같은 사실의 다른 얼굴이다.
   * 대사는 맵 데이터가 들고 있으므로 이 함수 하나로 여덟 곳을 다 처리한다.
   */
  async town_incident(npc) {
    const fl = 'inc_' + npc.id;
    const first = !flag(fl);
    await sayAll(npc.lines.map(l => `${npc.who}: ${l}`));

    if (first) {
      setFlag(fl);
      const got = INCIDENT_IDS.filter(i => flag('inc_' + i)).length;
      sfx('select');
      await say(`들은 이야기 — ${got} / ${INCIDENT_IDS.length}`);
      if (got === INCIDENT_IDS.length && !flag('incDone')) {
        setFlag('incDone');
        await sayAll([
          '…여덟 곳에서 들은 말이 머릿속에서 겹친다.',
          '강물이 데워지고, 불이 주저앉고, 땅이 보리를 못 길러내고,',
          '바다로 검은 띠가 흐르고, 돌 안에서 검은 것이 올라오고,',
          '버섯이 빛나다 꺼지고, 온천이 식고, 쇠못이 수레에 실려 간다.',
          '전부 한 곳을 가리키고 있다.',
        ]);
        bagAdd('fullrestore', 2);
        bagAdd('ultra', 5);
        sfx('win');
        await say('가진 것을 점검했다. 회복약 2개와 하이퍼볼 5개를 챙겼다.');
      }
      saveGame();
      return;
    }
    await say(`${npc.who}: 「…그 뒤로도 나아지질 않습니다.」`);
  },

  /* ───────── 깊은 갱 아래층 ───────── */

  async deep2_scene() {
    await sayAll([
      '아래층은 위층보다 따뜻하다. 숨이 막힐 만큼.',
      '등불 너머로 사람들이 보인다. 왕도의 옷을 입은 인부들이다.',
      '그들이 땅에 박힌 무언가를 밧줄로 묶어 끌어올리고 있다.',
      '…쇠로 만든 못이다. 사람 키만 한.',
      '인부: 「셋! 둘! 하나!」',
      '못이 뽑히는 순간, 발밑이 한 번 울렸다.',
      '뽑힌 자리에서 더운 김이 올라온다.',
      '인부: 「…이걸로 아홉 개째다. 공께 보고해.」',
      '(아홉 개. 아버지가 적어 둔 것은 여섯까지였는데.)',
    ]);
    setFlag('sawWedges');
    sfx('faint');
    await say('돌아가야 한다. 이건 혼자 볼 일이 아니다.');
    saveGame();
  },

  /* ───────── 선잠의 숲 안쪽 ───────── */

  async weald2_scene() {
    await sayAll([
      '안개가 걷힌다. 이 숲에서 처음 있는 일이다.',
      '빈터 한가운데에 둘이 앉아 있다.',
      '하나는 무언가를 입에 물고, 하나는 무언가를 등에 지고.',
      '…도망가지 않는다. 이쪽을 보고 있다.',
      '…',
      '둘이 동시에 고개를 돌려 북쪽을 본다.',
      '용의 성채 쪽이다.',
      '…그러고는 다시 이쪽을 본다. 같은 동작을 세 번.',
      `${CAST.sage.ko}의 말이 떠오른다. 「저들은 봉인을 지키려고 남은 것이야.」`,
      '(…같이 가자는 걸까.)',
      '둘은 다시 안개 속으로 몸을 눕혔다. 자는 것 같지는 않았다.',
    ]);
    setFlag('metBeasts');
    sfx('win');
    await say('무언가를 약속받은 것 같은 기분이 들었다.');
    saveGame();
  },

  /* ───────── 아버지의 자취 ───────── */

  /**
   * 길마다 하나씩 놓인 흔적. 순서대로 읽지 않아도 되게 썼다.
   * 여섯을 다 모으면 심연 입구에서 마지막 장면이 열린다.
   */
  async father_trail(ev) {
    const n = ev.n;
    const FOUND = [
      null,
      ['길가에 돌이 하나 박혀 있다. 누가 일부러 세워 둔 모양이다.',
       '돌 밑에 쇠로 만든 쐐기가 반쯤 삭은 채 박혀 있다.',
       '옆면에 긁어 쓴 글씨. — <b>하나. 아직 단단함.</b>'],
      ['또 돌이다. 같은 손이 세운 것 같다.',
       '— <b>둘. 비가 샜다. 다시 박음.</b>',
       '(누군가 이 길을 몇 번이고 되돌아 걸었다.)'],
      ['세 번째 돌. 이번 것은 기울어져 있다.',
       '— <b>셋. 땅이 따뜻하다. 좋지 않다.</b>',
       '(글씨가 급하게 쓰였다.)'],
      ['네 번째. 쐐기가 뽑힌 자리만 남아 있다.',
       '— <b>넷. 누가 가져갔다. 사람 발자국.</b>',
       '(발자국은 왕도 쪽으로 나 있었다고, 돌 옆에 화살표가 그어져 있다.)'],
      ['다섯 번째 돌은 쪼개져 있다.',
       '— <b>다섯. 혼자서는 못 막겠다.</b>',
       '— <b>아이에게는 말하지 말 것.</b>',
       '(…나에게였을까.)'],
      ['여섯 번째. 돌은 없고, 쐐기 하나만 땅에 꽂혀 있다.',
       '누가 마지막까지 손으로 눌러 박은 것처럼 깊다.',
       '— <b>여섯. 여기까지.</b>',
       '…'],
    ][n];
    await sayAll(FOUND);
    setFlag('trail' + n);
    const got = [1, 2, 3, 4, 5, 6].filter(i => flag('trail' + i)).length;
    sfx('select');
    await say(`아버지의 자취 — ${got} / 6`);
    if (got === 6 && !flag('trailDone')) {
      setFlag('trailDone');
      bagAdd('fullrestore', 2);
      await sayAll([
        '여섯 개를 모두 찾았다.',
        '쐐기를 박은 자리를 이으면 — 용의 성채를 둘러싼 원이 된다.',
        `${CAST.sage.ko}의 말이 떠오른다. 「좋은 문지기였다. 끝까지.」`,
        '회복약 2개를 품에 넣었다. 그가 남긴 것인지도 모른다.',
      ]);
    }
    saveGame();
  },

  /* ───────── 카인 — 흔들리는 집사 ───────── */

  async cain_meet(npc) {
    const st = npc.stage || 1;
    const fl = 'cain' + st;
    if (flag(fl)) {
      await say(`${CAST.retainer.ko}: 「…저는 아무것도 못 본 겁니다.」`);
      return;
    }
    setFlag(fl);
    const LINES = {
      1: [`${CAST.retainer.ko}: 「아, 놀랐습니다. 왕도 사람은 아니시군요.」`,
          `${CAST.retainer.ko}: 「저는 ${CAST.lord.ko} 공을 모시는 카인입니다.」`,
          `${CAST.retainer.ko}: 「공께서 광산에 사람을 보내셨습니다.<br>…무엇을 캐는지는 저도 듣지 못했습니다.」`,
          `${CAST.retainer.ko}: 「공은 좋은 분입니다. 그건 분명합니다.」`],
      2: [`${CAST.retainer.ko}: 「또 뵙는군요. …이번엔 제가 먼저 말씀드리겠습니다.」`,
          `${CAST.retainer.ko}: 「캐낸 것을 봤습니다. 돌이 아니었습니다.」`,
          `${CAST.retainer.ko}: 「쇠로 만든 쐐기였어요. 아주 오래된.」`,
          `${CAST.retainer.ko}: 「…누군가 땅에 박아 둔 것을 뽑아 온 겁니다.」`,
          `${CAST.retainer.ko}: 「저는 그게 무슨 뜻인지 모릅니다. 모르고 싶습니다.」`],
      3: [`${CAST.retainer.ko}: 「공께서 더는 주무시지 않습니다.」`,
          `${CAST.retainer.ko}: 「밤새 같은 말을 하십니다.<br>'천 년 뒤를 보았다'고요.」`,
          `${CAST.retainer.ko}: 「저는 스무 해를 모셨습니다. 그분은 거짓을 말하는 분이 아닙니다.」`,
          `${CAST.retainer.ko}: 「그러니 더 무섭습니다.<br>보신 게 사실이라면 — 누가 보여 준 겁니까?」`,
          '…',
          `${CAST.retainer.ko}: 「왕도로 오십시오. 문은 제가 열어 두겠습니다.」`],
    }[st];
    await sayAll(LINES);
    saveGame();
  },

  /* ───────── 의뢰 게시판 ───────── */

  async quest_board() {
    const active = G.flags.quest ? QUESTS.find(q => q.id === G.flags.quest) : null;

    if (active) {
      await say('<b>' + active.title + '</b><br>' + active.desc);
      if (!active.check()) {
        if (await askYesNo('아직 끝나지 않았다. 의뢰를 물릴까?')) {
          setFlag('quest', false);
          await say('의뢰를 물렸다.');
        }
        return;
      }
      setFlag('q_' + active.id);
      setFlag('quest', false);
      G.money += active.money;
      if (active.item) bagAdd(active.item, active.n || 1);
      sfx('win');
      await sayAll([
        '의뢰 완료 — <b>' + active.title + '</b>',
        active.money.toLocaleString() + '원을 받았다!'
          + (active.item ? '<br>' + FIELD_ITEMS[active.item].ko + ' ' + (active.n || 1) + '개도 받았다.' : ''),
      ]);
      saveGame();
      return;
    }

    const open = QUESTS.filter(q => !flag('q_' + q.id) && q.when());
    if (!open.length) {
      await say('전언판 — 지금은 걸린 말이 없다.');
      return;
    }
    await say('전언판이다. 사람들이 맡기고 간 말이 걸려 있다.');
    const pick = await ask('어떤 의뢰를 맡을까?',
      open.map(q => q.title).concat(['그만둔다']), { cancel: true });
    if (pick < 0 || pick >= open.length) return;
    const q = open[pick];
    setFlag('quest', q.id);
    q.start();
    await sayAll(['<b>' + q.title + '</b>', q.desc, '의뢰를 맡았다.']);
    saveGame();
  },

  /* ───────── 도감 보상 ───────── */

  async dex_reward() {
    const c = dexCounts().caught;
    const TIERS = [
      { n: 20, id: 'dex20', money: 3000, item: 'great', cnt: 10 },
      { n: 50, id: 'dex50', money: 8000, item: 'ultra', cnt: 10 },
      { n: 100, id: 'dex100', money: 20000, item: 'fullrestore', cnt: 5 },
      { n: 180, id: 'dex180', money: 50000, item: 'master', cnt: 1 },
    ];
    await say('기록관: 「도감을 보여 주시오. …<b>' + c + '</b>마리를 잡으셨군.」');
    let gave = false;
    for (const t of TIERS) {
      if (c < t.n || flag(t.id)) continue;
      setFlag(t.id);
      G.money += t.money;
      bagAdd(t.item, t.cnt);
      sfx('win');
      await say('<b>' + t.n + '마리 달성!</b><br>' + t.money.toLocaleString() + '원과 '
        + FIELD_ITEMS[t.item].ko + ' ' + t.cnt + '개를 받았다!');
      gave = true;
    }
    if (!gave) {
      const next = TIERS.find(t => !flag(t.id));
      await say(next
        ? '기록관: 「다음 보상은 ' + next.n + '마리입니다. 앞으로 ' + (next.n - c) + '마리.」'
        : '기록관: 「더 드릴 것이 없습니다. 훌륭하십니다.」');
    }
    saveGame();
  },

  /* ───────── 이루와의 중간 조우 ───────── */

  async rival_meet(npc) {
    const stage = npc.stage || 2;
    const fl = 'rivalMeet' + stage;
    if (flag(fl)) {
      await say(`${CAST.rival.ko}: 「먼저 간다. 따라와!」`);
      return;
    }
    const LINES = {
      2: [`${CAST.rival.ko}: 「${G.playerName}! 여기서 만나네.」`,
          `${CAST.rival.ko}: 「나도 증표 모으는 중이야. …두 개.」`,
          `${CAST.rival.ko}: 「어디까지 갔는지 좀 보자!」`],
      3: [`${CAST.rival.ko}: 「…야. 너 하늘 봤어?」`,
          `${CAST.rival.ko}: 「용의 성채 쪽만 저래. 다른 데는 멀쩡한데.」`,
          `${CAST.rival.ko}: 「무서워서 그러는 거 아니야. 그냥… 이상해서.」`,
          `${CAST.rival.ko}: 「한 판 하자. 그러면 좀 나아질 것 같아.」`],
    }[stage];
    await sayAll(LINES);
    await npcBattle({
      cls: '소꿉동무', name: CAST.rival.ko, icon: '⚔️',
      quote: '이번엔 다를걸!',
      loseQuote: '…또야. 진짜 분하네.',
      prize: 2000 * stage,
      team: rivalTeam(stage),
    }, async () => {
      setFlag(fl);
      await say(stage === 2
        ? `${CAST.rival.ko}: 「…좋아. 아직은 네가 위야.」`
        : `${CAST.rival.ko}: 「고맙다. 좀 가벼워졌어.」`);
    });
  },

  /* ───────── 선택 던전 입구 ───────── */

  async deep_guard() {
    if (G.badges.length < 3) {
      await say('광부: 「아래층은 위험해. 증표 셋은 모아 와야 들여보내 주지.」');
      return;
    }
    await sayAll([
      '광부: 「아래층 말인가. 좋네, 조심하게.」',
      '광부: 「…거기 뭔가 산다는 소문이 있어. 나는 본 적 없지만.」',
    ]);
  },

  async weald_guard() {
    if (G.badges.length < 5) {
      await say(`${CAST.sage.ko}: 「숲 안쪽은 아직 이르다. 증표 다섯은 모으고 오거라.」`);
      return;
    }
    await sayAll([
      `${CAST.sage.ko}: 「안쪽으로 가려는가.」`,
      `${CAST.sage.ko}: 「그 둘이 쉬는 자리다. 함부로 건드리지 말거라.」`,
    ]);
  },

  /* ───────── 시설 ───────── */

  async healer() {
    await say('치유사: 「포켓몬을 쉬게 할까요?」');
    if (!(await askYesNo('포켓몬을 맡기시겠습니까?'))) {
      await say('치유사: 「언제든 다시 오세요.」');
      return;
    }
    sfx('heal');
    await sleep(500);
    healParty();
    G.respawn = { map: G.map, x: G.x, y: G.y };
    saveGame();
    await say('치유사: 「모두 건강해졌습니다.<br>여기를 쉼터로 적어 두었어요.」');
  },

  async trader() {
    const STOCK = (W.map && W.map.stock) || ['poke', 'potion'];
    for (;;) {
      await say(`장사꾼: 「어서 오시오!<br>지닌 돈 <b>${G.money.toLocaleString()}</b>」`);
      const pick = await ask('무엇을 살까?',
        STOCK.map(id => `${FIELD_ITEMS[id].ko} — ${FIELD_ITEMS[id].price}`).concat(['그만둔다']),
        { cancel: true });
      if (pick < 0 || pick >= STOCK.length) { await say('장사꾼: 「또 오시오!」'); return; }
      const id = STOCK[pick];
      const it = FIELD_ITEMS[id];
      const n = await ask(`${it.ko} — ${it.price}<br>${it.desc}`,
        ['1개', '5개', '10개', '취소'], { cancel: true });
      if (n < 0 || n === 3) continue;
      const qty = [1, 5, 10][n];
      const cost = it.price * qty;
      if (G.money < cost) { await say('장사꾼: 「돈이 모자라오.」'); continue; }
      G.money -= cost;
      bagAdd(id, qty);
      sfx('select');
      await say(`${it.ko} ${qty}개를 샀다!<br>남은 돈 ${G.money.toLocaleString()}`);
      saveGame();
    }
  },
};

/* 카인을 만나는 열 대목 (맵 데이터의 stage 와 같아야 한다) */
const CAIN_STAGES = [0, 1, 2, 3, 4, 5, 6, 7, 8, 9];

/* 마을 사건 여덟 곳의 id (맵 데이터의 id 와 같아야 한다) */

const INCIDENT_IDS = ['brush', 'fire', 'grass', 'water', 'fighting', 'fairy', 'rock', 'dark'];

/* ═══════════ 의뢰 ═══════════
   게시판에서 한 번에 하나씩 맡는다.
   조건은 맡을 때의 값을 플래그에 적어 두고 그와 비교해 판정한다. */

const QUESTS = [
  { id: 'q_herb', title: '오르베의 부탁 — 쐐기풀', money: 1500, item: 'poke', n: 10,
    from: '오르베',
    desc: '「봉인 둘레에 심는 풀이 있다. 자네가 다니는 길목에 자라지.<br>'
      + '다섯 포기만 모아다 주게. …아직은 막을 수 있을지도 모르니.」',
    when: () => true,
    start: () => setFlag('qBase', dexCounts().caught),
    check: () => dexCounts().caught - (+flagVal('qBase') || 0) >= 5 },

  { id: 'q_dojo', title: '화덕의 부탁 — 쇠를 두들겨 보게', money: 2500, item: 'superpotion', n: 3,
    from: '화덕',
    desc: '「수련장에 내 제자들이 있다. 한 바퀴 돌아 보게.<br>'
      + '사람도 쇠와 같아서, 두들겨 봐야 쓸 만한지 알거든.」',
    when: () => true,
    start: () => setFlag('qDojo', G.flags.gauntletRound || 0),
    check: () => (G.flags.gauntletRound || 0) > (+flagVal('qDojo') || 0) },

  { id: 'q_pair', title: '어머니의 편지 — 혼자 다니지 마라', money: 3000, item: 'great', n: 5,
    from: '어머니',
    desc: '「네 아버지도 늘 혼자 갔단다. 그게 마음에 걸려.<br>'
      + '넷은 데리고 다니렴. 그러면 조금은 안심이 되겠어.」',
    when: () => true, start: () => {},
    check: () => G.party.length >= 4 },

  { id: 'q_record', title: '기록관의 부탁 — 사라지기 전에', money: 6000, item: 'ultra', n: 5,
    from: '기록관',
    desc: '「밤이 길어진 뒤로 보이지 않게 된 것들이 있습니다.<br>'
      + '열다섯 종만 더 기록해 주십시오. 남겨 둬야 하니까요.」',
    when: () => G.badges.length >= 2,
    start: () => setFlag('qBase2', dexCounts().caught),
    check: () => dexCounts().caught - (+flagVal('qBase2') || 0) >= 15 },

  { id: 'q_grow', title: '난초의 부탁 — 자라는 것을 보고 싶다', money: 5000, item: 'hyperpotion', n: 3,
    from: '난초',
    desc: '「요즘은 땅이 메말라 자라는 걸 보기가 어려워.<br>'
      + '네 아이가 진화하거든 꼭 보여 주렴. 그거라도 봐야 버티지.」',
    when: () => G.badges.length >= 3,
    start: () => setFlag('qEvo', G.party.map(m => m.dex).join(',')),
    check: () => {
      const before = String(flagVal('qEvo') || '').split(',');
      return G.party.some((m, i) => before[i] && before[i] !== m.dex);
    } },

  { id: 'q_cain', title: '카인의 부탁 — 공을 멈춰 주십시오', money: 12000, item: 'revive', n: 3,
    from: '카인',
    desc: '「공께 당신 이야기를 했습니다. 관심을 보이시더군요.<br>'
      + '…Lv.45. 그 정도는 되어야 말이라도 섞으실 겁니다.」',
    when: () => G.badges.length >= 5, start: () => {},
    check: () => G.party.some(m => m.lv >= 45) },

  { id: 'q_again', title: '용하의 부탁 — 한 번으로는 모른다', money: 15000, item: 'fullrestore', n: 3,
    from: '용하',
    desc: '「한 번 이긴 건 운일 수도 있지.<br>'
      + '수호자 아무에게나 다시 도전해 보아라. 그래야 내려보낼 수 있다.」',
    when: () => G.badges.length >= 6, start: () => {},
    check: () => GYMS.some(g => (G.flags['rematch_' + g.id] || 0) > 0) },
];
/* ═══════════ 떡밥 회수 — 증표를 받을 때마다 ═══════════ */

async function guardianAfterStory(gym) {
  const n = G.badges.length;

  if (n === 1) {
    await sayAll([
      `${gym.leader}: 「…하나 말해 두마.」`,
      `${gym.leader}: 「왕도에서 사람이 와 증표를 내놓으라 했다. 물론 거절했지.」`,
      `${gym.leader}: 「돈을 주겠다더군. 증표가 돈으로 살 물건인 줄 아나 보지.」`,
    ]);
  } else if (n === 2) {
    await sayAll([
      `${CAST.rival.ko}: 「${G.playerName}! 나도 두 개째야.」`,
      `${CAST.rival.ko}: 「…근데 요즘 하늘이 이상하지 않아?<br>용의 성채 쪽이 특히.」`,
    ]);
  } else if (n === 3) {
    await sayAll([
      `${gym.leader}: 「광산 소식은 들었나.」`,
      `${gym.leader}: 「왕도 사람들이 검은 돌을 캐간다더군.<br>쇠도 아니고 보석도 아닌 것을.」`,
      `${gym.leader}: 「그런 건 땅에 묻어 두는 게 옳아.」`,
    ]);
  } else if (n === 4) {
    // 아버지 떡밥 회수
    await sayAll([
      `${gym.leader}: 「${G.playerName}이라 했나. …성이 어찌 되나?」`,
      '(이름을 말하자 수호자의 표정이 달라졌다.)',
      `${gym.leader}: 「그랬군. 그 사람 아이였어.」`,
      `${gym.leader}: 「자네 아버지는 우리와 함께 봉인을 지키던 사람이었다.」`,
      `${gym.leader}: 「여덟 수호자가 증표를 나눠 가지게 된 것도<br>그 사람이 낸 생각이야. 하나로 두면 빼앗기니까.」`,
      `${gym.leader}: 「마지막으로 북쪽에 간 뒤로 돌아오지 않았지.」`,
      '(…내 방의 그 지도. 북쪽 끝이 지워져 있던.)',
    ]);
    setFlag('loreFather');
  } else if (n === 5) {
    await sayAll([
      `${gym.leader}: 「벽화를 보았다지. 빈자리 말이야.」`,
      `${gym.leader}: 「나는 이렇게 들었다 — 그 자리는 비워 둔 게 아니라,<br>채우지 '못한' 거라고.」`,
      `${gym.leader}: 「그날 거기 있던 사람이 이름을 남기지 않았다더군.」`,
    ]);
  } else if (n === 6) {
    await sayAll([
      `${CAST.retainer.ko}가 숨을 몰아쉬며 찾아왔다.`,
      `${CAST.retainer.ko}: 「공을… 공을 말려 주십시오.」`,
      `${CAST.retainer.ko}: 「요즘 밤마다 혼잣말을 하십니다.<br>'그것이 부른다'고요.」`,
      `${CAST.retainer.ko}: 「저는 공을 오래 모셨습니다. 저런 모습은 처음입니다.」`,
    ]);
  } else if (n === 7) {
    // 광산 떡밥 회수
    await sayAll([
      `${gym.leader}: 「검은 돌이 무엇인지 알아냈다.」`,
      `${gym.leader}: 「봉인을 만들 때 쓰인 쐐기야. 땅에 박아 둔 것이지.」`,
      `${gym.leader}: 「${CAST.lord.ko} 공은 그걸 전부 뽑아낸 거다.」`,
      `${gym.leader}: 「…봉인은 이미 반쯤 열려 있다는 뜻이야.」`,
    ]);
    setFlag('loreKey');
  } else if (n === 8) {
    // 오르베 떡밥 회수
    await sayAll([
      `${gym.leader}: 「여덟이 모였구나. 성벽 아래 계단을 열어 두마.」`,
      `${gym.leader}: 「…다만 먼저 왕도로 가라.<br>${CAST.lord.ko} 공을 멈추지 않으면 내려가 봐야 늦는다.」`,
      '…',
      `${CAST.sage.ko}: 「여기까지 왔으니 말해 두지.」`,
      `${CAST.sage.ko}: 「봉인 안에 무엇이 있는지 모른다고 했던 것 — 거짓이다.」`,
      `${CAST.sage.ko}: 「내 스승이 그 봉인을 만든 사람이다.」`,
      `${CAST.sage.ko}: 「스승은 끝까지 그것의 이름을 알려 주지 않았어.<br>이름을 부르면 깨어난다면서.」`,
      `${CAST.sage.ko}: 「…미안하네. 자네에게도 같은 짐을 지우게 됐군.」`,
    ]);
    setFlag('loreSage');
  }
}

/* ═══════════ 에필로그 ═══════════ */

async function epilogue() {
  await fadeOut(700);
  await sleep(500);
  await fadeIn(700);
  await sayAll([
    '— 며칠 뒤, 이삭 언덕. —',
    '사람들이 언덕에 모여 있다. 비워 두었던 자리 앞이다.',
    `${CAST.sage.ko}: 「이제 저 자리를 채울 때가 됐구나.」`,
    '주민: 「그 사람 이름이 뭐였죠? 얼굴은요?」',
    '…',
  ]);
  const stay = await askYesNo('이름을 남기고 갈까?');
  if (stay) {
    await sayAll([
      `${G.playerName}은(는) 입을 열려다가 — 그만두었다.`,
      '「…됐어요. 제가 한 일이 아니니까.」',
      '「저 둘이 한 일이에요.」',
    ]);
  } else {
    await sayAll([
      `${G.playerName}은(는) 아무 말 없이 돌아섰다.`,
      `${CAST.sage.ko}: 「…그래. 그런 사람이었지.」`,
      `${CAST.sage.ko}: 「자네 아버지도 꼭 그랬네.」`,
    ]);
  }
  await sayAll([
    '그래서 사람들은 짐승 둘만 새겼다.',
    '가운데 자리는 — 끝내 비어 있었다.',
    '…',
    '천 년이 흐른 뒤에도 그 자리는 비어 있을 것이다.',
    '후세 사람들은 그 전승을 이렇게 부르게 된다.',
    '<b>— 얼굴 없는 영웅 —</b>',
  ]);
  setFlag('cleared');
  sfx('win');
  await say(`플레이 시간 ${playTimeText()} · 증표 ${G.badges.length}개 · 잡은 포켓몬 ${dexCounts().caught}마리`);
  await say('모험은 계속된다. 아직 만나지 못한 포켓몬이 가라르에 가득하다.');
}

/* ═══════════ 메인 메뉴 ═══════════ */

async function openMainMenu() {
  const items = ['포켓몬', '가방', '도감', '여행 기록', '저장하기', '닫기'];
  const pick = await ask('', items, { cancel: true });
  switch (pick) {
    case 0: openParty(); break;
    case 1: openBag({ onPick: (it) => useItemInField(it) }); break;
    case 2: openDex(); break;
    case 3: await showTrainerCard(); break;
    case 4: {
      const ok = saveGame();
      await say(ok ? '기록을 저장했다!' : '저장에 실패했다…');
      break;
    }
    default: break;
  }
}

async function showTrainerCard() {
  const c = dexCounts();
  const list = G.badges.length
    ? GYMS.filter(g => hasBadge(g.id)).map(g => g.badge).join(' · ')
    : '없음';
  await say(
    `<b>여행 기록</b><br>`
    + `이름: ${G.playerName}<br>`
    + `증표: ${G.badges.length} / 8<br>`
    + `<span style="font-size:13px">${list}</span><br>`
    + `도감: 본 ${c.seen} / 잡은 ${c.caught} / 전체 ${c.total}<br>`
    + `지닌 돈: ${G.money.toLocaleString()}${G.coins ? ` · 노름돈 ${G.coins}` : ''}<br>`
    + `플레이 시간: ${playTimeText()}<br>`
    + `다음 목적지: ${journeyHint()}`
  );
}

/* ═══════════ 필드에서 도구 사용 ═══════════ */

async function useItemInField(it) {
  closePanel();
  if (it.kind === 'ball') { await say('지금은 쓸 수 없다.'); return; }
  if (it.kind === 'key') { await say(`${it.ko} — ${it.desc}`); return; }
  openParty({
    title: `${it.ko}을(를) 누구에게?`,
    onPick: async (inst) => {
      closePanel();
      const ok = await applyItemToMon(it, inst);
      if (!ok) await say('효과가 없었다.');
      else saveGame();
    },
  });
}

async function applyItemToMon(it, inst) {
  if (it.kind === 'heal') {
    if (inst.hp <= 0 || inst.hp >= inst.maxHp) return false;
    if (!bagUse(it.id, 1)) return false;
    const before = inst.hp;
    inst.hp = Math.min(inst.maxHp, inst.hp + it.heal);
    if (it.cure === 'all') inst.status = null;
    sfx('heal');
    await say(`${monName(inst)}의 HP가 ${inst.hp - before} 회복되었다!`);
    return true;
  }
  if (it.kind === 'revive') {
    if (inst.hp > 0) return false;
    if (!bagUse(it.id, 1)) return false;
    inst.hp = Math.max(1, Math.floor(inst.maxHp * it.ratio));
    inst.status = null;
    sfx('heal');
    await say(`${monName(inst)}이(가) 기운을 되찾았다!`);
    return true;
  }
  if (it.kind === 'cure') {
    if (!inst.status || !it.cure.includes(inst.status)) return false;
    if (!bagUse(it.id, 1)) return false;
    inst.status = null;
    sfx('heal');
    await say(`${monName(inst)}의 상태이상이 회복되었다!`);
    return true;
  }
  if (it.kind === 'stone') {
    const evo = checkEvolution(inst, it.id);
    if (!evo) return false;
    if (!bagUse(it.id, 1)) return false;
    const fromKo = DATA.species[inst.dex].ko;
    evolveTo(inst, evo.to);
    markCaught(inst.dex);
    sfx('win');
    await say(`축하합니다! ${fromKo}은(는) <b>${DATA.species[inst.dex].ko}</b>(으)로 진화했다!`);
    return true;
  }
  return false;
}
