/* 화면 맞춤 — 휴대폰 크기마다 게임판이 화면 안에 들어오는가 */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (cond, label) => { if (cond) R.pass++; else R.fail.push(label); };

  try {
    for (let i = 0; i < 80 && !(window.DATA && DATA.species && document.body.dataset.screen); i++) {
      await new Promise(r => setTimeout(r, 50));
    }
    showScreen('world');
    startWorld();

    // 진짜 창 크기는 헤드리스에서 바꿀 수 없으므로, 재는 값만 갈아 끼운다.
    const stub = (w, h) => {
      Object.defineProperty(window, 'innerWidth', { value: w, configurable: true });
      Object.defineProperty(window, 'innerHeight', { value: h, configurable: true });
      window.matchMedia = (q) => ({
        matches: /landscape/.test(q) ? w > h && h <= 560 : false,
        addEventListener() {}, removeEventListener() {},
      });
    };

    const CASES = [
      ['아이폰 SE 세로', 375, 667], ['아이폰 14 세로', 390, 844],
      ['갤럭시 세로', 412, 915], ['아이폰 14 가로', 844, 390],
      ['아이폰 SE 가로', 667, 375], ['작은 폰 가로', 568, 320],
      ['태블릿 세로', 820, 1180], ['노트북', 1440, 900],
    ];

    for (const [name, w, h] of CASES) {
      stub(w, h);
      sizeCanvas();
      // CSS 가 실제로 줄여 주는 폭은 창 폭을 넘을 수 없다
      const boxW = Math.min(parseInt(W.canvas.style.maxWidth, 10), w - 20);
      const boxH = Math.round(boxW * VIEW_H / VIEW_W);
      const fits = boxW <= w && boxH + W.reserve <= h;
      ok(fits, `${name} (${w}x${h}): 판 ${boxW}x${boxH} + 여백 ${W.reserve} 가 안 들어간다`);
      R.log.push(`${name.padEnd(12)} ${w}x${h} → ${VIEW_W}x${VIEW_H}칸 · 판 ${boxW}x${boxH}`
        + ` · 남는 세로 ${h - boxH - W.reserve}` + (w > h && h <= 560 ? ' · 조작부 겹침' : ''));
      // 보이는 칸이 너무 적으면 게임이 안 된다
      ok(VIEW_W >= 8 && VIEW_H >= 7, `${name}: 보이는 칸이 너무 적다 ${VIEW_W}x${VIEW_H}`);
    }

    // 진짜 창에서 가로로 넘치지 않는가 (양쪽 모두)
    for (const over of [false, true]) {
      document.body.classList.toggle('overlay-pad', over);
      delete window.innerWidth; delete window.innerHeight;
      await new Promise(r => setTimeout(r, 80));
      const d = document.documentElement;
      ok(d.scrollWidth <= d.clientWidth + 1,
         `${over ? '조작부 겹침' : '기본'}에서 가로로 넘친다: ${d.scrollWidth} > ${d.clientWidth}`);
      R.log.push(`${over ? '겹침' : '기본'} 말아놓은 폭 ${d.scrollWidth} / 화면 ${d.clientWidth}`);
    }
    document.body.classList.remove('overlay-pad');

    // 가로일 때 조작부를 올리는 표시가 붙는가
    stub(844, 390); sizeCanvas();
    ok(document.body.classList.contains('overlay-pad'), '가로인데 overlay-pad 가 안 붙었다');
    stub(390, 844); sizeCanvas();
    ok(!document.body.classList.contains('overlay-pad'), '세로인데 overlay-pad 가 붙어 있다');

  } catch (e) {
    R.err = (e && e.stack) || String(e);
  }
  window.__RES = R;
  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
