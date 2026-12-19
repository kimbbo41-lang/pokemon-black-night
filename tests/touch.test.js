/* 터치 조작 — 실제 화면에 손가락 사건을 흘려 넣어 본다 */
(async () => {
  const R = { pass: 0, fail: [], err: null, log: [] };
  const ok = (cond, label) => { if (cond) R.pass++; else R.fail.push(label); };

  try {
    // 손가락 사건을 만든다. Touch 생성자가 없는 환경을 대비해 평범한 객체로도 보낸다.
    const mkTouch = (target, id, x, y) => {
      try { return new Touch({ identifier: id, target, clientX: x, clientY: y }); }
      catch (e) { return { identifier: id, target, clientX: x, clientY: y }; }
    };
    const fire = (el, type, touches) => {
      let ev;
      try {
        ev = new TouchEvent(type, {
          bubbles: true, cancelable: true,
          touches: type === 'touchend' ? [] : touches,
          targetTouches: type === 'touchend' ? [] : touches,
          changedTouches: touches,
        });
      } catch (e) {
        ev = new Event(type, { bubbles: true, cancelable: true });
        Object.defineProperty(ev, 'touches', { value: type === 'touchend' ? [] : touches });
        Object.defineProperty(ev, 'changedTouches', { value: touches });
      }
      el.dispatchEvent(ev);
      return ev;
    };

    /* ── 새 게임을 시작해 필드까지 간다 ── */
    // 게임이 제 부팅을 마칠 때까지 기다린다 (마지막에 title 로 되돌리므로)
    for (let i = 0; i < 80 && !(window.DATA && DATA.species && document.body.dataset.screen); i++) {
      await new Promise(r => setTimeout(r, 50));
    }
    await new Promise(r => setTimeout(r, 200));

    // 이름 입력·스타터 고르기를 거치지 않고 바로 필드로 떨굴다
    G.playerName = '시험';
    G.party = [createMon(813, 5)];
    showScreen('world');
    startWorld();
    enterMap('firstroad', 20, 10, 'down');
    await new Promise(r => setTimeout(r, 200));
    ok(currentScreen() === 'world', '필드 화면이 아니다: ' + currentScreen());

    const pad = document.getElementById('dpad');
    ok(!!pad, '방향판이 없다');
    // 숨어 있으면 크기가 0 이라 좌표 계산이 안 된다. 손가락 기기처럼 켜 둔다.
    document.getElementById('touch').classList.remove('hidden');
    await new Promise(r => setTimeout(r, 60));
    const r0 = pad.getBoundingClientRect();
    ok(r0.width > 60, '방향판 크기가 이상하다: ' + r0.width);

    const cx = r0.left + r0.width / 2, cy = r0.top + r0.height / 2;
    const held = () => Object.keys(W.held).sort().join(',');

    /* ── 1. 엄지를 댄 곳이 중립이 된다 ── */
    // 한가운데가 아니라 왼쪽 위에 대고, 거기서 오른쪽으로 민다.
    const ax = cx - 30, ay = cy - 20;
    fire(pad, 'touchstart', [mkTouch(pad, 1, ax, ay)]);
    ok(held() === '', '손가락을 대기만 했는데 방향이 눌렸다: ' + held());
    fire(pad, 'touchmove', [mkTouch(pad, 1, ax + 40, ay)]);
    ok(held() === 'right', '중립에서 오른쪽으로 밀었는데: ' + held());
    R.log.push('중립 기준 이동: ' + held());

    /* ── 2. 다른 손가락이 끼어들어도 방향이 흔들리지 않는다 ── */
    const btnA = document.getElementById('btn-a');
    const rb = btnA.getBoundingClientRect();
    fire(btnA, 'touchstart', [mkTouch(btnA, 2, rb.left + 10, rb.top + 10)]);
    ok(held() === 'right', 'A 를 누르자 방향이 바뀌었다: ' + held());
    R.log.push('A 를 같이 눌러도: ' + held());

    /* ── 3. 떼면 멈춘다 (내 손가락만) ── */
    fire(pad, 'touchend', [mkTouch(pad, 2, 0, 0)]);   // 남의 손가락을 떼는 사건
    ok(held() === 'right', '다른 손가락을 떼자 방향이 풀렸다: ' + held());
    fire(pad, 'touchend', [mkTouch(pad, 1, ax + 40, ay)]);
    ok(held() === '', '손가락을 뗐는데 방향이 남아 있다: ' + held());

    /* ── 4. 죽은 구간 ── */
    fire(pad, 'touchstart', [mkTouch(pad, 3, cx, cy)]);
    fire(pad, 'touchmove', [mkTouch(pad, 3, cx + 10, cy)]);
    ok(held() === '', '10px 밀었는데 움직였다: ' + held());
    fire(pad, 'touchmove', [mkTouch(pad, 3, cx, cy + 40)]);
    ok(held() === 'down', '아래로 밀었는데: ' + held());

    /* ── 5. 대각선 ── */
    fire(pad, 'touchmove', [mkTouch(pad, 3, cx + 34, cy + 34)]);
    ok(held() === 'down,right', '비스듬히 밀었는데: ' + held());
    R.log.push('대각선: ' + held());
    fire(pad, 'touchend', [mkTouch(pad, 3, cx, cy)]);

    /* ── 6. 손가락 → 걸음으로 이어지는가 ──
       헤드리스에서는 requestAnimationFrame 이 돌지 않아 세계 루프가
       티거지 않는다. 그래서 루프가 할 일을 직접 한 번 불러 본다. */
    const y0 = G.y;
    fire(pad, 'touchstart', [mkTouch(pad, 4, cx, cy)]);
    fire(pad, 'touchmove', [mkTouch(pad, 4, cx, cy + 40)]);
    const want = wantDir();
    ok(want && want.primary === 'down', '가려는 방향이 아래가 아니다: ' + JSON.stringify(want));
    tryWalk(want, performance.now());
    ok(W.moving && W.moving.toY === y0 + 1 && W.moving.toX === G.x,
       '한 칸 아래로 가지 않는다: ' + JSON.stringify(W.moving));
    R.log.push(`걸음: (${G.x},${y0}) → (${W.moving.toX},${W.moving.toY})`);
    W.moving = null;
    fire(pad, 'touchend', [mkTouch(pad, 4, cx, cy + 40)]);

    /* ── 7. 단추가 두 번 들어가지 않는가 ── */
    let n = 0;
    const spy = () => n++;
    pushInput(spy);
    fire(btnA, 'touchstart', [mkTouch(btnA, 5, rb.left + 10, rb.top + 10)]);
    btnA.click();                       // 터치 뒤에 따라붙는 click
    ok(n === 1, `A 한 번에 입력이 ${n}번 들어갔다`);
    R.log.push('A 한 번 → 입력 ' + n + '번');
    popInput(spy);

  } catch (e) {
    R.err = (e && e.stack) || String(e);
  }
  window.__RES = R;
  const pre = document.createElement('pre');
  pre.id = 'RES';
  pre.textContent = 'RESULT ' + JSON.stringify(R);
  document.body.appendChild(pre);
})();
