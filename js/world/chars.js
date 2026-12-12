/* ─────────────────────────────────────────────────────────────────────
   인물 — 디자인 기록과 렌더러

   예전에는 모든 사람이 같은 모양에 몸 색만 달랐다. 그래서 누가 누구인지
   구분이 안 됐다. 이제 인물마다 다음을 따로 가진다.

     hair      머리 색
     hairStyle 머리 모양 (short / long / braid / tail / bun / bald / wild / bob)
     top       상의 색
     pants     하의 색
     cloak     망토 색 (없으면 null)
     acc       머리 장식 (none / band / circlet / crown / hood / horn / leaf / cap)
     accColor  장식 색
     build     체격 (1 = 보통, 1.12 = 큼, 0.9 = 작음)

   멀리서도 '머리 색 + 실루엣'만으로 구분되게 하는 것이 목표다.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/** 인물 디자인 표 — 이름(키)로 찾아 쓴다 */
const CHARS = {
  /* ── 주인공 ── */
  player: {
    hair: '#3a2b22', hairStyle: 'short', top: '#3f6fb8', pants: '#2f3550',
    cloak: null, acc: 'band', accColor: '#d4453c', build: 1,
  },

  /* ── 라이벌 ── */
  rival: {
    hair: '#c9c9d4', hairStyle: 'wild', top: '#9c3b3b', pants: '#3a3340',
    cloak: '#b84a4a', acc: 'none', build: 1.02,
  },

  /* ── 현자 ── */
  sage: {
    hair: '#e8e8ef', hairStyle: 'long', top: '#6b6f8a', pants: '#4a4e63',
    cloak: '#8a8fb0', acc: 'circlet', accColor: '#d8c070', build: 0.98,
  },

  /* ── 여덟 수호자 ── */
  guard_grass: {
    hair: '#4e9b48', hairStyle: 'braid', top: '#6ba85c', pants: '#4a5c3a',
    cloak: null, acc: 'leaf', accColor: '#7fc46a', build: 0.96,
  },
  guard_water: {
    hair: '#3f7fc4', hairStyle: 'tail', top: '#2f6fa8', pants: '#24466a',
    cloak: '#4f9fd8', acc: 'band', accColor: '#bfe4f5', build: 1,
  },
  guard_fire: {
    hair: '#c94a2a', hairStyle: 'wild', top: '#8a4a2a', pants: '#4a3020',
    cloak: null, acc: 'band', accColor: '#f0a63c', build: 1.1,
  },
  guard_fight: {
    hair: '#2a2a33', hairStyle: 'bald', top: '#c8603a', pants: '#3a3340',
    cloak: null, acc: 'band', accColor: '#e8e0d0', build: 1.12,
  },
  guard_fairy: {
    hair: '#e89fc4', hairStyle: 'long', top: '#f0c4dc', pants: '#b07fa0',
    cloak: '#f5d9e8', acc: 'crown', accColor: '#f5e07a', build: 0.92,
  },
  guard_rock: {
    hair: '#6b5440', hairStyle: 'short', top: '#8d8575', pants: '#4a4238',
    cloak: null, acc: 'horn', accColor: '#b5a890', build: 1.14,
  },
  guard_dark: {
    hair: '#1f1f28', hairStyle: 'bob', top: '#2a2a38', pants: '#1c1c24',
    cloak: '#3a2a4a', acc: 'hood', accColor: '#2a2030', build: 0.98,
  },
  // 보라 머리 — 용의 수호자
  guard_dragon: {
    hair: '#8a5fc9', hairStyle: 'wild', top: '#4a3a7a', pants: '#2e2742',
    cloak: '#6f4fb0', acc: 'horn', accColor: '#c9a84f', build: 1.08,
  },

  /* ── 적대 ── */
  lord: {
    hair: '#e0c86a', hairStyle: 'long', top: '#241f33', pants: '#1a1722',
    cloak: '#1a1626', acc: 'crown', accColor: '#d8b84a', build: 1.06,
  },
  retainer: {
    hair: '#4a4458', hairStyle: 'bun', top: '#39334a', pants: '#262232',
    cloak: null, acc: 'none', build: 0.96,
  },

  /* ── 마을 사람 (역할별 기본형) ── */
  villager:  { hair: '#4a3528', hairStyle: 'short', top: '#7f8f5f', pants: '#4a4a3a', cloak: null, acc: 'none', build: 1 },
  elder:     { hair: '#d8d8e0', hairStyle: 'long', top: '#8a7f6f', pants: '#5a5244', cloak: null, acc: 'none', build: 0.9 },
  kid:       { hair: '#5a3f2a', hairStyle: 'bob', top: '#c9a84f', pants: '#5f5a4a', cloak: null, acc: 'none', build: 0.78 },
  healer:    { hair: '#e8a8c0', hairStyle: 'bun', top: '#f0f0f5', pants: '#d8c4cc', cloak: null, acc: 'band', accColor: '#e05f7f', build: 0.96 },
  trader:    { hair: '#3a3028', hairStyle: 'short', top: '#4f7fa8', pants: '#3a4450', cloak: null, acc: 'cap', accColor: '#2f5f80', build: 1.02 },
  hunter:    { hair: '#4a3a2a', hairStyle: 'tail', top: '#6f5f3f', pants: '#4a4030', cloak: '#8a7a5a', acc: 'none', build: 1.02 },
  warrior:   { hair: '#2e2a35', hairStyle: 'short', top: '#9f6f4f', pants: '#4a3f33', cloak: null, acc: 'horn', accColor: '#8a7f6a', build: 1.08 },
  miner:     { hair: '#3a3028', hairStyle: 'short', top: '#8a6f4f', pants: '#4a4038', cloak: null, acc: 'cap', accColor: '#c9a84f', build: 1.04 },
  priestess: { hair: '#e8e0f0', hairStyle: 'long', top: '#d8d0e8', pants: '#a89fc0', cloak: '#efe8f8', acc: 'circlet', accColor: '#c9a84f', build: 0.94 },
};

function charOf(key) {
  return CHARS[key] || CHARS.villager;
}

/* ===== 렌더 ===== */

/**
 * 인물 하나를 그린다.
 * @param ctx  캔버스 컨텍스트
 * @param sx,sy 타일 좌상단 화면 좌표
 * @param dir  'up'|'down'|'left'|'right'
 * @param key  CHARS 의 키 (또는 디자인 객체)
 * @param opts {walking, frame, bob}
 */
function drawChar(ctx, sx, sy, dir, key, opts) {
  opts = opts || {};
  const d = typeof key === 'string' ? charOf(key) : (key || CHARS.villager);
  const s = d.build || 1;
  const cx = sx + TILE / 2;
  const by = sy + TILE - 3 - (opts.bob || 0);

  const step = opts.walking ? (Math.floor((opts.frame || 0) / 5) % 2 ? 1 : -1) : 0;

  const H = 30 * s;              // 전체 키
  const headR = 7.2 * s;
  const headY = by - H + headR;
  const bodyTop = headY + headR * 0.75;
  const bodyBot = by - 9 * s;

  // 그림자
  ctx.fillStyle = 'rgba(0,0,0,.26)';
  ctx.beginPath();
  ctx.ellipse(cx, by + 1, 10 * s, 3.6 * s, 0, 0, 7);
  ctx.fill();

  // 망토 (몸 뒤)
  if (d.cloak) {
    ctx.fillStyle = d.cloak;
    ctx.beginPath();
    const w = 11 * s;
    ctx.moveTo(cx - w * 0.75, bodyTop);
    ctx.quadraticCurveTo(cx - w, bodyBot + 6 * s, cx - w * 0.5, by - 2);
    ctx.lineTo(cx + w * 0.5, by - 2);
    ctx.quadraticCurveTo(cx + w, bodyBot + 6 * s, cx + w * 0.75, bodyTop);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(0,0,0,.18)';
    ctx.fillRect(cx - w * 0.75, bodyTop, w * 1.5, 2);
  }

  // 다리
  ctx.fillStyle = d.pants || '#3b4252';
  ctx.fillRect(cx - 5.4 * s, bodyBot, 4 * s, 9 * s + step);
  ctx.fillRect(cx + 1.4 * s, bodyBot, 4 * s, 9 * s - step);

  // 몸통
  ctx.fillStyle = d.top || '#888';
  roundRect(ctx, cx - 7.6 * s, bodyTop, 15.2 * s, bodyBot - bodyTop + 1, 4 * s);
  ctx.fill();
  // 옷 그늘
  ctx.fillStyle = 'rgba(0,0,0,.12)';
  ctx.fillRect(cx - 7.6 * s, bodyBot - 3 * s, 15.2 * s, 3 * s);

  // 팔
  ctx.fillStyle = d.top || '#888';
  const armY = bodyTop + 2 * s;
  const armH = 8.5 * s;
  if (dir === 'left') {
    ctx.fillRect(cx - 10.6 * s, armY, 3.6 * s, armH);
  } else if (dir === 'right') {
    ctx.fillRect(cx + 7 * s, armY, 3.6 * s, armH);
  } else {
    ctx.fillRect(cx - 10.4 * s, armY, 3.2 * s, armH);
    ctx.fillRect(cx + 7.2 * s, armY, 3.2 * s, armH);
  }

  // 머리
  ctx.fillStyle = '#f0c9a0';
  ctx.beginPath();
  ctx.arc(cx, headY, headR, 0, 7);
  ctx.fill();

  drawHair(ctx, cx, headY, headR, dir, d, s);
  drawFace(ctx, cx, headY, headR, dir, s);
  drawAcc(ctx, cx, headY, headR, dir, d, s);
}

/** 머리 모양 */
function drawHair(ctx, cx, hy, r, dir, d, s) {
  const c = d.hair || '#4a3528';
  ctx.fillStyle = c;

  const style = d.hairStyle || 'short';
  if (style === 'bald') {
    // 민머리 — 뒤통수만 살짝
    ctx.beginPath();
    ctx.arc(cx, hy - r * 0.15, r * 0.92, Math.PI * 1.08, Math.PI * 1.92);
    ctx.fill();
    return;
  }

  // 긴 머리 / 땋은 머리 / 묶은 머리는 머리 뒤로 흘러내린다
  if (style === 'long') {
    ctx.beginPath();
    roundRect(ctx, cx - r * 1.02, hy - r * 0.4, r * 2.04, r * 2.5, r * 0.6);
    ctx.fill();
  } else if (style === 'braid') {
    ctx.beginPath();
    roundRect(ctx, cx - r * 0.95, hy - r * 0.3, r * 1.9, r * 1.5, r * 0.5);
    ctx.fill();
    // 땋은 가닥
    const bx = dir === 'left' ? cx + r * 0.7 : cx - r * 0.7;
    for (let i = 0; i < 3; i++) {
      ctx.beginPath();
      ctx.arc(bx, hy + r * (0.9 + i * 0.55), r * 0.34, 0, 7);
      ctx.fill();
    }
  } else if (style === 'tail') {
    ctx.beginPath();
    roundRect(ctx, cx - r * 0.95, hy - r * 0.3, r * 1.9, r * 1.1, r * 0.5);
    ctx.fill();
    const tx = dir === 'left' ? cx + r * 0.85 : cx - r * 0.85;
    ctx.beginPath();
    ctx.ellipse(tx, hy + r * 0.9, r * 0.42, r * 0.95, 0, 0, 7);
    ctx.fill();
  } else if (style === 'bun') {
    ctx.beginPath();
    ctx.arc(cx, hy - r * 1.05, r * 0.52, 0, 7);
    ctx.fill();
  }

  // 윗머리 (공통)
  ctx.fillStyle = c;
  ctx.beginPath();
  ctx.arc(cx, hy - r * 0.12, r * 1.02, Math.PI, 0);
  ctx.fill();

  if (style === 'wild') {
    // 뻗친 머리 — 실루엣으로 구분된다
    for (const [ox, oy, rr] of [[-1, -0.55, 0.42], [-0.1, -0.85, 0.46], [0.9, -0.5, 0.4]]) {
      ctx.beginPath();
      ctx.arc(cx + ox * r, hy + oy * r, rr * r, 0, 7);
      ctx.fill();
    }
  } else if (style === 'bob') {
    ctx.beginPath();
    roundRect(ctx, cx - r * 1.04, hy - r * 0.6, r * 2.08, r * 1.35, r * 0.55);
    ctx.fill();
  }

  // 앞머리 (뒤를 볼 때는 없음)
  if (dir !== 'up') {
    ctx.fillRect(cx - r * 1.0, hy - r * 0.42, r * 2.0, r * 0.42);
  }
}

/** 얼굴 */
function drawFace(ctx, cx, hy, r, dir, s) {
  if (dir === 'up') return;
  ctx.fillStyle = '#2a2a33';
  const ey = hy + r * 0.08;
  const w = 1.9 * s, h = 2.4 * s;
  if (dir === 'down') {
    ctx.fillRect(cx - r * 0.5 - w / 2, ey, w, h);
    ctx.fillRect(cx + r * 0.5 - w / 2, ey, w, h);
  } else {
    const ex = dir === 'left' ? cx - r * 0.42 : cx + r * 0.42;
    ctx.fillRect(ex - w / 2, ey, w, h);
  }
}

/** 머리 장식 */
function drawAcc(ctx, cx, hy, r, dir, d, s) {
  const acc = d.acc || 'none';
  if (acc === 'none') return;
  const col = d.accColor || '#d8c070';
  ctx.fillStyle = col;

  switch (acc) {
    case 'band':
      ctx.fillRect(cx - r * 1.02, hy - r * 0.52, r * 2.04, r * 0.3);
      break;
    case 'circlet':
      ctx.fillRect(cx - r * 1.02, hy - r * 0.5, r * 2.04, r * 0.22);
      ctx.beginPath();
      ctx.arc(cx, hy - r * 0.62, r * 0.22, 0, 7);
      ctx.fill();
      break;
    case 'crown':
      ctx.beginPath();
      ctx.moveTo(cx - r * 0.95, hy - r * 0.45);
      ctx.lineTo(cx - r * 0.95, hy - r * 0.95);
      ctx.lineTo(cx - r * 0.45, hy - r * 0.6);
      ctx.lineTo(cx, hy - r * 1.15);
      ctx.lineTo(cx + r * 0.45, hy - r * 0.6);
      ctx.lineTo(cx + r * 0.95, hy - r * 0.95);
      ctx.lineTo(cx + r * 0.95, hy - r * 0.45);
      ctx.closePath();
      ctx.fill();
      break;
    case 'hood': {
      ctx.fillStyle = col;
      ctx.beginPath();
      ctx.arc(cx, hy - r * 0.1, r * 1.22, Math.PI * 0.92, Math.PI * 2.08);
      ctx.fill();
      // 얼굴을 덮는 그늘
      ctx.fillStyle = 'rgba(0,0,0,.3)';
      ctx.beginPath();
      ctx.arc(cx, hy, r * 0.95, Math.PI, 0);
      ctx.fill();
      break;
    }
    case 'horn':
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.moveTo(cx + sgn * r * 0.75, hy - r * 0.45);
        ctx.quadraticCurveTo(cx + sgn * r * 1.5, hy - r * 1.0,
                             cx + sgn * r * 1.12, hy - r * 1.35);
        ctx.quadraticCurveTo(cx + sgn * r * 1.0, hy - r * 0.8,
                             cx + sgn * r * 0.5, hy - r * 0.5);
        ctx.closePath();
        ctx.fill();
      }
      break;
    case 'leaf':
      for (const sgn of [-1, 1]) {
        ctx.beginPath();
        ctx.ellipse(cx + sgn * r * 0.85, hy - r * 0.8, r * 0.5, r * 0.26,
                    sgn * -0.6, 0, 7);
        ctx.fill();
      }
      break;
    case 'cap':
      ctx.beginPath();
      ctx.arc(cx, hy - r * 0.3, r * 1.04, Math.PI, 0);
      ctx.fill();
      if (dir !== 'up') {
        const px = dir === 'left' ? -1 : dir === 'right' ? 1 : 0;
        ctx.fillRect(cx + (px === 0 ? -r * 1.1 : px > 0 ? r * 0.6 : -r * 1.7),
                     hy - r * 0.34, px === 0 ? r * 2.2 : r * 1.1, r * 0.26);
      }
      break;
    default:
      break;
  }
}
