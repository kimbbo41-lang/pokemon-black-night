/* ─────────────────────────────────────────────────────────────────────
   맵 — 검은 밤의 시대의 가라르

   맵은 js/world/mapgen.js 의 genMap 이 찍어낸다. 손으로 격자를 그리면
   땅이 좁아지기 때문이다. 아래 명세는 '어디에 무엇이 있는가'만 적고,
   실제 지형은 생성기가 시드를 고정해 만든다 (언제나 같은 땅이 나온다).

   연결(출구)은 맵 크기에서 자동으로 계산한다. 좌표를 손으로 적으면
   한 칸씩 어긋나기 때문이다. SIZE 와 link() 를 보라.
   ───────────────────────────────────────────────────────────────────── */
'use strict';

/* ===== 크기 ===== */
// 마을은 넓게, 길은 길게. 화면(22×14)보다 훨씬 커서 실제로 '돌아다니는' 느낌이 난다.
const SIZE = {
  halon:      [46, 34],
  firstroad:  [40, 52],
  brush:      [52, 38],
  weald:      [46, 40],
  weald2:     [44, 36],
  roughway:   [42, 50],
  wilds:      [64, 48],
  forge:      [54, 40],
  stoneway:   [42, 46],
  deepmine:   [48, 36],
  deepmine2:  [50, 38],
  barleyway:  [42, 48],
  earhill:    [48, 36],
  riverway:   [42, 46],
  bend:       [48, 36],
  cliffway:   [42, 48],
  cliff:      [48, 36],
  lampway:    [42, 44],
  glowwood:   [46, 40],
  lamptown:   [46, 34],
  snowway:    [42, 46],
  snowtown:   [50, 38],
  shadeway:   [42, 46],
  shade:      [46, 34],
  dragonkeep: [54, 40],
  kingsway:   [42, 50],
  capital:    [56, 40],
  abyss:      [44, 36],
};

const EXITS = {};   // mapId → [{x,y,to,tx,ty,dir}]

function sideExit(id, side) {
  const [w, h] = SIZE[id];
  if (side === 'north') return { x: w >> 1, y: 0, dir: 'up' };
  if (side === 'south') return { x: w >> 1, y: h - 1, dir: 'down' };
  if (side === 'west') return { x: 0, y: h >> 1, dir: 'left' };
  return { x: w - 1, y: h >> 1, dir: 'right' };
}

const OPPOSITE = { north: 'south', south: 'north', west: 'east', east: 'west' };

/** 두 맵을 서로 잇는다. 양쪽 출구 좌표를 알아서 맞춘다. */
function link(a, side, b) {
  const ea = sideExit(a, side);
  const eb = sideExit(b, OPPOSITE[side]);
  (EXITS[a] = EXITS[a] || []).push({ ...ea, to: b, tx: eb.x, ty: eb.y });
  (EXITS[b] = EXITS[b] || []).push({ ...eb, to: a, tx: ea.x, ty: ea.y });
}

// 할론 들녘 → … → 왕도 로 이어지는 한 줄기 길
link('halon', 'north', 'firstroad');
link('firstroad', 'north', 'brush');
link('brush', 'west', 'weald');
link('brush', 'north', 'roughway');
link('roughway', 'north', 'wilds');
link('wilds', 'north', 'forge');
link('forge', 'north', 'stoneway');
link('stoneway', 'east', 'deepmine');
link('deepmine', 'north', 'barleyway');
link('deepmine', 'south', 'deepmine2');   // 아래층 (증표 3 필요)
link('weald', 'north', 'weald2');         // 숲 안쪽 (증표 5 필요)
link('barleyway', 'north', 'earhill');
link('earhill', 'north', 'riverway');
link('riverway', 'north', 'bend');
link('bend', 'north', 'cliffway');
link('cliffway', 'north', 'cliff');
link('cliff', 'north', 'lampway');
link('lampway', 'north', 'glowwood');
link('glowwood', 'north', 'lamptown');
link('lamptown', 'east', 'snowway');
link('snowway', 'north', 'snowtown');
link('snowtown', 'north', 'shadeway');
link('shadeway', 'east', 'shade');
link('shade', 'east', 'dragonkeep');
link('dragonkeep', 'north', 'kingsway');
link('kingsway', 'north', 'capital');
link('dragonkeep', 'west', 'abyss');

/** 문 좌표 (생성기 규칙과 같다) */
function doorOf(b) {
  return [b.x + (b.door != null ? b.door : Math.floor(b.w / 2)), b.y + b.h - 1];
}

const MAPS = {};

/* ═══════════ 마을 공통 시설 ═══════════ */

/** 치유의 집 — 훗날의 포켓몬 센터 */
function healHouse(id, backTo, bx, by) {
  MAPS[id] = genRoom({
    name: '치유의 집', w: 15, h: 11, doorX: 7,
    back: { to: backTo, tx: bx, ty: by },
    props: [
      { x: 2, y: 2, t: 'c' }, { x: 3, y: 2, t: 'c' }, { x: 4, y: 2, t: 'c' },
      { x: 11, y: 2, t: 'T' }, { x: 12, y: 2, t: 'T' },
      { x: 2, y: 7, t: 'b' }, { x: 3, y: 7, t: 'b' },
    ],
    npcs: [{ x: 3, y: 3, dir: 'down', char: 'healer', script: 'healer' }],
    signs: [{ x: 11, y: 2, text: ['약초와 붕대가 가지런히 놓여 있다.'] }],
  });
}

/** 장터 — 훗날의 프렌들리 숍 */
function market(id, backTo, bx, by, stock) {
  MAPS[id] = genRoom({
    name: '장터', w: 15, h: 10, doorX: 7,
    back: { to: backTo, tx: bx, ty: by },
    props: [{ x: 2, y: 2, t: 'c' }, { x: 3, y: 2, t: 'c' }, { x: 4, y: 2, t: 'c' }, { x: 5, y: 2, t: 'c' }],
    npcs: [{ x: 3, y: 3, dir: 'down', char: 'trader', script: 'trader' }],
    stock,
  });
}

/** 수호자의 뜰 — 훗날의 체육관 */
function guardianHall(id, gymId, backTo, bx, by) {
  const gym = gymById(gymId);
  MAPS[id] = genRoom({
    name: `${PLACES[gym.place].ko} · 수호자의 뜰`,
    w: 19, h: 17, doorX: 9,
    back: { to: backTo, tx: bx, ty: by },
    gym: gymId,
    props: [
      { x: 3, y: 4, t: 'R' }, { x: 4, y: 4, t: 'R' }, { x: 14, y: 4, t: 'R' }, { x: 15, y: 4, t: 'R' },
      { x: 3, y: 11, t: 'R' }, { x: 4, y: 11, t: 'R' }, { x: 14, y: 11, t: 'R' }, { x: 15, y: 11, t: 'R' },
      { x: 9, y: 7, t: 'R' }, { x: 10, y: 7, t: 'R' },
      { x: 2, y: 2, t: 'S' },
    ],
    npcs: [
      { x: 9, y: 2, dir: 'down', char: gym.char, script: 'guardian',
        when: () => !hasBadge(gymId) },
      { x: 5, y: 7, dir: 'right', char: 'warrior', script: 'guard_trainer_a',
        when: () => !flag('gymA_' + gymId) },
      { x: 14, y: 10, dir: 'left', char: 'hunter', script: 'guard_trainer_b',
        when: () => !flag('gymB_' + gymId) },
    ],
    signs: [
      { x: 2, y: 2, text: [`『${PLACES[gym.place].ko}의 수호자 — ${gym.leader}』<br>「${gym.quote}」`] },
    ],
  });
}

/** 민가 */
function house(id, name, backTo, bx, by, npcs) {
  MAPS[id] = genRoom({
    name, w: 13, h: 10, doorX: 6,
    back: { to: backTo, tx: bx, ty: by },
    props: [{ x: 2, y: 2, t: 'T' }, { x: 3, y: 2, t: 'T' }, { x: 10, y: 2, t: 'b' }],
    npcs: npcs || [],
  });
}

/* ═══════════ 할론 들녘 ═══════════ */

MAPS.home_room = genRoom({
  name: '내 방', w: 13, h: 10, doorX: 6,
  back: { to: 'home_1f', tx: 10, ty: 2 },
  props: [{ x: 2, y: 2, t: 'b' }, { x: 10, y: 2, t: 'T' }, { x: 6, y: 5, t: 'T' }],
  signs: [
    { x: 2, y: 2, text: ['짚을 채운 침상. 아직 온기가 남아 있다.'] },
    { x: 10, y: 2, text: ['아버지가 남긴 낡은 지도.<br>북쪽 끝에 뭔가 적혀 있지만 글씨가 바랬다.'] },
  ],
});

MAPS.home_1f = genRoom({
  name: '우리 집', w: 15, h: 11, doorX: 7,
  back: { to: 'halon', tx: 0, ty: 0 },      // 아래에서 실제 좌표로 고친다
  props: [{ x: 2, y: 3, t: 'T' }, { x: 3, y: 3, t: 'T' }, { x: 10, y: 2, t: 'D' }],
  npcs: [{ x: 4, y: 6, dir: 'down', char: 'elder', script: 'mother' }],
});
// 2층으로 올라가는 문
MAPS.home_1f.warps.push({ x: 10, y: 2, to: 'home_room', tx: 6, ty: 8, dir: 'up' });

{
  const huts = [
    { x: 8, y: 13, w: 8, h: 6, door: 3, warp: { to: 'home_1f', tx: 7, ty: 10 } },
    { x: 28, y: 13, w: 8, h: 6, door: 4, warp: { to: 'rival_home', tx: 6, ty: 9 } },
    { x: 18, y: 24, w: 9, h: 5, door: 4, warp: { to: 'halon_barn', tx: 6, ty: 9 } },
  ];
  MAPS.halon = genMap({
    place: 'halon', ...{ w: SIZE.halon[0], h: SIZE.halon[1] }, seed: 11,
    terrain: [
      { t: 'forest', x: 1, y: 1, w: 44, h: 4 },
      { t: 'tall', x: 4, y: 26, w: 12, h: 6 },
      { t: 'tall', x: 30, y: 25, w: 12, h: 7 },
      { t: 'water', x: 36, y: 6, w: 8, h: 6 },
    ],
    roads: [
      [[23, 1], [23, 32]],
      [[11, 20], [34, 20]],
      [[22, 29], [22, 29]],
    ],
    huts,
    props: [
      { t: 'sign', x: 20, y: 21, text: [`『${PLACES.halon.ko}』<br>${PLACES.halon.note}.<br>북쪽으로 가면 첫 길.`] },
    ],
    npcs: [
      { x: 25, y: 22, dir: 'down', char: 'kid', script: 'town_kid' },
      { x: 23, y: 6, dir: 'down', char: 'sage', script: 'halon_guard',
        when: () => !flag('gotStarter') },
    ],
    encounterRate: 0.07,
    encounters: [{ dex: 831, lv: [2, 3], w: 5 }, { dex: 819, lv: [2, 3], w: 4 }],
    exits: EXITS.halon,
  });
  const [hdx, hdy] = doorOf(huts[0]);
  MAPS.home_1f.warps[0].tx = hdx;
  MAPS.home_1f.warps[0].ty = hdy + 1;
  const [rdx, rdy] = doorOf(huts[1]);
  house('rival_home', `${CAST.rival.ko}의 집`, 'halon', rdx, rdy + 1,
    [{ x: 4, y: 5, dir: 'down', char: 'villager', script: 'rival_mom' }]);
  const [bdx, bdy] = doorOf(huts[2]);
  house('halon_barn', '양 우리', 'halon', bdx, bdy + 1,
    [{ x: 4, y: 5, dir: 'down', char: 'villager', script: 'shepherd' }]);
}

/* ═══════════ 첫 길 ═══════════ */

MAPS.firstroad = genMap({
  place: 'firstroad', w: SIZE.firstroad[0], h: SIZE.firstroad[1], seed: 21,
  terrain: [
    { t: 'tall', x: 4, y: 6, w: 12, h: 9 },
    { t: 'tall', x: 24, y: 10, w: 12, h: 8 },
    { t: 'rock', x: 5, y: 22, w: 8, h: 6 },
    { t: 'tall', x: 22, y: 26, w: 14, h: 10 },
    { t: 'water', x: 4, y: 38, w: 12, h: 8 },
    { t: 'tall', x: 24, y: 40, w: 12, h: 7 },
  ],
  roads: [[[20,12],[6,12]], [[30,28],[36,28]], [[20, 1], [20, 20]], [[20, 20], [30, 20]], [[30, 20], [30, 34]], [[30, 34], [20, 34]], [[20, 34], [20, 50]]],
  props: [{ t: 'sign', x: 18, y: 33, text: [`『${PLACES.firstroad.ko}』<br>↑ ${PLACES.brush.ko}  ↓ ${PLACES.halon.ko}`] }],
  items: [
    { x: 6, y: 12, id: 'potion', n: 2, flag: 'fr_s1' },
    { x: 36, y: 28, id: 'great', n: 3, flag: 'fr_s2' },{ x: 8, y: 20, id: 'potion', n: 1, flag: 'fr_potion' }],
  npcs: [
    { x: 19, y: 8, dir: 'right', char: 'hunter', script: 'road_trainer',
      flag: 'firstroad_t0', when: () => !flag('firstroad_t0'),
      hello: '사냥꾼 도람: 「이 길은 내가 지킨다!」',
      trainer: { cls: '사냥꾼', name: '도람', icon: '🏹', prize: 240,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 831, lv: 5 }, { dex: 819, lv: 6 }] } },
    { x: 21, y: 16, dir: 'left', char: 'villager', script: 'road_trainer',
      flag: 'firstroad_t1', when: () => !flag('firstroad_t1'),
      hello: '들일꾼 모래: 「지나가려거든 한 판 하고 가게.」',
      trainer: { cls: '들일꾼', name: '모래', icon: '🌾', prize: 260,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 821, lv: 6 }, { dex: 819, lv: 7 }] } },
    { x: 29, y: 26, dir: 'left', char: 'kid', script: 'road_trainer',
      flag: 'firstroad_t2', when: () => !flag('firstroad_t2'),
      hello: '꼬마 단비: 「나도 트레이너야! 봐주지 마!」',
      trainer: { cls: '꼬마', name: '단비', icon: '🧒', prize: 200,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 831, lv: 6 }] } },
    { x: 19, y: 40, dir: 'right', char: 'hunter', script: 'road_trainer',
      flag: 'firstroad_t3', when: () => !flag('firstroad_t3'),
      hello: '사냥꾼 벌이: 「벌레도 싸울 줄 안다네.」',
      trainer: { cls: '사냥꾼', name: '벌이', icon: '🏹', prize: 300,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 824, lv: 7 }, { dex: 859, lv: 8 }] } },
  ],
  encounterRate: 0.16,
  exits: EXITS.firstroad,
});

/* ═══════════ 브러시 나루 ═══════════ */

{
  const huts = [
    { x: 7, y: 10, w: 9, h: 6, door: 4, warp: { to: 'brush_heal', tx: 7, ty: 10 } },
    { x: 34, y: 10, w: 9, h: 6, door: 4, warp: { to: 'brush_market', tx: 7, ty: 9 } },
    { x: 18, y: 24, w: 12, h: 7, door: 5, warp: { to: 'sage_house', tx: 7, ty: 11 } },
    { x: 36, y: 22, w: 10, h: 6, door: 4, warp: { to: 'brush_dice', tx: 7, ty: 9 } },
  ];
  MAPS.brush = genMap({
    place: 'brush', w: SIZE.brush[0], h: SIZE.brush[1], seed: 31,
    terrain: [
      { t: 'water', x: 1, y: 30, w: 50, h: 7 },
      { t: 'forest', x: 1, y: 1, w: 50, h: 3 },
    ],
    roads: [[[26, 1], [26, 36]], [[11, 18], [38, 18]], [[11, 18], [11, 16]], [[38, 18], [38, 16]], [[24, 31], [24, 31]]],
    huts,
    props: [
      { t: 'sign', x: 24, y: 19, text: [`『${PLACES.brush.ko}』<br>${PLACES.brush.note}.<br>← 선잠의 숲   ↑ 거친 들길`] },
    ],
    npcs: [
      { x: 25, y: 35, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 0, when: () => !flag('cain_s0') && G.badges.length >= 0,
        lines: [
          '카인: 「…열하나, 열둘.」',
          '카인: 「아, 실례했습니다. 저는 카인. 왕도의 심부름을 맡고 있습니다.」',
          '카인: 「강에 손을 담그고 세고 있었습니다. 몇을 셀 때까지 견딜 수 있는지요.」',
          '카인: 「지난해에는 넷이었습니다. 올해는 열둘입니다.」',
          '카인: 「공께서는 숫자를 좋아하십니다. 느낌은 받아 주지 않으시지요.」',
        ], },
      { x: 24, y: 18, dir: 'down', char: 'hunter', script: 'town_incident',
        id: 'brush', who: '뱃사공',
        lines: ['「이상한 걸 말해도 되겠소?」', '「밤이 되면 강물이 따뜻해지오. 손을 넣으면 알 수 있지.」', '「윗물은 차가운데 나루 쪽만 그래. 땅이 데워지는 거요.」'] },
      { x: 30, y: 19, dir: 'down', char: 'villager', script: 'brush_guide' },
      { x: 14, y: 22, dir: 'down', char: 'elder', script: 'brush_elder' },
    ],
    exits: EXITS.brush,
  });
  healHouse('brush_heal', 'brush', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('brush_market', 'brush', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'potion', 'antidote', 'paralyzeheal']);
  const [sx, sy] = doorOf(huts[2]);
  MAPS.sage_house = genRoom({
    name: `${CAST.sage.ko}의 집`, w: 15, h: 13, doorX: 7,
    back: { to: 'brush', tx: sx, ty: sy + 1 },
    props: [{ x: 2, y: 2, t: 'T' }, { x: 3, y: 2, t: 'T' }, { x: 11, y: 2, t: 'T' }, { x: 12, y: 2, t: 'T' }],
    npcs: [{ x: 7, y: 3, dir: 'down', char: 'sage', script: 'sage' }],
    signs: [
      { x: 2, y: 2, text: ['오래된 두루마리가 산처럼 쌓여 있다.'] },
      { x: 11, y: 2, text: ['짐승의 뼈와 돌조각이 늘어놓여 있다.<br>연구 중인 모양이다.'] },
    ],
    events: [{ x: 7, y: 9, script: 'sage_intro', flag: 'sageIntro' }],
  });
  MAPS.brush_dice = genRoom({
    name: '노름막', w: 15, h: 11, doorX: 7,
    back: { to: 'brush', tx: 40, ty: 28 },
    props: [{ x: 4, y: 3, t: 'T' }, { x: 5, y: 3, t: 'T' },
            { x: 10, y: 2, t: 'c' }, { x: 11, y: 2, t: 'c' }],
    npcs: [
      { x: 4, y: 4, dir: 'down', char: 'trader', script: 'dice_host' },
      { x: 11, y: 3, dir: 'down', char: 'elder', script: 'dice_prize' },
    ],
    signs: [{ x: 4, y: 3, text: ['주사위 둘이 놓인 낡은 판.<br>구석에 노름돈이 흩어져 있다.'] }],
  });
}

/* ═══════════ 선잠의 숲 ═══════════ */

MAPS.weald = genMap({
  place: 'weald', w: SIZE.weald[0], h: SIZE.weald[1], seed: 41,
  base: '.',
  terrain: [
    { t: 'forest', x: 3, y: 3, w: 12, h: 10 },
    { t: 'forest', x: 30, y: 4, w: 13, h: 11 },
    { t: 'forest', x: 5, y: 24, w: 14, h: 12 },
    { t: 'forest', x: 28, y: 25, w: 14, h: 11 },
    { t: 'tall', x: 17, y: 8, w: 12, h: 9 },
    { t: 'tall', x: 16, y: 24, w: 13, h: 10 },
  ],
  roads: [[[23, 38], [23, 20]]],
  events: [
    { x: 1, w: 45, y: 33, script: 'father_trail', n: 1, flag: 'ftev1' },
    { x: 1, w: 45, y: 20, script: 'weald_howl', flag: 'wealdHowl' },
    // 울음소리를 들은 뒤, 앞서 간 이루를 따라잡는 자리
    { x: 1, w: 45, y: 14, script: 'weald_howl2', flag: 'wealdHowl2',
      when: () => flag('howlMoved') },
  ],
  npcs: [
    // 같은 사람을 자리만 달리해 둘 둔다. 그래야 다시 켜도 서 있던 곳에 서 있다.
    { x: 22, y: 19, dir: 'up', char: 'rival', script: 'rival_howl',
      when: () => flag('wealdHowl') && !flag('howlMoved') },
    { x: 22, y: 13, dir: 'up', char: 'rival', script: 'rival_howl',
      when: () => flag('howlMoved') && !flag('wealdHowl2') },
  ],
  encounterRate: 0.17,
  exits: EXITS.weald,
});

/* ═══════════ 거친 들길 · 거친 들 ═══════════ */

MAPS.roughway = genMap({
  place: 'roughway', w: SIZE.roughway[0], h: SIZE.roughway[1], seed: 51,
  terrain: [
    { t: 'tall', x: 4, y: 5, w: 13, h: 10 },
    { t: 'water', x: 25, y: 8, w: 13, h: 9 },
    { t: 'tall', x: 5, y: 22, w: 12, h: 9 },
    { t: 'rock', x: 26, y: 24, w: 10, h: 8 },
    { t: 'tall', x: 10, y: 38, w: 22, h: 9 },
  ],
  roads: [[[21,10],[7,10]], [[21,34],[34,34]], [[21, 1], [21, 48]]],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.roughway.ko}』<br>↑ ${PLACES.wilds.ko}`] }],
  items: [
    { x: 7, y: 10, id: 'poke', n: 5, flag: 'rw_s1' },{ x: 7, y: 35, id: 'poke', n: 5, flag: 'rw_balls' }],
  npcs: [
    { x: 34, y: 34, dir: 'down', char: 'elder', script: 'side_oldman' },
      { x: 22, y: 26, dir: 'down', char: 'sage', script: 'weald_guard' },
      { x: 20, y: 18, dir: 'down', char: 'villager', script: 'quest_board' },
    { x: 34, y: 18, dir: 'down', char: 'elder', script: 'dex_reward' },
    { x: 22, y: 30, dir: 'right', char: 'sage', script: 'road_trainer',
      flag: 'weald_t0', when: () => !flag('weald_t0'),
      hello: '숲 수행자 묵언: 「…안개 속에서는 서두르지 마라.」',
      trainer: { cls: '숲 수행자', name: '묵언', icon: '🌫️', prize: 320,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 821, lv: 6 }, { dex: 824, lv: 6 }] } },
    { x: 20, y: 8, dir: 'right', char: 'hunter', script: 'road_trainer',
      flag: 'roughway_t0', when: () => !flag('roughway_t0'),
      hello: '사냥꾼 비솔: 「거친 들로 가려거든 날 먼저 넘어라.」',
      trainer: { cls: '사냥꾼', name: '비솔', icon: '🏹', prize: 420,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 833, lv: 9 }, { dex: 835, lv: 10 }] } },
    { x: 21, y: 18, dir: 'left', char: 'villager', script: 'road_trainer',
      flag: 'roughway_t1', when: () => !flag('roughway_t1'),
      hello: '나그네 설기: 「길에서 만난 것도 인연이지.」',
      trainer: { cls: '나그네', name: '설기', icon: '🎒', prize: 440,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 827, lv: 10 }, { dex: 824, lv: 11 }] } },
    { x: 20, y: 30, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'roughway_t2', when: () => !flag('roughway_t2'),
      hello: '전사 돌개: 「몸이나 풀고 가게!」',
      trainer: { cls: '전사', name: '돌개', icon: '🛡️', prize: 480,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 831, lv: 11 }, { dex: 819, lv: 12 }] } },
    { x: 21, y: 42, dir: 'left', char: 'hunter', script: 'road_trainer',
      flag: 'roughway_t3', when: () => !flag('roughway_t3'),
      hello: '사냥꾼 여울: 「물가 녀석들은 질기다고!」',
      trainer: { cls: '사냥꾼', name: '여울', icon: '🏹', prize: 500,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 833, lv: 12 }, { dex: 859, lv: 12 }] } },],
  encounterRate: 0.17,
  exits: EXITS.roughway,
});

MAPS.wilds = genMap({
  place: 'wilds', w: SIZE.wilds[0], h: SIZE.wilds[1], seed: 61,
  terrain: [
    { t: 'tall', x: 2, y: 4, w: 18, h: 12 },
    { t: 'tall', x: 44, y: 5, w: 17, h: 12 },
    { t: 'water', x: 22, y: 14, w: 20, h: 14 },
    { t: 'rock', x: 4, y: 22, w: 11, h: 9 },
    { t: 'rock', x: 48, y: 24, w: 12, h: 9 },
    { t: 'tall', x: 6, y: 34, w: 20, h: 11 },
    { t: 'tall', x: 38, y: 35, w: 20, h: 10 },
  ],
  roads: [[[18,31],[8,31]], [[46,31],[56,31]], [[32, 1], [32, 12]], [[32, 30], [32, 46]], [[18, 31], [46, 31]]],
  props: [{ t: 'sign', x: 30, y: 33, text: [`『${PLACES.wilds.ko}』<br>${PLACES.wilds.note}.<br>간혹 터무니없이 강한 것이 나온다.`] }],
  items: [
    { x: 8, y: 31, id: 'superpotion', n: 2, flag: 'wi_s1' },
    { x: 56, y: 31, id: 'ultra', n: 3, flag: 'wi_s2' },{ x: 9, y: 19, id: 'superpotion', n: 2, flag: 'wi_potion' }],
  npcs: [
      { x: 34, y: 31, dir: 'down', char: 'rival', script: 'rival_meet', stage: 2 },
    { x: 31, y: 6, dir: 'right', char: 'hunter', script: 'road_trainer',
      flag: 'wilds_t0', when: () => !flag('wilds_t0'),
      hello: '들사람 바랑: 「울타리 없는 땅에선 실력이 전부야.」',
      trainer: { cls: '들사람', name: '바랑', icon: '🏕️', prize: 620,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 843, lv: 14 }, { dex: 822, lv: 15 }] } },
    { x: 31, y: 38, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'wilds_t1', when: () => !flag('wilds_t1'),
      hello: '전사 무돌: 「셋이다. 각오해라!」',
      trainer: { cls: '전사', name: '무돌', icon: '🛡️', prize: 680,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 827, lv: 15 }, { dex: 831, lv: 16 }, { dex: 819, lv: 16 }] } },
    { x: 24, y: 30, dir: 'down', char: 'villager', script: 'road_trainer',
      flag: 'wilds_t2', when: () => !flag('wilds_t2'),
      hello: '떠돌이 소랑: 「들에서 자란 녀석들은 억세다네.」',
      trainer: { cls: '떠돌이', name: '소랑', icon: '🎒', prize: 640,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 835, lv: 15 }, { dex: 825, lv: 16 }] } },{ x: 45, y: 20, dir: 'down', char: 'hunter', script: 'wi_camper' }],
  encounterRate: 0.2,
  exits: EXITS.wilds,
});

/* ═══════════ 쇠부리 성채 (수호자 · 불꽃) ═══════════ */

{
  const huts = [
    { x: 8, y: 11, w: 10, h: 6, door: 4, warp: { to: 'forge_heal', tx: 7, ty: 10 } },
    { x: 36, y: 11, w: 10, h: 6, door: 5, warp: { to: 'forge_market', tx: 7, ty: 9 } },
    { x: 20, y: 24, w: 14, h: 8, door: 6, warp: { to: 'hall_fire', tx: 9, ty: 16 } },
    { x: 6, y: 25, w: 11, h: 6, door: 5, warp: { to: 'forge_dojo', tx: 7, ty: 9 } },
  ];
  MAPS.forge = genMap({
    place: 'forge', w: SIZE.forge[0], h: SIZE.forge[1], seed: 71,
    terrain: [
      { t: 'rock', x: 1, y: 1, w: 52, h: 4 },
      { t: 'rock', x: 2, y: 30, w: 10, h: 7 },
      { t: 'rock', x: 42, y: 30, w: 10, h: 7 },
    ],
    roads: [[[27, 1], [27, 38]], [[12, 20], [41, 20]], [[12, 20], [12, 17]], [[41, 20], [41, 17]]],
    huts,
    props: [{ t: 'sign', x: 25, y: 21, text: [`『${PLACES.forge.ko}』<br>${PLACES.forge.note}.`] }],
    npcs: [
      { x: 26, y: 37, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 3, when: () => !flag('cain_s3') && G.badges.length >= 3,
        lines: [
          '카인: 「쇠부리에서는 주문이 큽니다. 못 삼천 개.」',
          '카인: 「길이는 한 자 반, 머리는 넓게. 대장간 셋이 달라붙어도 달포가 걸립니다.」',
          '카인: 「무엇을 박으려면 그만한 못이 필요한지는, 묻지 않았습니다.」',
          '카인: 「수레에 실어 왕도로 보냅니다. 보리와 같은 수레에요.」',
          '카인: 「…이상한 짐입니다. 저도 그렇게 생각합니다.」',
        ], },
      { x: 26, y: 20, dir: 'down', char: 'miner', script: 'town_incident',
        id: 'fire', who: '풀무지기',
        lines: ['「풀무를 밟아도 불이 자꾸 주저앉습니다.」', '「바람이 식은 게 아니라, 밑이 식은 겁니다.」', '「백 년 만에 처음이에요. 아버지도 이런 건 못 봤다 하시고.」'] },{ x: 31, y: 21, dir: 'down', char: 'miner', script: 'forge_guide' }],
    events: [{ x: 1, w: 53, y: 36, script: 'forge_arrive', flag: 'forgeArrive' }],
    exits: EXITS.forge,
  });
  healHouse('forge_heal', 'forge', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('forge_market', 'forge', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'potion', 'superpotion', 'antidote', 'paralyzeheal', 'awakening', 'burnheal']);
  guardianHall('hall_fire', 'fire', 'forge', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
  MAPS.forge_dojo = genRoom({
    name: '수련장', w: 17, h: 13, doorX: 8,
    back: { to: 'forge', tx: 11, ty: 31 },
    props: [{ x: 3, y: 3, t: 'R' }, { x: 13, y: 3, t: 'R' },
            { x: 3, y: 9, t: 'R' }, { x: 13, y: 9, t: 'R' }],
    npcs: [{ x: 8, y: 3, dir: 'down', char: 'warrior', script: 'gauntlet' }],
    signs: [{ x: 3, y: 3, text: ['『수련장』<br>세 사람을 연달아 상대한다.<br>이기면 포켓몬을 쉬게 해 준다.'] }],
  });
}

/* ═══════════ 돌길 · 깊은 갱 ═══════════ */

MAPS.stoneway = genMap({
  place: 'stoneway', w: SIZE.stoneway[0], h: SIZE.stoneway[1], seed: 81,
  terrain: [
    { t: 'rock', x: 4, y: 6, w: 12, h: 9 },
    { t: 'tall', x: 25, y: 7, w: 13, h: 9 },
    { t: 'rock', x: 24, y: 24, w: 14, h: 10 },
    { t: 'tall', x: 5, y: 26, w: 13, h: 10 },
  ],
  roads: [[[21,10],[7,10]], [[32,23],[32,36]], [[21, 1], [21, 23]], [[21, 23], [40, 23]]],
  events: [{ x: 1, w: 41, y: 14, script: 'father_trail', n: 2, flag: 'ftev2' }],
  props: [{ t: 'sign', x: 19, y: 22, text: [`『${PLACES.stoneway.ko}』<br>→ ${PLACES.deepmine.ko}`] }],
  items: [
    { x: 7, y: 10, id: 'superpotion', n: 1, flag: 'sw_s1' },
    { x: 32, y: 36, id: 'revive', n: 1, flag: 'sw_s2' },
  ],
  npcs: [
      { x: 20, y: 20, dir: 'down', char: 'retainer', script: 'cain_meet', stage: 1 },
    { x: 34, y: 20, dir: 'down', char: 'villager', script: 'quest_board' },
    { x: 20, y: 8, dir: 'right', char: 'miner', script: 'road_trainer',
      flag: 'stoneway_t0', when: () => !flag('stoneway_t0'),
      hello: '광부 돌쇠: 「갱으로 가는 길은 내가 안다!」',
      trainer: { cls: '광부', name: '돌쇠', icon: '⛏️', prize: 560,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 837, lv: 16 }, { dex: 843, lv: 17 }] } },
    { x: 21, y: 18, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'stoneway_t1', when: () => !flag('stoneway_t1'),
      hello: '광부 정석: 「곡괭이질만 할 줄 아는 줄 아나?」',
      trainer: { cls: '광부', name: '정석', icon: '⛏️', prize: 580,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 837, lv: 17 }, { dex: 852, lv: 17 }] } },
    { x: 32, y: 22, dir: 'down', char: 'warrior', script: 'road_trainer',
      flag: 'stoneway_t2', when: () => !flag('stoneway_t2'),
      hello: '짐꾼 등짐: 「짐 지고도 이긴다!」',
      trainer: { cls: '짐꾼', name: '등짐', icon: '📦', prize: 600,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 822, lv: 17 }, { dex: 827, lv: 18 }] } },],
  encounterRate: 0.17,
  exits: EXITS.stoneway,
});

MAPS.deepmine = genMap({
  place: 'deepmine', w: SIZE.deepmine[0], h: SIZE.deepmine[1], seed: 91,
  base: '.', border: 'R',
  terrain: [
    { t: 'rock', x: 4, y: 4, w: 10, h: 8 },
    { t: 'rock', x: 20, y: 3, w: 12, h: 7 },
    { t: 'rock', x: 36, y: 6, w: 9, h: 9 },
    { t: 'rock', x: 6, y: 20, w: 12, h: 9 },
    { t: 'rock', x: 26, y: 22, w: 14, h: 9 },
  ],
  roads: [[[46, 18], [24, 18]], [[24, 18], [24, 1]]],
  items: [{ x: 18, y: 15, id: 'superpotion', n: 1, flag: 'dm_potion' }],
  npcs: [
      { x: 34, y: 17, dir: 'left', char: 'miner', script: 'deep_guard' },
    { x: 30, y: 17, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'deepmine_t0', when: () => !flag('deepmine_t0'),
      hello: '광부 무쇠: 「…자네도 공의 사람인가? 실력부터 보자!」',
      trainer: { cls: '광부', name: '무쇠', icon: '⛏️', prize: 640,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 878, lv: 18 }, { dex: 838, lv: 19 }] } },
    { x: 38, y: 18, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'deepmine_t1', when: () => !flag('deepmine_t1'),
      hello: '광부 갱목: 「어두운 데선 감이 중요해.」',
      trainer: { cls: '광부', name: '갱목', icon: '⛏️', prize: 620,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 837, lv: 18 }, { dex: 848, lv: 19 }] } },
    { x: 24, y: 17, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'deepmine_t2', when: () => !flag('deepmine_t2'),
      hello: '감독 쇠돌: 「여기 책임자는 날세.」',
      trainer: { cls: '감독', name: '쇠돌', icon: '🛠️', prize: 700,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 838, lv: 19 }, { dex: 878, lv: 20 }] } },],
  encounterRate: 0.19,
  exits: EXITS.deepmine,
});

/* ═══════════ 보리밭 길 · 이삭 언덕 (수호자 · 풀) ═══════════ */

MAPS.barleyway = genMap({
  place: 'barleyway', w: SIZE.barleyway[0], h: SIZE.barleyway[1], seed: 101,
  terrain: [
    { t: 'tall', x: 3, y: 5, w: 14, h: 11 },
    { t: 'tall', x: 25, y: 6, w: 14, h: 10 },
    { t: 'water', x: 5, y: 22, w: 12, h: 8 },
    { t: 'tall', x: 24, y: 24, w: 14, h: 11 },
    { t: 'tall', x: 6, y: 36, w: 14, h: 9 },
  ],
  roads: [[[21,14],[7,14]], [[21,36],[34,36]], [[21, 1], [21, 46]]],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.barleyway.ko}』<br>↑ ${PLACES.earhill.ko}`] }],
  items: [
    { x: 7, y: 14, id: 'great', n: 5, flag: 'bw_s1' },{ x: 35, y: 20, id: 'great', n: 3, flag: 'bw_balls' }],
  npcs: [
    { x: 34, y: 36, dir: 'down', char: 'villager', script: 'side_farmer' },
    { x: 20, y: 8, dir: 'right', char: 'villager', script: 'road_trainer',
      flag: 'barleyway_t0', when: () => !flag('barleyway_t0'),
      hello: '농부 이삭: 「보리 밟고 지나가면 안 돼!」',
      trainer: { cls: '농부', name: '이삭', icon: '🌾', prize: 720,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 820, lv: 20 }, { dex: 868, lv: 20 }] } },
    { x: 21, y: 20, dir: 'left', char: 'kid', script: 'road_trainer',
      flag: 'barleyway_t1', when: () => !flag('barleyway_t1'),
      hello: '꼬마 보리: 「우리 집 양이 제일 세!」',
      trainer: { cls: '꼬마', name: '보리', icon: '🧒', prize: 600,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 819, lv: 19 }, { dex: 831, lv: 20 }] } },
    { x: 20, y: 32, dir: 'right', char: 'priestess', script: 'road_trainer',
      flag: 'barleyway_t2', when: () => !flag('barleyway_t2'),
      hello: '무녀 들꽃: 「꽃도 싸울 줄 압니다.」',
      trainer: { cls: '무녀', name: '들꽃', icon: '🌼', prize: 760,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 868, lv: 21 }, { dex: 825, lv: 21 }] } },
    { x: 21, y: 42, dir: 'left', char: 'hunter', script: 'road_trainer',
      flag: 'barleyway_t3', when: () => !flag('barleyway_t3'),
      hello: '사냥꾼 참새: 「하늘 쪽은 내가 맡지.」',
      trainer: { cls: '사냥꾼', name: '참새', icon: '🏹', prize: 740,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 822, lv: 21 }, { dex: 820, lv: 22 }] } },],
  encounterRate: 0.17,
  exits: EXITS.barleyway,
});

{
  const huts = [
    { x: 7, y: 10, w: 9, h: 6, door: 4, warp: { to: 'earhill_heal', tx: 7, ty: 10 } },
    { x: 32, y: 10, w: 9, h: 6, door: 4, warp: { to: 'earhill_market', tx: 7, ty: 9 } },
    { x: 17, y: 23, w: 13, h: 7, door: 6, warp: { to: 'hall_grass', tx: 9, ty: 16 } },
  ];
  MAPS.earhill = genMap({
    place: 'earhill', w: SIZE.earhill[0], h: SIZE.earhill[1], seed: 111,
    terrain: [{ t: 'tall', x: 2, y: 28, w: 12, h: 6 }, { t: 'tall', x: 34, y: 28, w: 12, h: 6 }],
    roads: [[[24, 1], [24, 34]], [[11, 18], [36, 18]], [[11, 18], [11, 16]], [[36, 18], [36, 16]]],
    huts,
    props: [{ t: 'sign', x: 22, y: 19, text: [`『${PLACES.earhill.ko}』<br>${PLACES.earhill.note}.`] }],
    npcs: [
      { x: 23, y: 33, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 1, when: () => !flag('cain_s1') && G.badges.length >= 1,
        lines: [
          '카인: 「또 뵙습니다. …이삭 언덕까지 오셨군요.」',
          '카인: 「여기서는 자라지 않은 보리를 사들이고 있습니다.」',
          '카인: 「네, 자란 것이 아니라 자라지 않은 것을요. 값은 자란 것과 같이 드립니다.」',
          '카인: 「무엇에 쓰는지는 저도 듣지 못했습니다.」',
          '카인: 「다만 수레 둘을 채우라 하셨으니, 둘을 채웁니다.」',
        ], },
      { x: 18, y: 18, dir: 'down', char: 'villager', script: 'town_incident',
        id: 'grass', who: '보리 농부',
        lines: ['「올해 보리가 반만 여물었어요.」', '「그런데 이상한 게 — 지상화 쪽 비탈만 그래요.」', '「땅 밑에 뭐가 지나가는 것 같달까요.」'] },{ x: 28, y: 19, dir: 'down', char: 'villager', script: 'eh_guide' }],
    events: [{ x: 1, w: 47, y: 21, script: 'geoglyph', flag: 'geoglyph' }],
    exits: EXITS.earhill,
  });
  healHouse('earhill_heal', 'earhill', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('earhill_market', 'earhill', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'potion', 'superpotion', 'antidote', 'paralyzeheal', 'awakening']);
  guardianHall('hall_grass', 'grass', 'earhill', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
}

/* ═══════════ 물굽이 길 · 물굽이 나루 (수호자 · 물) ═══════════ */

MAPS.riverway = genMap({
  place: 'riverway', w: SIZE.riverway[0], h: SIZE.riverway[1], seed: 121,
  terrain: [
    { t: 'water', x: 2, y: 6, w: 14, h: 10 },
    { t: 'tall', x: 25, y: 8, w: 13, h: 9 },
    { t: 'water', x: 24, y: 24, w: 15, h: 10 },
    { t: 'tall', x: 5, y: 26, w: 13, h: 10 },
  ],
  roads: [[[21,13],[7,13]], [[21,33],[34,33]], [[21, 1], [21, 44]]],
  events: [
  { x: 1, w: 41, y: 42, h: 1, script: 'road_gate',
    need: 1, back: 'down', who: '길목지기 버들', sign: '물굽이 길',
    when: () => G.badges.length < 1,
    lines: [
    '「거기 서시오. 물굽이 쪽은 못 보내오.」',
    '「강이 사흘째 넘치고 있소. 발 디딜 자리가 없어.」',
    '「증표를 하나라도 받은 사람이면 몰라도 — 수호자가 길을 아는 사람만 보내라 했소.」',
    '「이삭 언덕의 들빛에게 먼저 가 보시오. 그쪽이 첫째요.」',
    ] },{ x: 1, w: 41, y: 20, script: 'father_trail', n: 3, flag: 'ftev3' }],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.riverway.ko}』<br>↑ ${PLACES.bend.ko}`] }],
  npcs: [
    { x: 20, y: 9, dir: 'right', char: 'hunter', script: 'road_trainer',
      flag: 'riverway_t0', when: () => !flag('riverway_t0'),
      hello: '뱃사람 해랑: 「물가에서 만났으면 인연이지!」',
      trainer: { cls: '뱃사람', name: '해랑', icon: '⚓', prize: 880,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 118, lv: 24 }, { dex: 833, lv: 25 }] } },
    { x: 21, y: 20, dir: 'left', char: 'villager', script: 'road_trainer',
      flag: 'riverway_t1', when: () => !flag('riverway_t1'),
      hello: '낚시꾼 민물: 「입질이 왔군!」',
      trainer: { cls: '낚시꾼', name: '민물', icon: '🎣', prize: 900,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 845, lv: 25 }, { dex: 118, lv: 25 }] } },
    { x: 20, y: 33, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'riverway_t2', when: () => !flag('riverway_t2'),
      hello: '호위 물살: 「나루를 지키는 게 내 일이야.」',
      trainer: { cls: '호위', name: '물살', icon: '🛡️', prize: 940,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 852, lv: 25 }, { dex: 833, lv: 26 }] } },],
  items: [
    { x: 7, y: 13, id: 'hyperpotion', n: 1, flag: 'rv_s1' },
    { x: 34, y: 33, id: 'ultra', n: 3, flag: 'rv_s2' },{ x: 8, y: 20, id: 'superpotion', n: 2, flag: 'rv_potion' }],
  encounterRate: 0.17,
  exits: EXITS.riverway,
});

{
  const huts = [
    { x: 7, y: 9, w: 9, h: 6, door: 4, warp: { to: 'bend_heal', tx: 7, ty: 10 } },
    { x: 32, y: 9, w: 9, h: 6, door: 4, warp: { to: 'bend_market', tx: 7, ty: 9 } },
    { x: 17, y: 22, w: 13, h: 7, door: 6, warp: { to: 'hall_water', tx: 9, ty: 16 } },
  ];
  MAPS.bend = genMap({
    place: 'bend', w: SIZE.bend[0], h: SIZE.bend[1], seed: 131,
    terrain: [{ t: 'water', x: 1, y: 31, w: 46, h: 4 }],
    roads: [[[24, 1], [24, 34]], [[11, 17], [36, 17]], [[11, 17], [11, 15]], [[36, 17], [36, 15]]],
    huts,
    props: [{ t: 'sign', x: 22, y: 18, text: [`『${PLACES.bend.ko}』<br>${PLACES.bend.note}.`] }],
    npcs: [
      { x: 23, y: 33, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 2, when: () => !flag('cain_s2') && G.badges.length >= 2,
        lines: [
          '카인: 「등대지기에게 공책을 맡겼습니다.」',
          '카인: 「검은 띠가 지나가는 날과 시각을 적어 두라고요. 한 줄에 한 번씩.」',
          '카인: 「값은 넉넉히 드렸습니다. 사람은 값을 받으면 성실해지지요.」',
          '카인: 「…공께서 자주 하시는 말입니다. 저도 값을 받고 있습니다.」',
        ], },
      { x: 26, y: 17, dir: 'down', char: 'elder', script: 'town_incident',
        id: 'water', who: '등대지기',
        lines: ['「사흘 전 밤바다에서 검은 띠를 봤소.」', '「파도가 아니었소. 물 아래로 흐르는 것이었지.」', '「용의 성채 쪽에서 나와 바다로 빠지더군.」'] },{ x: 28, y: 18, dir: 'down', char: 'trader', script: 'bend_guide' }],
    exits: EXITS.bend,
  });
  healHouse('bend_heal', 'bend', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('bend_market', 'bend', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'potion', 'superpotion', 'antidote', 'paralyzeheal', 'awakening', 'burnheal', 'revive']);
  guardianHall('hall_water', 'water', 'bend', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
}

/* ═══════════ 벼랑길 · 벼랑 마을 (수호자 · 격투) ═══════════ */

MAPS.cliffway = genMap({
  place: 'cliffway', w: SIZE.cliffway[0], h: SIZE.cliffway[1], seed: 141,
  terrain: [
    { t: 'rock', x: 3, y: 5, w: 13, h: 10 },
    { t: 'tall', x: 25, y: 7, w: 13, h: 9 },
    { t: 'rock', x: 24, y: 24, w: 14, h: 11 },
    { t: 'tall', x: 5, y: 26, w: 13, h: 10 },
  ],
  roads: [[[21,14],[8,14]], [[21,38],[33,38]], [[21, 1], [21, 46]]],
  events: [
  { x: 1, w: 41, y: 44, h: 1, script: 'road_gate',
    need: 3, back: 'down', who: '벼랑길 파수 돌밑', sign: '벼랑길',
    when: () => G.badges.length < 3,
    lines: [
    '「벼랑길은 셋째 증표부터요.」',
    '「길이 좁아 바람이 사람을 떠밀어. 둘로는 어림없소.」',
    '「…쇠부리 화덕에게 아직 안 갔지요? 셋째는 거기요.」',
    '「왔던 길을 되짚어 가시오. 돌아가는 것도 길이오.」',
    ] },{ x: 1, w: 41, y: 26, script: 'father_trail', n: 4, flag: 'ftev4' }],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.cliffway.ko}』<br>↑ ${PLACES.cliff.ko}`] }],
  items: [
    { x: 8, y: 14, id: 'revive', n: 2, flag: 'cw_s1' },
  ],
  npcs: [
    { x: 33, y: 38, dir: 'down', char: 'hunter', script: 'side_climber' },
      { x: 21, y: 27, dir: 'left', char: 'rival', script: 'rival_meet', stage: 3 },
      { x: 20, y: 17, dir: 'down', char: 'villager', script: 'quest_board' },
    { x: 20, y: 9, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'cliffway_t0', when: () => !flag('cliffway_t0'),
      hello: '전사 강돌: 「이 고개를 넘으려면 날 이겨야 해!」',
      trainer: { cls: '전사', name: '강돌', icon: '🛡️', prize: 1120,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 843, lv: 30 }, { dex: 850, lv: 30 }, { dex: 878, lv: 31 }] } },
    { x: 21, y: 20, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'cliffway_t1', when: () => !flag('cliffway_t1'),
      hello: '등짐장수 벼루: 「벼랑길은 호락호락하지 않아.」',
      trainer: { cls: '등짐장수', name: '벼루', icon: '📦', prize: 1080,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 854, lv: 30 }, { dex: 878, lv: 31 }] } },
    { x: 20, y: 34, dir: 'right', char: 'priestess', script: 'road_trainer',
      flag: 'cliffway_t2', when: () => !flag('cliffway_t2'),
      hello: '무녀 바람: 「벼랑 끝에서 마음을 보여 주세요.」',
      trainer: { cls: '무녀', name: '바람', icon: '🔮', prize: 1160,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 856, lv: 31 }, { dex: 859, lv: 31 }] } },],
  encounterRate: 0.18,
  exits: EXITS.cliffway,
});

{
  const huts = [
    { x: 7, y: 9, w: 9, h: 6, door: 4, warp: { to: 'cliff_heal', tx: 7, ty: 10 } },
    { x: 32, y: 9, w: 9, h: 6, door: 4, warp: { to: 'cliff_market', tx: 7, ty: 9 } },
    { x: 17, y: 22, w: 13, h: 7, door: 6, warp: { to: 'hall_fighting', tx: 9, ty: 16 } },
  ];
  MAPS.cliff = genMap({
    place: 'cliff', w: SIZE.cliff[0], h: SIZE.cliff[1], seed: 151,
    terrain: [{ t: 'rock', x: 1, y: 30, w: 12, h: 5 }, { t: 'rock', x: 35, y: 30, w: 12, h: 5 }],
    roads: [[[24, 1], [24, 34]], [[11, 17], [36, 17]], [[11, 17], [11, 15]], [[36, 17], [36, 15]]],
    huts,
    props: [{ t: 'sign', x: 22, y: 18, text: [`『${PLACES.cliff.ko}』<br>${PLACES.cliff.note}.`] }],
    npcs: [
      { x: 23, y: 33, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 4, when: () => !flag('cain_s4') && G.badges.length >= 4,
        lines: [
          '카인: 「벽화의 빈자리를 재고 있었습니다. 가로 여섯 자, 세로 아홉 자.」',
          '카인: 「지킴이는 덜 그린 것이라 합니다. 저는 그렇게 보지 않습니다.」',
          '카인: 「테두리가 마감되어 있습니다. 덜 그린 그림에는 테두리가 없지요.」',
          '카인: 「무엇을 그리려다 지운 것이 아니라, 무엇이 올 자리를 비워 둔 것입니다.」',
          '카인: 「…치수를 공께 적어 보냈습니다. 그분은 답을 주지 않으셨습니다.」',
        ], },
      { x: 26, y: 17, dir: 'down', char: 'priestess', script: 'town_incident',
        id: 'fighting', who: '벽화 지킴이',
        lines: ['「벽화를 매일 닦습니다. 그래서 압니다.」', '「짐승들 발밑의 검은 부분이 — 넓어지고 있어요.」', '「칠한 게 번진 게 아닙니다. 돌 안에서 올라오는 겁니다.」'] },{ x: 28, y: 18, dir: 'down', char: 'villager', script: 'cliff_guide' }],
    events: [{ x: 1, w: 47, y: 20, script: 'mural', flag: 'mural' }],
    exits: EXITS.cliff,
  });
  healHouse('cliff_heal', 'cliff', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('cliff_market', 'cliff', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'superpotion', 'hyperpotion', 'antidote', 'paralyzeheal', 'awakening', 'revive']);
  guardianHall('hall_fighting', 'fighting', 'cliff', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
}

/* ═══════════ 등불 길 · 등불 숲 · 등불 숲 마을 (수호자 · 페어리) ═══════════ */

MAPS.lampway = genMap({
  place: 'lampway', w: SIZE.lampway[0], h: SIZE.lampway[1], seed: 161,
  terrain: [
    { t: 'tall', x: 4, y: 6, w: 13, h: 9 },
    { t: 'forest', x: 25, y: 5, w: 13, h: 10 },
    { t: 'tall', x: 24, y: 24, w: 13, h: 10 },
    { t: 'forest', x: 4, y: 26, w: 13, h: 10 },
  ],
  roads: [[[21,13],[7,13]], [[21,31],[33,31]], [[21, 1], [21, 42]]],
  events: [
    { x: 1, w: 41, y: 40, h: 1, script: 'road_gate',
      need: 4, back: 'down', who: '등롱지기 그믐', sign: '등불 숲 길',
      when: () => G.badges.length < 4,
      lines: [
      '「등롱 없이는 못 들어가오. 숲이 밤보다 어둡소.」',
      '「등롱은 증표 넷을 보여야 내어 주라 했소. 내 뜻이 아니오.」',
      '「버섯빛이 꺼진 뒤로 길을 잃은 사람이 여섯이오. 여섯 다 못 찾았소.」',
      ] },
  ],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.lampway.ko}』<br>↑ ${PLACES.glowwood.ko}`] }],
  items: [
    { x: 7, y: 13, id: 'fullrestore', n: 1, flag: 'lw_s1' },
    { x: 33, y: 31, id: 'ultra', n: 5, flag: 'lw_s2' },
  ],
  npcs: [
      { x: 20, y: 17, dir: 'down', char: 'retainer', script: 'cain_meet', stage: 2 },
    { x: 20, y: 9, dir: 'right', char: 'priestess', script: 'road_trainer',
      flag: 'lampway_t0', when: () => !flag('lampway_t0'),
      hello: '무녀 연하: 「…숲이 당신을 보고 있어요.」',
      trainer: { cls: '무녀', name: '연하', icon: '🔮', prize: 1360,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 854, lv: 34 }, { dex: 856, lv: 34 }, { dex: 859, lv: 35 }] } },
    { x: 21, y: 20, dir: 'left', char: 'hunter', script: 'road_trainer',
      flag: 'lampway_t1', when: () => !flag('lampway_t1'),
      hello: '사냥꾼 등불: 「숲에선 눈보다 귀를 믿어.」',
      trainer: { cls: '사냥꾼', name: '등불', icon: '🏹', prize: 1300,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 828, lv: 34 }, { dex: 822, lv: 35 }] } },
    { x: 20, y: 32, dir: 'right', char: 'villager', script: 'road_trainer',
      flag: 'lampway_t2', when: () => !flag('lampway_t2'),
      hello: '순례자 밤눈: 「빛을 따라 걷는 중입니다.」',
      trainer: { cls: '순례자', name: '밤눈', icon: '🕯️', prize: 1400,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 868, lv: 35 }, { dex: 856, lv: 35 }] } },],
  encounterRate: 0.18,
  exits: EXITS.lampway,
});

MAPS.glowwood = genMap({
  place: 'glowwood', w: SIZE.glowwood[0], h: SIZE.glowwood[1], seed: 171,
  terrain: [
    { t: 'forest', x: 2, y: 3, w: 14, h: 12 },
    { t: 'forest', x: 30, y: 4, w: 14, h: 12 },
    { t: 'tall', x: 17, y: 6, w: 12, h: 10 },
    { t: 'forest', x: 3, y: 24, w: 14, h: 12 },
    { t: 'forest', x: 29, y: 25, w: 14, h: 11 },
    { t: 'tall', x: 17, y: 24, w: 12, h: 11 },
  ],
  roads: [[[23, 1], [23, 38]]],
  items: [{ x: 8, y: 20, id: 'hyperpotion', n: 1, flag: 'gw_potion' }],
  encounterRate: 0.2,
  exits: EXITS.glowwood,
});

{
  const huts = [
    { x: 6, y: 9, w: 9, h: 6, door: 4, warp: { to: 'lamp_heal', tx: 7, ty: 10 } },
    { x: 31, y: 9, w: 9, h: 6, door: 4, warp: { to: 'lamp_market', tx: 7, ty: 9 } },
    { x: 16, y: 21, w: 13, h: 7, door: 6, warp: { to: 'hall_fairy', tx: 9, ty: 16 } },
  ];
  MAPS.lamptown = genMap({
    place: 'lamptown', w: SIZE.lamptown[0], h: SIZE.lamptown[1], seed: 181,
    terrain: [{ t: 'forest', x: 1, y: 1, w: 44, h: 3 }],
    roads: [[[23, 1], [23, 32]], [[10, 17], [35, 17]], [[10, 17], [10, 15]], [[35, 17], [35, 15]]],
    huts,
    props: [{ t: 'sign', x: 21, y: 18, text: [`『${PLACES.lamptown.ko}』<br>빛나는 버섯에 둘러싸인 마을.`] }],
    npcs: [
      { x: 22, y: 31, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 5, when: () => !flag('cain_s5') && G.badges.length >= 5,
        lines: [
          '카인: 「빛을 잃은 버섯을 병에 담고 있습니다. 쉰 병째입니다.」',
          '카인: 「신기한 것이, 병에 담아 두면 하루쯤 다시 빛납니다. 그러고는 꺼집니다.」',
          '카인: 「무엇이 빠져나가고 있는 겁니다. 땅에서, 버섯에서 — 사람에게서도요.」',
          '카인: 「짐이 무거우시겠지요. 이걸 쓰십시오. 제 몫에서 덜어 드립니다.」',
        ],
        gift: [['fullrestore', 2], ['ultra', 3]], giftText: '회복약 2개와 하이퍼볼 3개를 받았다!', },
      { x: 18, y: 17, dir: 'down', char: 'priestess', script: 'town_incident',
        id: 'fairy', who: '버섯지기',
        lines: ['「버섯이 낮에도 빛나요. 무서울 때 그렇게 되거든요.」', '「그런데 북쪽 자락만 아예 꺼졌습니다.」', '「빛나다 못해 꺼진 거예요. 거기가 제일 가까운 쪽입니다.」'] },{ x: 27, y: 18, dir: 'down', char: 'priestess', script: 'lamp_guide' }],
    exits: EXITS.lamptown,
  });
  healHouse('lamp_heal', 'lamptown', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('lamp_market', 'lamptown', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'superpotion', 'hyperpotion', 'fullrestore', 'antidote', 'paralyzeheal', 'awakening', 'revive']);
  guardianHall('hall_fairy', 'fairy', 'lamptown', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
}

/* ═══════════ 눈재 길 · 눈재 마을 (수호자 · 바위) ═══════════ */

MAPS.snowway = genMap({
  place: 'snowway', w: SIZE.snowway[0], h: SIZE.snowway[1], seed: 191,
  terrain: [
    { t: 'rock', x: 3, y: 5, w: 14, h: 10 },
    { t: 'tall', x: 25, y: 7, w: 13, h: 9 },
    { t: 'rock', x: 25, y: 24, w: 13, h: 11 },
    { t: 'tall', x: 4, y: 26, w: 14, h: 10 },
  ],
  roads: [[[21,12],[7,12]], [[21,35],[33,35]], [[21, 1], [21, 44]]],
  events: [
  { x: 4, w: 1, y: 1, h: 45, script: 'road_gate',
    need: 5, back: 'left', who: '눈재 파수 설목', sign: '눈재 길',
    when: () => G.badges.length < 5,
    lines: [
    '「재를 넘겠다고? 올해 눈은 한 달 일찍 왔소.」',
    '「허리까지 찹니다. 증표 다섯은 되는 사람이라야 보내오.」',
    '「급한 건 알겠소만, 눈은 사람 사정을 안 봐주오.」',
    ] },{ x: 1, w: 41, y: 24, script: 'father_trail', n: 5, flag: 'ftev5' }],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.snowway.ko}』<br>↑ ${PLACES.snowtown.ko}`] }],
  npcs: [
    { x: 33, y: 35, dir: 'down', char: 'elder', script: 'side_hermit' },
    { x: 22, y: 10, dir: 'right', char: 'priestess', script: 'road_trainer',
      flag: 'glowwood_t0', when: () => !flag('glowwood_t0'),
      hello: '무녀 반딧: 「버섯이 길을 알려 줍니다.」',
      trainer: { cls: '무녀', name: '반딧', icon: '🍄', prize: 1420,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 856, lv: 35 }, { dex: 868, lv: 36 }] } },
    { x: 23, y: 28, dir: 'left', char: 'hunter', script: 'road_trainer',
      flag: 'glowwood_t1', when: () => !flag('glowwood_t1'),
      hello: '숲지기 그늘: 「숲에서 길을 잃으면 큰일이야.」',
      trainer: { cls: '숲지기', name: '그늘', icon: '🌲', prize: 1460,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 859, lv: 36 }, { dex: 778, lv: 36 }] } },
    { x: 20, y: 9, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'snowway_t0', when: () => !flag('snowway_t0'),
      hello: '전사 설강: 「눈길에서 미끄러지지 마라.」',
      trainer: { cls: '전사', name: '설강', icon: '🛡️', prize: 1600,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 826, lv: 38 }, { dex: 836, lv: 39 }] } },
    { x: 21, y: 20, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'snowway_t1', when: () => !flag('snowway_t1'),
      hello: '사냥꾼 흰등: 「추위를 견디는 녀석만 남지.」',
      trainer: { cls: '사냥꾼', name: '흰등', icon: '🏹', prize: 1560,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 838, lv: 38 }, { dex: 885, lv: 38 }] } },
    { x: 20, y: 33, dir: 'right', char: 'elder', script: 'road_trainer',
      flag: 'snowway_t2', when: () => !flag('snowway_t2'),
      hello: '노인 서리: 「늙었다고 얕보지 말게.」',
      trainer: { cls: '노인', name: '서리', icon: '🧓', prize: 1640,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 855, lv: 39 }, { dex: 826, lv: 39 }] } },],
  encounterRate: 0.19,
  exits: EXITS.snowway,
});

{
  const huts = [
    { x: 7, y: 10, w: 10, h: 6, door: 4, warp: { to: 'snow_heal', tx: 7, ty: 10 } },
    { x: 34, y: 10, w: 10, h: 6, door: 5, warp: { to: 'snow_market', tx: 7, ty: 9 } },
    { x: 18, y: 24, w: 14, h: 7, door: 6, warp: { to: 'hall_rock', tx: 9, ty: 16 } },
    { x: 4, y: 24, w: 11, h: 6, door: 5, warp: { to: 'snow_dojo', tx: 7, ty: 9 } },
  ];
  MAPS.snowtown = genMap({
    place: 'snowtown', w: SIZE.snowtown[0], h: SIZE.snowtown[1], seed: 201,
    terrain: [{ t: 'rock', x: 1, y: 1, w: 48, h: 4 }, { t: 'water', x: 2, y: 32, w: 9, h: 5 }],
    roads: [[[25, 1], [25, 36]], [[12, 19], [39, 19]], [[12, 19], [12, 16]], [[39, 19], [39, 16]]],
    huts,
    props: [{ t: 'sign', x: 23, y: 20, text: [`『${PLACES.snowtown.ko}』<br>${PLACES.snowtown.note}.`] }],
    npcs: [
      { x: 24, y: 35, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 6, when: () => !flag('cain_s6') && G.badges.length >= 6,
        lines: [
          '카인: 「삼십 년 치 눈 온 날을 적어 받았습니다. 탕지기에게서요.」',
          '카인: 「스물아홉 해는 같은 달이었습니다. 올해만 한 달 빠릅니다.」',
          '카인: 「한 해 어긋난 것은 날씨입니다. 그러나 스물아홉이 같았다면, 어긋난 한 해는 날씨가 아닙니다.」',
          '카인: 「…저는 숫자를 세는 사람입니다. 셀수록 무서워지는 숫자가 있군요.」',
        ], },
      { x: 26, y: 19, dir: 'down', char: 'elder', script: 'town_incident',
        id: 'rock', who: '탕지기',
        lines: ['「온천이 식었소. 삼백 년 만에 처음이오.」', '「물길이 막힌 게 아니오. 땅이 더는 데우질 않는 거요.」', '「불을 빼앗긴 것 같다고들 하더군.」'] },{ x: 29, y: 20, dir: 'down', char: 'elder', script: 'snow_guide' }],
    exits: EXITS.snowtown,
  });
  healHouse('snow_heal', 'snowtown', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('snow_market', 'snowtown', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'hyperpotion', 'fullrestore', 'antidote', 'paralyzeheal', 'awakening', 'iceheal', 'revive']);
  guardianHall('hall_rock', 'rock', 'snowtown', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
  MAPS.snow_dojo = genRoom({
    name: '수련장', w: 17, h: 13, doorX: 8,
    back: { to: 'snowtown', tx: 9, ty: 30 },
    props: [{ x: 3, y: 3, t: 'R' }, { x: 13, y: 3, t: 'R' },
            { x: 3, y: 9, t: 'R' }, { x: 13, y: 9, t: 'R' }],
    npcs: [{ x: 8, y: 3, dir: 'down', char: 'warrior', script: 'gauntlet' }],
    signs: [{ x: 3, y: 3, text: ['『수련장』<br>세 사람을 연달아 상대한다.<br>이기면 포켓몬을 쉬게 해 준다.'] }],
  });
}

/* ═══════════ 그늘 길 · 그늘 골목 (수호자 · 악) ═══════════ */

MAPS.shadeway = genMap({
  place: 'shadeway', w: SIZE.shadeway[0], h: SIZE.shadeway[1], seed: 211,
  terrain: [
    { t: 'water', x: 2, y: 5, w: 13, h: 10 },
    { t: 'tall', x: 25, y: 6, w: 13, h: 9 },
    { t: 'rock', x: 25, y: 26, w: 13, h: 10 },
    { t: 'tall', x: 4, y: 27, w: 13, h: 10 },
  ],
  roads: [[[21,12],[7,12]], [[33,23],[33,36]], [[21, 1], [21, 23]], [[21, 23], [40, 23]]],
  events: [
  { x: 1, w: 41, y: 42, h: 1, script: 'road_gate',
    need: 6, back: 'down', who: '그늘목 파수 재이', sign: '그늘 길',
    when: () => G.badges.length < 6,
    lines: [
    '「그늘 골목으로 가는 길이오. 거기 사람들은 낯선 얼굴을 반기지 않소.」',
    '「증표 여섯은 들고 가야 말이라도 섞어 주지.」',
    '「…그만한 게 없으면 괜히 다치기만 하오.」',
    ] },{ x: 1, w: 41, y: 16, script: 'father_trail', n: 6, flag: 'ftev6' }],
  props: [{ t: 'sign', x: 19, y: 22, text: [`『${PLACES.shadeway.ko}』<br>→ ${PLACES.shade.ko}`] }],
  npcs: [
      { x: 20, y: 19, dir: 'down', char: 'retainer', script: 'cain_meet', stage: 3 },
    { x: 20, y: 8, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'shadeway_t0', when: () => !flag('shadeway_t0'),
      hello: '왕도 병사 테안: 「여기서부터는 공의 뜻에 따라 통행을 막는다.」',
      trainer: { cls: '왕도 병사', name: '테안', icon: '🗡️', prize: 1840,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 845, lv: 43 }, { dex: 823, lv: 43 }, { dex: 844, lv: 44 }] } },
    { x: 21, y: 18, dir: 'left', char: 'warrior', script: 'road_trainer',
      flag: 'shadeway_t1', when: () => !flag('shadeway_t1'),
      hello: '왕도 병사 가로: 「증표를 모으는 자는 보낼 수 없다.」',
      trainer: { cls: '왕도 병사', name: '가로', icon: '🗡️', prize: 1800,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 836, lv: 43 }, { dex: 823, lv: 44 }] } },
    { x: 32, y: 22, dir: 'down', char: 'hunter', script: 'road_trainer',
      flag: 'shadeway_t2', when: () => !flag('shadeway_t2'),
      hello: '뒷골목 그믐: 「왕도 놈들 편은 아니야. 그래도 한 판 하지.」',
      trainer: { cls: '뒷골목', name: '그믐', icon: '🌒', prize: 1760,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 885, lv: 43 }, { dex: 844, lv: 44 }] } },],
  encounterRate: 0.19,
  exits: EXITS.shadeway,
});

{
  const huts = [
    { x: 6, y: 8, w: 9, h: 6, door: 4, warp: { to: 'shade_heal', tx: 7, ty: 10 } },
    { x: 31, y: 8, w: 9, h: 6, door: 4, warp: { to: 'shade_market', tx: 7, ty: 9 } },
    { x: 16, y: 20, w: 13, h: 7, door: 6, warp: { to: 'hall_dark', tx: 9, ty: 16 } },
    { x: 33, y: 20, w: 10, h: 6, door: 4, warp: { to: 'shade_dice', tx: 7, ty: 9 } },
  ];
  MAPS.shade = genMap({
    place: 'shade', w: SIZE.shade[0], h: SIZE.shade[1], seed: 221,
    terrain: [{ t: 'rock', x: 1, y: 1, w: 44, h: 3 }, { t: 'rock', x: 1, y: 30, w: 44, h: 3 }],
    roads: [[[23, 1], [23, 32]], [[10, 16], [35, 16]], [[10, 16], [10, 14]], [[35, 16], [35, 14]]],
    huts,
    props: [{ t: 'sign', x: 21, y: 17, text: [`『${PLACES.shade.ko}』<br>${PLACES.shade.note}.`] }],
    npcs: [
      { x: 22, y: 31, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 7, when: () => !flag('cain_s7') && G.badges.length >= 7,
        lines: [
          '골목 아이: 「…그러니까 아무한테도 말 안 할게요. 약속해요.」',
          '카인: 「약속은 받지 않겠다. 값만 받아 두어라.」',
          '카인: 「…들으셨습니까. 숨기지 않겠습니다. 입을 막는 값이었습니다.」',
          '카인: 「저 아이가 본 것은 수레입니다. 보리와 못을 실은 수레요.」',
          '카인: 「왕도로 들어간 수레가 빈 채로 나오지 않았다 합니다. …그건 저도 몰랐습니다.」',
        ], },
      { x: 18, y: 16, dir: 'down', char: 'kid', script: 'town_incident',
        id: 'dark', who: '뒷골목 아이',
        lines: ['「밤마다 수레가 지나가요. 왕도 사람들 거.」', '「덮개를 씌웠는데 삐져나온 걸 봤어요. 쇠로 만든 못 같은 거.」', '「엄청 커요. 내 키만 해요.」'] },{ x: 27, y: 17, dir: 'down', char: 'villager', script: 'shade_guide' }],
    exits: EXITS.shade,
  });
  healHouse('shade_heal', 'shade', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('shade_market', 'shade', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'hyperpotion', 'fullrestore', 'paralyzeheal', 'awakening', 'revive']);
  guardianHall('hall_dark', 'dark', 'shade', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
  MAPS.shade_dice = genRoom({
    name: '노름막', w: 15, h: 11, doorX: 7,
    back: { to: 'shade', tx: 37, ty: 26 },
    props: [{ x: 4, y: 3, t: 'T' }, { x: 5, y: 3, t: 'T' },
            { x: 10, y: 2, t: 'c' }, { x: 11, y: 2, t: 'c' }],
    npcs: [
      { x: 4, y: 4, dir: 'down', char: 'trader', script: 'dice_host' },
      { x: 11, y: 3, dir: 'down', char: 'elder', script: 'dice_prize' },
    ],
    signs: [{ x: 4, y: 3, text: ['주사위 둘이 놓인 낡은 판.<br>구석에 노름돈이 흩어져 있다.'] }],
  });
}

/* ═══════════ 용의 성채 (수호자 · 드래곤) ═══════════ */

{
  const huts = [
    { x: 8, y: 10, w: 10, h: 6, door: 4, warp: { to: 'keep_heal', tx: 7, ty: 10 } },
    { x: 36, y: 10, w: 10, h: 6, door: 5, warp: { to: 'keep_market', tx: 7, ty: 9 } },
    { x: 20, y: 24, w: 14, h: 8, door: 6, warp: { to: 'hall_dragon', tx: 9, ty: 16 } },
  ];
  MAPS.dragonkeep = genMap({
    place: 'dragonkeep', w: SIZE.dragonkeep[0], h: SIZE.dragonkeep[1], seed: 231,
    terrain: [{ t: 'rock', x: 1, y: 1, w: 52, h: 4 }, { t: 'rock', x: 1, y: 35, w: 52, h: 4 }],
    roads: [[[27, 1], [27, 38]], [[12, 19], [41, 19]], [[12, 19], [12, 16]], [[41, 19], [41, 16]], [[1, 20], [27, 20]]],
    huts,
    events: [
        { x: 4, w: 1, y: 1, h: 38, script: 'road_gate',
          need: 7, back: 'left', who: '성채 문지기 쇠돌', sign: '용의 성채',
          when: () => G.badges.length < 7,
          lines: [
          '「성채는 증표 일곱부터 열어 주오.」',
          '「안쪽이 요즘 조용하지 않소. 밤마다 땅이 운다고들 하오.」',
          '「일곱을 채워 오시오. 그때는 묻지 않고 열겠소.」',
          ] },
    ],
    props: [{ t: 'sign', x: 25, y: 20, text: [`『${PLACES.dragonkeep.ko}』<br>${PLACES.dragonkeep.note}.<br>성벽 아래로 내려가는 계단이 있다.`] }],
    npcs: [
      { x: 26, y: 37, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 8, when: () => !flag('cain_s8') && G.badges.length >= 8,
        lines: [
          '카인: 「용의 성채까지 오셨군요. 여기서는 제가 할 일이 없습니다.」',
          '카인: 「…그러니 말씀드리겠습니다. 제가 센 것을 모아 보았습니다.」',
          '카인: 「강이 데워진 날, 불이 주저앉은 날, 보리가 멎은 날, 눈이 빨라진 날.」',
          '카인: 「전부 다른 날입니다. 그런데 거꾸로 세어 올라가면 한 밤에 모입니다.」',
          '카인: 「삼 년 전 그 밤에, 왕도의 사람들이 땅 밑에서 무언가를 열었습니다.」',
          '카인: 「저는 그 수레를 끌었습니다. 무엇을 실었는지는 몰랐습니다. …몰랐다고 해도 끌었지요.」',
          '카인: 「공께 가시겠지요. 말리지 않겠습니다. 말릴 자격이 없습니다.」',
        ], },{ x: 31, y: 20, dir: 'down', char: 'warrior', script: 'keep_guide' }],
    exits: EXITS.dragonkeep,
  });
  healHouse('keep_heal', 'dragonkeep', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('keep_market', 'dragonkeep', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'hyperpotion', 'fullrestore', 'antidote', 'paralyzeheal', 'awakening', 'burnheal', 'iceheal', 'revive']);
  guardianHall('hall_dragon', 'dragon', 'dragonkeep', ...(() => { const [x, y] = doorOf(huts[2]); return [x, y + 1]; })());
}

/* ═══════════ 왕도 가는 길 · 왕도 ═══════════ */

MAPS.kingsway = genMap({
  place: 'kingsway', w: SIZE.kingsway[0], h: SIZE.kingsway[1], seed: 241,
  terrain: [
    { t: 'rock', x: 3, y: 5, w: 14, h: 10 },
    { t: 'tall', x: 25, y: 6, w: 13, h: 10 },
    { t: 'rock', x: 25, y: 26, w: 13, h: 11 },
    { t: 'tall', x: 4, y: 28, w: 14, h: 10 },
    { t: 'rock', x: 10, y: 42, w: 22, h: 6 },
  ],
  roads: [[[21,14],[7,14]], [[21,36],[34,36]], [[21, 1], [21, 48]]],
  events: [
    { x: 1, w: 41, y: 46, h: 1, script: 'road_gate',
      need: 8, back: 'down', who: '왕도 길목 한서', sign: '왕도 가는 길',
      when: () => G.badges.length < 8,
      lines: [
      '「왕도로 가시겠다고.」',
      '「증표 여덟을 다 모은 사람만 들어갑니다. 그게 법이오.」',
      '「…솔직히 말하면, 여덟을 모은 사람도 안 들어가는 게 나을 거요.」',
      '「요새 그 안에서 나오는 수레가 하나도 비어 있지 않소.」',
      ] },
  ],
  props: [{ t: 'sign', x: 19, y: 20, text: [`『${PLACES.kingsway.ko}』<br>↑ ${PLACES.capital.ko}<br>마지막 고개다.`] }],
  npcs: [
    { x: 20, y: 9, dir: 'right', char: 'warrior', script: 'road_trainer',
      flag: 'kingsway_t0', when: () => !flag('kingsway_t0'),
      hello: '왕도 근위 한설: 「여기까지 온 챌린저라면… 시험해 볼 가치가 있겠군.」',
      trainer: { cls: '왕도 근위', name: '한설', icon: '🎖️', prize: 2400,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 823, lv: 50 }, { dex: 885, lv: 50 }, { dex: 832, lv: 51 }] } },
    { x: 21, y: 20, dir: 'left', char: 'warrior', script: 'road_trainer',
      flag: 'kingsway_t1', when: () => !flag('kingsway_t1'),
      hello: '왕도 근위 백랑: 「공을 뵙고 싶거든 나를 넘어라.」',
      trainer: { cls: '왕도 근위', name: '백랑', icon: '🎖️', prize: 2360,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 826, lv: 50 }, { dex: 836, lv: 51 }] } },
    { x: 20, y: 32, dir: 'right', char: 'priestess', script: 'road_trainer',
      flag: 'kingsway_t2', when: () => !flag('kingsway_t2'),
      hello: '왕실 무녀 초설: 「…돌아가세요. 그편이 낫습니다.」',
      trainer: { cls: '왕실 무녀', name: '초설', icon: '🔮', prize: 2440,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 855, lv: 51 }, { dex: 856, lv: 51 }] } },
    { x: 21, y: 42, dir: 'left', char: 'warrior', script: 'road_trainer',
      flag: 'kingsway_t3', when: () => !flag('kingsway_t3'),
      hello: '왕도 근위 철벽: 「마지막 관문이다!」',
      trainer: { cls: '왕도 근위', name: '철벽', icon: '🎖️', prize: 2500,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 823, lv: 51 }, { dex: 844, lv: 52 }, { dex: 832, lv: 52 }] } },],
  encounterRate: 0.2,
  exits: EXITS.kingsway,
});

{
  const huts = [
    { x: 8, y: 10, w: 10, h: 6, door: 4, warp: { to: 'cap_heal', tx: 7, ty: 10 } },
    { x: 38, y: 10, w: 10, h: 6, door: 5, warp: { to: 'cap_market', tx: 7, ty: 9 } },
    { x: 21, y: 24, w: 16, h: 9, door: 7, warp: { to: 'throne', tx: 11, ty: 20 } },
  ];
  MAPS.capital = genMap({
    place: 'capital', w: SIZE.capital[0], h: SIZE.capital[1], seed: 251,
    terrain: [{ t: 'rock', x: 1, y: 1, w: 54, h: 4 }],
    roads: [[[28, 1], [28, 38]], [[13, 19], [43, 19]], [[13, 19], [13, 16]], [[43, 19], [43, 16]]],
    huts,
    props: [{ t: 'sign', x: 26, y: 20, text: [`『${PLACES.capital.ko}』<br>${PLACES.capital.note}.`] }],
    npcs: [
      { x: 27, y: 37, dir: 'down', char: 'retainer', script: 'cain_errand',
        stage: 9, when: () => !flag('cain_s9') && G.badges.length >= 8,
        lines: [
          '카인: 「문 앞까지 오셨습니다.」',
          '카인: 「공께서는 기다리고 계십니다. 아주 오래 기다리셨습니다.」',
          '카인: 「벽화의 빈자리 말입니다. 가로 여섯 자, 세로 아홉 자.」',
          '카인: 「왕도 아래 문의 치수와 같습니다. 제가 재어 보았습니다.」',
          '카인: 「그 벽화를 그린 사람들은, 저 문에서 무엇이 나올지 알고 자리를 비워 두었던 겁니다.」',
          '카인: 「…이것을 받으십시오. 제가 할 수 있는 것이 이것뿐입니다.」',
        ],
        gift: [['master', 1], ['fullrestore', 3]], giftText: '마스터볼 1개와 회복약 3개를 받았다!', },{ x: 32, y: 20, dir: 'down', char: 'villager', script: 'cap_guide' }],
    exits: EXITS.capital,
  });
  healHouse('cap_heal', 'capital', ...(() => { const [x, y] = doorOf(huts[0]); return [x, y + 1]; })());
  market('cap_market', 'capital', ...(() => { const [x, y] = doorOf(huts[1]); return [x, y + 1]; })(),
    ['poke', 'great', 'ultra', 'hyperpotion', 'fullrestore', 'antidote', 'paralyzeheal', 'awakening', 'burnheal', 'iceheal', 'revive']);
  const [tx, ty] = doorOf(huts[2]);
  MAPS.throne = genRoom({
    name: '왕도 · 공의 방', w: 23, h: 21, doorX: 11,
    back: { to: 'capital', tx, ty: ty + 1 },
    props: [
      { x: 4, y: 5, t: 'R' }, { x: 18, y: 5, t: 'R' },
      { x: 4, y: 14, t: 'R' }, { x: 18, y: 14, t: 'R' },
    ],
    npcs: [
      { x: 11, y: 3, dir: 'down', char: 'lord', script: 'lord',
        when: () => !flag('lordBeaten') },
      { x: 8, y: 9, dir: 'right', char: 'retainer', script: 'retainer',
        when: () => !flag('lordBeaten') },
      { x: 14, y: 12, dir: 'left', char: 'rival', script: 'cap_rival',
        when: () => !flag('capRival') },
    ],
  });
}

/* ═══════════ 깊은 갱 아래층 ═══════════ */

MAPS.deepmine2 = genMap({
  place: 'deepmine2', w: SIZE.deepmine2[0], h: SIZE.deepmine2[1], seed: 301,
  base: '.', border: 'R',
  terrain: [
    { t: 'rock', x: 4, y: 4, w: 12, h: 9 },
    { t: 'rock', x: 22, y: 3, w: 13, h: 8 },
    { t: 'rock', x: 38, y: 6, w: 9, h: 10 },
    { t: 'rock', x: 5, y: 22, w: 13, h: 10 },
    { t: 'rock', x: 28, y: 24, w: 15, h: 10 },
    { t: 'water', x: 19, y: 16, w: 11, h: 7 },
  ],
  roads: [[[25, 1], [25, 14]], [[25, 24], [25, 36]], [[10, 20], [42, 20]]],
  items: [
    { x: 7, y: 14, id: 'fullrestore', n: 2, flag: 'kw_s1' },
    { x: 34, y: 36, id: 'master', n: 1, flag: 'kw_s2' },
    { x: 7, y: 12, id: 'fullrestore', n: 1, flag: 'sd_s1' },
    { x: 33, y: 36, id: 'revive', n: 2, flag: 'sd_s2' },
    { x: 7, y: 12, id: 'hyperpotion', n: 2, flag: 'nw_s1' },
    { x: 8, y: 14, id: 'hyperpotion', n: 2, flag: 'd2_potion' },
    { x: 42, y: 30, id: 'ultra', n: 5, flag: 'd2_balls' },
  ],
  npcs: [
    { x: 24, y: 8, dir: 'down', char: 'warrior', script: 'road_trainer',
      flag: 'd2_t0', when: () => !flag('d2_t0'),
      hello: '왕도 인부 — 「여긴 공의 작업장이다. 나가라!」',
      trainer: { cls: '왕도 인부', name: '곡괭이', icon: '⛏️', prize: 1500,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 838, lv: 28 }, { dex: 878, lv: 29 }] } },
    { x: 26, y: 19, dir: 'left', char: 'miner', script: 'road_trainer',
      flag: 'd2_t1', when: () => !flag('d2_t1'),
      hello: '왕도 인부 — 「본 것은 잊어라. 그게 서로 편해.」',
      trainer: { cls: '왕도 인부', name: '수레', icon: '⛏️', prize: 1600,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 848, lv: 28 }, { dex: 95, lv: 30 }] } },
    { x: 24, y: 28, dir: 'down', char: 'retainer', script: 'road_trainer',
      flag: 'd2_t2', when: () => !flag('d2_t2'),
      hello: '감독관 — 「공께서 맡기신 일이다. 방해하지 마라.」',
      trainer: { cls: '감독관', name: '쇠뿔', icon: '🛠️', prize: 2400,
        quote: '덤벼라!', loseQuote: '…졌군.',
        team: [{ dex: 630, lv: 29 }, { dex: 453, lv: 29 }, { dex: 95, lv: 31 }] } },
  ],
  events: [
    { x: 1, w: 49, y: 24, script: 'deep2_scene', flag: 'deep2Scene' },
  ],
  encounterRate: 0.18,
  exits: EXITS.deepmine2,
});

/* ═══════════ 선잠의 숲 안쪽 ═══════════ */

MAPS.weald2 = genMap({
  place: 'weald2', w: SIZE.weald2[0], h: SIZE.weald2[1], seed: 311,
  terrain: [
    { t: 'forest', x: 2, y: 2, w: 14, h: 12 },
    { t: 'forest', x: 28, y: 3, w: 14, h: 12 },
    { t: 'forest', x: 3, y: 22, w: 14, h: 11 },
    { t: 'forest', x: 27, y: 23, w: 14, h: 10 },
    { t: 'tall', x: 17, y: 6, w: 10, h: 9 },
    { t: 'tall', x: 17, y: 22, w: 10, h: 10 },
    { t: 'water', x: 18, y: 16, w: 9, h: 5 },
  ],
  roads: [[[22, 34], [22, 12]]],
  items: [{ x: 6, y: 18, id: 'fullrestore', n: 1, flag: 'w2_potion' }],
  events: [
    { x: 1, w: 43, y: 12, script: 'weald2_scene', flag: 'weald2Scene' },
  ],
  encounterRate: 0.19,
  exits: EXITS.weald2,
});

/* ═══════════ 심연의 제단 ═══════════ */

MAPS.abyss = genMap({
  place: 'abyss', w: SIZE.abyss[0], h: SIZE.abyss[1], seed: 261,
  base: '.', border: 'R', indoor: true,
  terrain: [
    { t: 'rock', x: 4, y: 4, w: 10, h: 8 },
    { t: 'rock', x: 30, y: 4, w: 10, h: 8 },
    { t: 'rock', x: 4, y: 23, w: 10, h: 8 },
    { t: 'rock', x: 30, y: 23, w: 10, h: 8 },
    { t: 'rock', x: 18, y: 15, w: 8, h: 6 },
  ],
  roads: [[[42, 18], [22, 18]], [[22, 18], [22, 26]]],
  events: [
    { x: 1, w: 43, y: 12, script: 'finale', flag: null }],
  exits: EXITS.abyss,
});

/* ═══════════ 검사 ═══════════ */

function validateMaps() {
  const errs = [];
  for (const [id, m] of Object.entries(MAPS)) {
    const w = m.tiles[0].length;
    m.tiles.forEach((r, y) => {
      if (r.length !== w) errs.push(`${id}: ${y}행 길이 ${r.length} ≠ ${w}`);
      for (const ch of r) if (!TILES[ch]) errs.push(`${id}: 알 수 없는 타일 '${ch}' (${y}행)`);
    });
    const pass = (x, y) => { const t = tileAt(m, x, y); return t && t.pass; };

    for (const wp of (m.warps || [])) {
      if (!pass(wp.x, wp.y)) errs.push(`${id}: 출구 (${wp.x},${wp.y}) 가 통행 불가`);
      const dst = MAPS[wp.to];
      if (!dst) { errs.push(`${id}: 출구 대상 '${wp.to}' 없음`); continue; }
      const dt = tileAt(dst, wp.tx, wp.ty);
      if (!dt || !dt.pass) errs.push(`${id}: 도착지 ${wp.to}(${wp.tx},${wp.ty}) 가 통행 불가`);
    }
    for (const n of (m.npcs || [])) {
      if (!pass(n.x, n.y)) errs.push(`${id}: NPC (${n.x},${n.y}) 가 통행 불가 타일 위`);
      if (!SCRIPTS[n.script]) errs.push(`${id}: NPC 스크립트 '${n.script}' 없음`);
    }
    for (const it of (m.items || [])) {
      if (!pass(it.x, it.y)) errs.push(`${id}: 아이템 (${it.x},${it.y}) 가 통행 불가`);
      if (!FIELD_ITEMS[it.id]) errs.push(`${id}: 알 수 없는 도구 '${it.id}'`);
    }
    const evSeen = new Map();
    for (const ev of (m.events || [])) {
      if (!pass(ev.x, ev.y)) errs.push(`${id}: 이벤트 (${ev.x},${ev.y}) 가 통행 불가`);
      if (!SCRIPTS[ev.script]) errs.push(`${id}: 이벤트 스크립트 '${ev.script}' 없음`);
      const ew = ev.w || 1, eh = ev.h || 1;

      // 같은 칸을 두 사건이 나눠 갖지 않는지.
      // 겹치면 앞에 쌓인 것만 뜨고 뒤에 쌓인 것은 영영 안 뜼다.
      // 띄끼리 십자로 엇갈리면 한 칸은 어차피 겹친다. 그건 탈이 아니다.
      // 진짜 탈은 '닿는 칸이 하나도 남지 않아' 영영 안 뜼는 것이다.
      let own = 0, hidBy = null;
      for (let y = ev.y; y < ev.y + eh; y++) {
        for (let x = ev.x; x < ev.x + ew; x++) {
          if (!pass(x, y)) continue;
          const k = x + ',' + y;
          const first = evSeen.get(k);
          if (!first) { evSeen.set(k, ev.script); own++; }
          else if (first !== ev.script) hidBy = first;
          else own++;
        }
      }
      if (!own && hidBy) {
        errs.push(`${id}: 사건 '${ev.script}' 은 '${hidBy}' 에 온통 가려 영영 뜨지 않는다`);
      }

      // 띄로 깔은 사건(w 가 있는 것)은 걸어갈 수 있는 폭을 다 덮어야 한다.
      // 한 칸이라도 비면 그리로 비껴 지나가 중요한 장면을 통째로 못 본다.
      if (ew > 1 || eh > 1) {
        const mh = m.tiles.length;
        if (ew >= eh) {
          // 가로로 누운 띄 — 같은 줄에 더 걸어갈 칸이 있으면 새는 것
          for (let y = ev.y; y < ev.y + eh; y++) {
            const leak = [];
            for (let x = 0; x < w; x++) {
              if (x >= ev.x && x < ev.x + ew) continue;
              if (pass(x, y)) leak.push(x);
            }
            if (leak.length) {
              errs.push(`${id}: 사건 '${ev.script}' 를 y=${y} 의 x=${leak.join(',')} 로 비껴 갈 수 있다`);
            }
          }
        } else {
          // 세로로 선 띄
          for (let x = ev.x; x < ev.x + ew; x++) {
            const leak = [];
            for (let y = 0; y < mh; y++) {
              if (y >= ev.y && y < ev.y + eh) continue;
              if (pass(x, y)) leak.push(y);
            }
            if (leak.length) {
              errs.push(`${id}: 사건 '${ev.script}' 를 x=${x} 의 y=${leak.join(',')} 로 비껴 갈 수 있다`);
            }
          }
        }
      }
    }
    for (const e of (m.encounters || [])) {
      if (!DATA.species[String(e.dex)]) errs.push(`${id}: 조우표에 없는 종 #${e.dex}`);
    }
    for (const s of (m.signs || [])) {
      if (pass(s.x, s.y)) errs.push(`${id}: 표지판 (${s.x},${s.y}) 이 통행 가능 — 지나칠 수 있다`);
    }

    // 맵 안에서 실제로 걸어 닿는지 (생성기로 만든 큰 맵은 섬이 생기기 쉽다)
    const entry = (m.warps && m.warps[0]) ? [m.warps[0].x, m.warps[0].y] : null;
    if (entry) {
      for (const bad of checkWalkable(m, entry)) {
        errs.push(`${id}: 걸어서 닿지 않음 — ${bad}`);
      }
    }
  }
  return errs;
}
