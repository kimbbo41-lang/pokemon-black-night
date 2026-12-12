/* ─────────────────────────────────────────────────────────────────────
   UI — 화면 전환, 대화창, 선택지, 파티/가방/도감 패널

   대화와 선택지는 Promise 를 돌려준다. 덕분에 스토리 스크립트를
   `await say('...'); if (await ask(...)) ...` 처럼 위에서 아래로 읽히게 쓸 수 있다.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

const SCREENS = ['title', 'starter', 'world', 'battle'];

function showScreen(name) {
  for (const s of SCREENS) {
    const el = document.getElementById('screen-' + s);
    if (el) el.classList.toggle('hidden', s !== name);
  }
  document.body.dataset.screen = name;
}

function currentScreen() {
  return document.body.dataset.screen || 'title';
}

/* ===== 입력 ===== */
// 화면마다 키 입력 주인이 다르다. 가장 위에 쌓인 핸들러가 입력을 받는다.
const inputStack = [];

function pushInput(handler) {
  inputStack.push(handler);
  return handler;
}

function popInput(handler) {
  const i = inputStack.lastIndexOf(handler);
  if (i >= 0) inputStack.splice(i, 1);
}

/** 화면 단추가 키 입력과 같은 길로 들어오게 한다 */
function sendInput(kind) {
  const top = inputStack[inputStack.length - 1];
  if (top) top(kind);
}

const CONFIRM_KEYS = ['z', 'Z', 'Enter', ' '];
const CANCEL_KEYS = ['x', 'X', 'Escape', 'Backspace'];

function keyKind(e) {
  if (CONFIRM_KEYS.includes(e.key)) return 'confirm';
  if (CANCEL_KEYS.includes(e.key)) return 'cancel';
  const dirs = {
    ArrowUp: 'up', ArrowDown: 'down', ArrowLeft: 'left', ArrowRight: 'right',
    w: 'up', s: 'down', a: 'left', d: 'right',
    W: 'up', S: 'down', A: 'left', D: 'right',
  };
  return dirs[e.key] || null;
}

window.addEventListener('keydown', (e) => {
  const kind = keyKind(e);
  if (!kind) return;
  const top = inputStack[inputStack.length - 1];
  if (!top) return;
  if (top(kind, e) !== false) e.preventDefault();
});

/* ===== 대화창 ===== */

let typing = null;

/**
 * 대화를 한 번 띄우고, 사용자가 확인을 누르면 resolve.
 * @param {string} text \n 으로 줄바꿈
 * @param {object} opt {instant:false, speed:18}
 */
function say(text, opt) {
  opt = opt || {};
  const box = document.getElementById('dialog');
  const body = document.getElementById('dialog-text');
  const cur = document.getElementById('dialog-cursor');
  box.classList.remove('hidden');
  cur.classList.add('hidden');

  return new Promise((resolve) => {
    let done = false;
    let i = 0;
    const speed = opt.speed || 16;

    const finish = () => {
      done = true;
      body.innerHTML = text;
      cur.classList.remove('hidden');
    };

    if (opt.instant) finish();
    else {
      body.innerHTML = '';
      if (typing) clearInterval(typing);
      typing = setInterval(() => {
        i++;
        // 태그를 자르지 않도록 텍스트 길이 기준으로만 늘린다
        body.innerHTML = sliceWithTags(text, i);
        if (i >= plainLength(text)) {
          clearInterval(typing); typing = null;
          finish();
        }
      }, speed);
    }

    const handler = pushInput((kind) => {
      if (kind !== 'confirm' && kind !== 'cancel') return;
      if (!done) {
        if (typing) { clearInterval(typing); typing = null; }
        finish();
        return;
      }
      popInput(handler);
      box.classList.add('hidden');
      resolve();
    });
    box.onclick = () => handler('confirm');
  });
}

/** 여러 줄을 순서대로 */
async function sayAll(lines, opt) {
  for (const l of [].concat(lines)) await say(l, opt);
}

// 태그를 깨뜨리지 않고 n 글자까지만 보여준다
function plainLength(html) {
  return html.replace(/<[^>]*>/g, '').length;
}

function sliceWithTags(html, n) {
  let out = '', count = 0, i = 0;
  while (i < html.length && count < n) {
    if (html[i] === '<') {
      const j = html.indexOf('>', i);
      if (j < 0) break;
      out += html.slice(i, j + 1);
      i = j + 1;
      continue;
    }
    out += html[i];
    i++;
    count++;
  }
  // 닫히지 않은 태그를 닫아준다
  const open = [...out.matchAll(/<(\w+)[^>]*>/g)].map(m => m[1]);
  const close = [...out.matchAll(/<\/(\w+)>/g)].map(m => m[1]);
  for (const t of open.reverse()) {
    const k = close.indexOf(t);
    if (k >= 0) close.splice(k, 1);
    else out += `</${t}>`;
  }
  return out;
}

/* ===== 선택지 ===== */

/**
 * @param {string} prompt
 * @param {string[]} options
 * @param {object} opt {cancel:-1 로 취소 허용}
 * @returns {Promise<number>} 선택한 인덱스 (취소는 -1)
 */
function ask(prompt, options, opt) {
  opt = opt || {};
  const box = document.getElementById('dialog');
  const body = document.getElementById('dialog-text');
  const cur = document.getElementById('dialog-cursor');
  const menu = document.getElementById('dialog-choice');

  box.classList.remove('hidden');
  cur.classList.add('hidden');
  body.innerHTML = prompt || '';
  menu.classList.remove('hidden');
  menu.innerHTML = '';

  let sel = 0;
  const btns = options.map((label) => {
    const b = document.createElement('button');
    b.textContent = label;
    menu.appendChild(b);
    return b;
  });

  const paint = () => btns.forEach((b, i) => b.classList.toggle('sel', i === sel));
  paint();

  return new Promise((resolve) => {
    let handler;

    const commit = (i) => {
      popInput(handler);
      menu.classList.add('hidden');
      menu.innerHTML = '';
      box.classList.add('hidden');
      box.onclick = null;
      sfx('select');
      resolve(i);
    };

    handler = pushInput((kind) => {
      if (kind === 'up') { sel = (sel - 1 + btns.length) % btns.length; paint(); }
      else if (kind === 'down') { sel = (sel + 1) % btns.length; paint(); }
      else if (kind === 'confirm') commit(sel);
      else if (kind === 'cancel' && opt.cancel) commit(-1);
    });

    box.onclick = null;
    btns.forEach((b, i) => { b.onclick = () => commit(i); });
  });
}

/** 예/아니오 */
async function askYesNo(prompt) {
  return (await ask(prompt, ['예', '아니오'], { cancel: true })) === 0;
}

/* ===== 알림 (짧게 뜨고 사라짐) ===== */

function toast(text) {
  const wrap = document.getElementById('toast');
  if (!wrap) return;
  const el = document.createElement('div');
  el.className = 'toast-item';
  el.innerHTML = text;
  wrap.appendChild(el);
  setTimeout(() => el.remove(), 2400);
}

/* ===== 전체 패널 ===== */

let panelStack = [];

function openPanel(title, build, opt) {
  opt = opt || {};
  const panel = document.getElementById('panel');
  document.getElementById('panel-title').textContent = title;
  const body = document.getElementById('panel-body');
  body.innerHTML = '';
  panel.classList.remove('hidden');
  build(body);

  const handler = pushInput((kind) => {
    if (kind === 'cancel') closePanel();
  });
  const entry = { handler, onClose: opt.onClose };
  panelStack.push(entry);
  return entry;
}

function closePanel() {
  const entry = panelStack.pop();
  if (entry) {
    popInput(entry.handler);
    if (entry.onClose) entry.onClose();
  }
  if (!panelStack.length) {
    document.getElementById('panel').classList.add('hidden');
  }
}

/* ===== 포켓몬 카드 ===== */

function typeChips(types) {
  return types.map(t =>
    `<span class="tb" style="background:${TYPE_COLOR[t]}">${TYPE_KR[t]}</span>`).join('');
}

function monCard(inst, opt) {
  opt = opt || {};
  const sp = DATA.species[inst.dex];
  const r = inst.maxHp > 0 ? inst.hp / inst.maxHp : 0;
  const pr = expProgress(inst);
  const st = inst.status
    ? `<span class="stat-badge" style="background:${STATUS_COLOR[inst.status]}">${STATUS_KR[inst.status]}</span>` : '';
  return `
    <div class="party-card ${inst.hp <= 0 ? 'fainted' : ''} ${opt.lead ? 'lead' : ''} ${opt.actionable ? 'actionable' : ''}">
      <img class="sprite" src="${spriteURL(inst.dex)}" alt="" width="64" height="64"
           onerror="this.style.opacity=.25">
      <div class="pc-body">
        <div class="pc-top">
          <span class="pc-name">${monName(inst)}</span>
          <span class="pc-lv">Lv.${inst.lv}</span>
          ${st}
        </div>
        <div class="pc-types">${typeChips(sp.types)}</div>
        <div class="bar"><i style="width:${r * 100}%;background:${hpColor(r)}"></i></div>
        <div class="pc-hp"><span>HP ${Math.max(0, inst.hp)} / ${inst.maxHp}</span>
          <span>${sp.ko}${inst.shiny ? ' ✨' : ''}</span></div>
        <div class="bar exp"><i style="width:${pr.ratio * 100}%"></i></div>
      </div>
    </div>`;
}

/* ===== 파티 화면 ===== */

function openParty(opt) {
  opt = opt || {};
  openPanel(opt.title || '포켓몬', (body) => {
    if (!G.party.length) {
      body.innerHTML = '<p class="dim">아직 포켓몬이 없다.</p>';
      return;
    }
    const grid = document.createElement('div');
    grid.className = 'party-grid';
    G.party.forEach((inst, i) => {
      const wrap = document.createElement('div');
      wrap.innerHTML = monCard(inst, { lead: i === 0, actionable: !!opt.onPick });
      const card = wrap.firstElementChild;
      if (opt.onPick) {
        card.style.cursor = 'pointer';
        card.onclick = () => opt.onPick(inst, i);
      } else {
        card.onclick = () => openMonDetail(inst);
      }
      grid.appendChild(card);
    });
    body.appendChild(grid);
  });
}

/* ===== 개체 상세 ===== */

const STAT_LABEL = ['HP', '공격', '방어', '특공', '특방', '스피드'];

function openMonDetail(inst) {
  openPanel(monName(inst) + ' 정보', (body) => {
    const sp = DATA.species[inst.dex];
    const rec = DATA.mon[inst.dex] || {};
    const set = { d: inst.dex, lv: inst.lv, m: inst.moves, n: inst.nature, e: inst.ev, it: inst.item };
    const st = monStats(sp.base, inst.iv, set, inst.lv);
    const pr = expProgress(inst);
    const rows = [
      ['HP', inst.maxHp, inst.iv[0]],
      ['공격', st.atk, inst.iv[1]],
      ['방어', st.def, inst.iv[2]],
      ['특공', st.spa, inst.iv[3]],
      ['특방', st.spd, inst.iv[4]],
      ['스피드', st.spe, inst.iv[5]],
    ];
    body.innerHTML = `
      <div class="detail">
        <div class="detail-head">
          <img class="sprite" src="${spriteURL(inst.dex)}" width="120" height="120" alt=""
               onerror="this.style.opacity=.25">
          <div>
            <h3>${monName(inst)} <small>Lv.${inst.lv}</small></h3>
            <div class="pc-types">${typeChips(sp.types)}</div>
            <p class="dim">전국도감 No.${String(inst.dex).padStart(3, '0')} · ${rec.genus || ''}</p>
            <p class="dim">성격: ${NATURE_KR[inst.nature] || inst.nature} · 특성: ${ABKO[inst.ability] || inst.ability}</p>
            <p class="dim">만난 곳: ${inst.met || '―'} · 친밀도 ${inst.friendship}</p>
            <div class="bar exp"><i style="width:${pr.ratio * 100}%"></i></div>
            <p class="dim">${inst.lv >= MAX_LV ? '최고 레벨' : `다음 레벨까지 ${pr.need - pr.cur}`}</p>
          </div>
        </div>
        <h4>능력치</h4>
        <table class="stat-table">
          ${rows.map(([k, v, iv]) => `
            <tr><th>${k}</th><td>${v}</td>
              <td class="dim">개체값 ${iv}</td>
              <td><div class="bar"><i style="width:${Math.min(100, v / 2)}%;background:${iv >= 30 ? '#f5c84c' : '#5fcf60'}"></i></div></td>
            </tr>`).join('')}
        </table>
        <h4>기술</h4>
        <div class="move-list">
          ${inst.moves.map((k, i) => {
            const mo = DATA.moves[k];
            return `<div class="move-row" style="border-left-color:${TYPE_COLOR[mo.t]}">
              <b>${mo.ko}</b>
              <span class="tb" style="background:${TYPE_COLOR[mo.t]}">${TYPE_KR[mo.t]}</span>
              <span class="dim">${catIco(mo.c)}</span>
              <span class="dim">위력 ${mo.p || '―'} · 명중 ${mo.ac || '―'}</span>
              <span class="dim">PP ${inst.pp[i]}/${maxPpOf(k)}</span>
            </div>`;
          }).join('')}
        </div>
        ${rec.dex ? `<h4>도감 설명</h4><p class="flavor">${rec.dex}</p>` : ''}
      </div>`;
  });
}

/* ===== 기술 교체 ===== */

/**
 * 기술이 4개 꽉 찼을 때 무엇을 잊을지 묻는다.
 * @returns {Promise<number>} 잊을 기술의 인덱스, -1 이면 배우지 않음
 */
function askReplaceMove(inst, newKey) {
  const nm = DATA.moves[newKey];
  return new Promise((resolve) => {
    openPanel(`${monName(inst)}의 기술 교체`, (body) => {
      const info = document.createElement('p');
      info.innerHTML = `${monName(inst)}은(는) <b>${nm.ko}</b>을(를) 배우고 싶어한다.<br>`
        + `하지만 기술은 4개까지만 익힐 수 있다. 어떤 기술을 잊게 할까?`;
      body.appendChild(info);

      const pick = (i) => { closePanel(); resolve(i); };

      const list = document.createElement('div');
      list.className = 'move-list';
      inst.moves.forEach((k, i) => {
        const mo = DATA.moves[k];
        const b = document.createElement('button');
        b.className = 'move-row pickable';
        b.style.borderLeftColor = TYPE_COLOR[mo.t];
        b.innerHTML = `<b>${mo.ko}</b>
          <span class="tb" style="background:${TYPE_COLOR[mo.t]}">${TYPE_KR[mo.t]}</span>
          <span class="dim">${catIco(mo.c)} 위력 ${mo.p || '―'} · PP ${maxPpOf(k)}</span>`;
        b.onclick = () => pick(i);
        list.appendChild(b);
      });
      body.appendChild(list);

      const newRow = document.createElement('div');
      newRow.className = 'move-list new';
      newRow.innerHTML = `<div class="move-row" style="border-left-color:${TYPE_COLOR[nm.t]}">
          <b>${nm.ko}</b> <span class="tb" style="background:${TYPE_COLOR[nm.t]}">${TYPE_KR[nm.t]}</span>
          <span class="dim">${catIco(nm.c)} 위력 ${nm.p || '―'} · PP ${nm.pp}</span>
          <span class="dim">← 새로 배우는 기술</span>
        </div>`;
      body.appendChild(newRow);

      const skip = document.createElement('button');
      skip.className = 'btn-ghost';
      skip.textContent = `${nm.ko}을(를) 배우지 않는다`;
      skip.onclick = () => pick(-1);
      body.appendChild(skip);
    }, { onClose: () => resolve(-1) });
  });
}

/* ===== 가방 ===== */

function openBag(opt) {
  opt = opt || {};
  openPanel('가방', (body) => {
    const items = bagList(opt.kinds);
    if (!items.length) {
      body.innerHTML = '<p class="dim">가방이 비어 있다.</p>';
      return;
    }
    const list = document.createElement('div');
    list.className = 'item-list';
    for (const it of items) {
      const b = document.createElement('button');
      b.className = 'item-row';
      b.innerHTML = `<b>${it.ko}</b> <span class="dim">${it.desc}</span> <span class="count">×${it.n}</span>`;
      b.onclick = () => opt.onPick ? opt.onPick(it) : null;
      if (!opt.onPick) b.disabled = true;
      list.appendChild(b);
    }
    body.appendChild(list);
    const money = document.createElement('p');
    money.className = 'dim';
    money.textContent = `소지금 ${G.money.toLocaleString()}원`;
    body.appendChild(money);
  });
}

/* ===== 도감 ===== */

function openDex() {
  openPanel('포켓몬 도감', (body) => {
    const c = dexCounts();
    const head = document.createElement('p');
    head.className = 'dim';
    head.textContent = `본 포켓몬 ${c.seen} · 잡은 포켓몬 ${c.caught} / 전체 ${c.total}`;
    body.appendChild(head);

    const grid = document.createElement('div');
    grid.className = 'dex-grid';
    const ids = Object.keys(DATA.species).sort((a, b) => +a - +b);
    for (const dex of ids) {
      const seen = G.dexSeen[dex];
      const caught = G.dexCaught[dex];
      const sp = DATA.species[dex];
      const card = document.createElement('div');
      card.className = 'dex-card' + (seen ? '' : ' unknown');
      card.innerHTML = `
        <div class="dex-no">No.${String(dex).padStart(3, '0')}${caught ? ' ●' : ''}</div>
        ${seen ? `<img class="sprite" src="${spriteURL(dex)}" width="72" height="72" alt="" onerror="this.style.opacity=.25">`
                : '<div class="dex-blank">?</div>'}
        <div class="dex-name">${seen ? sp.ko : '???'}</div>
        ${seen ? `<div class="pc-types">${typeChips(sp.types)}</div>` : ''}`;
      if (seen) card.onclick = () => openDexDetail(dex);
      grid.appendChild(card);
    }
    body.appendChild(grid);
  });
}

function openDexDetail(dex) {
  const sp = DATA.species[dex];
  const rec = DATA.mon[dex] || {};
  openPanel(`No.${String(dex).padStart(3, '0')} ${sp.ko}`, (body) => {
    const learn = (rec.learn || []).map(([lv, k]) =>
      `<tr><td>Lv.${lv}</td><td>${DATA.moves[k].ko}</td>
        <td><span class="tb" style="background:${TYPE_COLOR[DATA.moves[k].t]}">${TYPE_KR[DATA.moves[k].t]}</span></td>
        <td class="dim">${catIco(DATA.moves[k].c)} ${DATA.moves[k].p || '―'}</td></tr>`).join('');
    const evo = (rec.evo || []).filter(e => DATA.species[String(e.to)]).map(e =>
      `${DATA.species[String(e.to)].ko}${e.lv ? ` (Lv.${e.lv})` : e.item ? ` (${FIELD_ITEMS[e.item] ? FIELD_ITEMS[e.item].ko : e.item})` : ''}`).join(', ');
    body.innerHTML = `
      <div class="detail">
        <div class="detail-head">
          <img class="sprite" src="${spriteURL(dex)}" width="120" height="120" alt="" onerror="this.style.opacity=.25">
          <div>
            <h3>${sp.ko}</h3>
            <div class="pc-types">${typeChips(sp.types)}</div>
            <p class="dim">${rec.genus || ''} · 키 ${(rec.h || 0) / 10}m · 무게 ${(rec.w || 0) / 10}kg</p>
            <p class="dim">종족값 합계 ${sp.bst} · 포획률 ${rec.catch != null ? rec.catch : '?'}</p>
            ${evo ? `<p class="dim">진화: ${evo}</p>` : '<p class="dim">진화하지 않는다</p>'}
          </div>
        </div>
        ${rec.dex ? `<p class="flavor">${rec.dex}</p>` : ''}
        <h4>종족값</h4>
        <table class="stat-table">
          ${[['HP', sp.base.hp], ['공격', sp.base.atk], ['방어', sp.base.def],
             ['특공', sp.base.spa], ['특방', sp.base.spd], ['스피드', sp.base.spe]]
            .map(([k, v]) => `<tr><th>${k}</th><td>${v}</td>
              <td><div class="bar"><i style="width:${Math.min(100, v / 1.8)}%"></i></div></td></tr>`).join('')}
        </table>
        <h4>레벨업으로 배우는 기술</h4>
        <table class="learn-table">${learn || '<tr><td class="dim">정보 없음</td></tr>'}</table>
      </div>`;
  });
}
