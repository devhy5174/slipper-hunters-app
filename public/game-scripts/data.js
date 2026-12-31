// ============================================================
// src/data/data.js
// 몬스터·보스·던전·캐릭터·직업·신발·상점 데이터와 이미지 로딩.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

// 밸런스 별칭 (balance.ts가 원본)
var SKILLS = BALANCE.skills;
var TRANSFORM_LEVEL = BALANCE.transformLevel;
var TRANSFORM_DMG_MUL = BALANCE.transformDamageMul;
var HERO_MAX_HP = BALANCE.heroMaxHp;
var HERO_SPEED = BALANCE.heroSpeed;
var TOUCH_DAMAGE = BALANCE.touchDamage;
var SPIT_RANGE = BALANCE.spitRange;
var SPIT_COOLDOWN = BALANCE.spitCooldown;
var SPIT_ANIM_T = BALANCE.spitAnimT;
var SPIT_FIRE_AT = BALANCE.spitFireAt;
var SPIT_PROJ_SPEED = BALANCE.spitProjSpeed;
var SPITTER_CAP = BALANCE.spitterCap;
var QUEEN_RANGE = BALANCE.queenRange;
var QUEEN_THROW_CD = BALANCE.queenThrowCd;
var QUEEN_THROW_T = BALANCE.queenThrowT;
var QUEEN_THROW_FIRE_AT = BALANCE.queenThrowFireAt;
var QUEEN_BLOB_SPEED = BALANCE.queenBlobSpeed;
var QUEEN_SUMMON_CD = BALANCE.queenSummonCd;
var QUEEN_SUMMON_T = BALANCE.queenSummonT;
var QUEEN_SUMMON_FIRE_AT = BALANCE.queenSummonFireAt;

// ---------- sprites (existing processed frames, used exactly as-is) ----------
var HERO_FRAMES = {
  idle: ["idle-1", "idle-2"],
  walk: ["walk-1", "walk-2", "walk-3", "walk-4"],
  attack: ["attack-1", "attack-2", "attack-3", "attack-4"],
  hit: ["hit-1", "hit-2"],
  wave: ["wave-1", "wave-2"],
  kick: ["kick-1", "kick-2", "kick-3", "kick-4"],
  cast: ["cast-1", "cast-2", "cast-3", "cast-4"],
  spin: ["spin-1", "spin-2", "spin-3", "spin-4", "spin-5"],
};
var MON_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"],
};
var BOSS_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  jump: ["jump-1", "jump-2", "jump-3"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"],
};
var QUEEN_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  throw: ["throw-1", "throw-2", "throw-3"],
  summon: ["summon-1", "summon-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"],
};
var NEW_MON_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  special: ["special-1", "special-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"],
};
// 신발장 슬리퍼 몬스터: 3줄째가 사망 연출 4프레임이다
// (맞기 -> 끈 떨어지기/털 터지기/굽 부러지기 -> 어지러움 -> 반짝이며 사라짐).
// hit-1/death-1은 같은 "맞기" 그림을 쓴다.
var SLIPPER_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  special: ["special-1", "special-2"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2", "death-3", "death-4"],
};
// 왕슬리퍼 보스: special-1 높이 점프, special-2 내려찍기,
// move-3 회전, move-4 착지. 평소 이동은 move-1/2 + 통통(idle-2) + 착지.
var KINGSLIPPER_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "idle-2", "move-4"],
  special: ["special-1", "special-2"],
  spin: ["move-3"],
  land: ["move-4"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2", "death-3", "death-4"],
};
var SPIT_FRAMES = {
  idle: ["idle-1", "idle-2"],
  move: ["move-1", "move-2", "move-3", "move-4"],
  spit: ["spit-1", "spit-2", "spit-3"],
  hit: ["hit-1", "hit-2"],
  death: ["death-1", "death-2"],
};
// Jelly types. The uploaded sheets were used exactly as drawn: only the
// magenta background was keyed out, then frames were cropped and aligned
// by body centre + ground baseline (anchorX / baseline in canvas px).
// drawW is the full canvas width on screen; body size differs per type.
var MONSTER_TYPES = {
  normal: {
    name: "보라 젤리",
    dir: "assets/monster",
    frames: MON_FRAMES,
    canvasW: 340,
    canvasH: 285,
    anchorX: 170,
    baseline: 278,
    drawW: 86,
    centerOff: 30,
    touchR: 48,
    sepR: 52,
    hpBarW: 46,
    hpColor: "#a06bff",
    ring: "rgba(196,166,255,.9)",
    floater: "#c4a6ff",
    burst: ["#ffffff", "#d8c2ff", "#c9a7ff", "#fff3b0"],
    hpMul: 1,
    speedMul: 1,
    knockMul: 1,
    stunMul: 1,
    deathSfx: "monsterDeath",
    flipRight: true,
    hopRate: 1,
  },
  fast: {
    name: "빠른 젤리",
    dir: "assets/monster-fast",
    frames: MON_FRAMES,
    canvasW: 352,
    canvasH: 242,
    anchorX: 176,
    baseline: 234,
    drawW: 70,
    centerOff: 20,
    touchR: 40,
    sepR: 44,
    hpBarW: 38,
    hpColor: "#2ee6a8",
    ring: "rgba(94,234,212,.9)",
    floater: "#5eead4",
    burst: ["#ffffff", "#a7f3d0", "#2ee6a8", "#fff3b0"],
    hpMul: 0.65,
    speedMul: 1.7,
    knockMul: 1.15,
    stunMul: 1.1,
    deathSfx: "fastDeath",
    flipRight: true,
    hopRate: 1.45,
  },
  tank: {
    name: "단단 젤리",
    dir: "assets/monster-tank",
    frames: MON_FRAMES,
    canvasW: 346,
    canvasH: 291,
    anchorX: 173,
    baseline: 283,
    drawW: 95,
    centerOff: 32,
    touchR: 56,
    sepR: 68,
    hpBarW: 58,
    hpColor: "#38bdf8",
    ring: "rgba(125,211,252,.9)",
    floater: "#7dd3fc",
    burst: ["#ffffff", "#bae6fd", "#38bdf8", "#fff3b0"],
    hpMul: 2.6,
    speedMul: 0.55,
    knockMul: 0.35,
    stunMul: 0.45,
    deathSfx: "tankDeath",
    flipRight: true,
    hopRate: 0.62,
  },
  spit: {
    name: "뱉는 젤리",
    dir: "assets/monster-spit",
    frames: SPIT_FRAMES,
    canvasW: 464,
    canvasH: 250,
    anchorX: 177,
    baseline: 242,
    drawW: 113,
    centerOff: 28,
    touchR: 44,
    sepR: 50,
    hpBarW: 46,
    hpColor: "#ff6bb5",
    ring: "rgba(255,158,199,.9)",
    floater: "#ff9ec7",
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 1.15,
    speedMul: 0.85,
    knockMul: 0.9,
    stunMul: 0.9,
    deathSfx: "spitDeath",
    flipRight: false,
    hopRate: 0.9,
  },
  gold: {
    name: "황금 젤리",
    dir: "assets/monster-gold",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 88,
    centerOff: 30,
    touchR: 42,
    sepR: 46,
    hpBarW: 44,
    hpColor: "#ffd23e",
    ring: "rgba(255,210,62,.95)",
    floater: "#ffd23e",
    burst: ["#ffffff", "#fff3b0", "#ffd23e", "#ffb703"],
    hpMul: 0.9,
    speedMul: 1.55,
    knockMul: 1.1,
    stunMul: 1,
    deathSfx: "fastDeath",
    flipRight: true,
    hopRate: 1.5,
  },
  split: {
    name: "분열 젤리",
    dir: "assets/monster-split",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 90,
    centerOff: 30,
    touchR: 46,
    sepR: 50,
    hpBarW: 46,
    hpColor: "#c084fc",
    ring: "rgba(192,132,252,.9)",
    floater: "#d8b4fe",
    burst: ["#ffffff", "#e9d5ff", "#c084fc", "#fff3b0"],
    hpMul: 1.35,
    speedMul: 0.95,
    knockMul: 0.9,
    stunMul: 0.9,
    deathSfx: "monsterDeath",
    flipRight: true,
    hopRate: 1,
  },
  splitMini: {
    name: "작은 분열 젤리",
    dir: "assets/monster-split",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 54,
    centerOff: 18,
    touchR: 34,
    sepR: 38,
    hpBarW: 32,
    hpColor: "#c084fc",
    ring: "rgba(192,132,252,.9)",
    floater: "#d8b4fe",
    burst: ["#ffffff", "#e9d5ff", "#c084fc", "#fff3b0"],
    hpMul: 0.4,
    speedMul: 1.35,
    knockMul: 1.2,
    stunMul: 1.1,
    deathSfx: "fastDeath",
    flipRight: true,
    hopRate: 1.4,
  },
  boom: {
    name: "자폭 젤리",
    dir: "assets/monster-boom",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 90,
    centerOff: 30,
    touchR: 46,
    sepR: 50,
    hpBarW: 46,
    hpColor: "#ff4d6d",
    ring: "rgba(255,77,109,.95)",
    floater: "#ff8fab",
    burst: ["#ffffff", "#ffd9ec", "#ff4d6d", "#ffb703"],
    hpMul: 1.1,
    speedMul: 1.05,
    knockMul: 0.9,
    stunMul: 0.9,
    deathSfx: "spitDeath",
    flipRight: true,
    hopRate: 1.1,
  },
  bigtank: {
    name: "탱크 젤리",
    dir: "assets/monster-bigtank",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 118,
    centerOff: 40,
    touchR: 62,
    sepR: 76,
    hpBarW: 64,
    hpColor: "#94a3b8",
    ring: "rgba(148,163,184,.95)",
    floater: "#cbd5e1",
    burst: ["#ffffff", "#e2e8f0", "#94a3b8", "#fff3b0"],
    hpMul: 4.2,
    speedMul: 0.42,
    knockMul: 0.22,
    stunMul: 0.35,
    deathSfx: "tankDeath",
    flipRight: true,
    hopRate: 0.55,
  },
  zombie: {
    name: "좀비 젤리",
    dir: "assets/monster-zombie",
    frames: NEW_MON_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 92,
    centerOff: 30,
    touchR: 48,
    sepR: 52,
    hpBarW: 48,
    hpColor: "#84cc16",
    ring: "rgba(132,204,22,.9)",
    floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#84cc16", "#fff3b0"],
    hpMul: 2.2,
    speedMul: 0.62,
    knockMul: 0.55,
    stunMul: 0.6,
    deathSfx: "tankDeath",
    flipRight: true,
    hopRate: 0.7,
  },
  // ----- 신발장 슬리퍼 몬스터 (시트 그대로, 마젠타 제거+4x3 자르기+바닥선 정렬) -----
  slipper: {
    name: "슬리퍼 몬스터",
    dir: "assets/monster-slipper",
    frames: SLIPPER_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 92,
    centerOff: 26,
    touchR: 48,
    sepR: 54,
    hpBarW: 46,
    hpColor: "#84cc16",
    ring: "rgba(185,230,46,.9)",
    floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#b9e62e", "#fff3b0"],
    hpMul: 1,
    speedMul: 1,
    knockMul: 1,
    stunMul: 1,
    deathSfx: "monsterDeath",
    flipRight: true,
    hopRate: 1.1,
    deathSeq: true,
  },
  flip: {
    name: "쪼리 몬스터",
    dir: "assets/monster-flip",
    frames: SLIPPER_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 84,
    centerOff: 24,
    touchR: 42,
    sepR: 46,
    hpBarW: 40,
    hpColor: "#ff6bb5",
    ring: "rgba(255,107,181,.9)",
    floater: "#ff9ec7",
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 0.65,
    speedMul: 1.65,
    knockMul: 1.15,
    stunMul: 1.1,
    deathSfx: "fastDeath",
    flipRight: true,
    hopRate: 1.5,
    deathSeq: true,
  },
  ugg: {
    name: "어그 슬리퍼 몬스터",
    dir: "assets/monster-ugg",
    frames: SLIPPER_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 106,
    centerOff: 30,
    touchR: 58,
    sepR: 72,
    hpBarW: 60,
    hpColor: "#d6a35c",
    ring: "rgba(214,163,92,.95)",
    floater: "#f2cf9b",
    burst: ["#ffffff", "#fff7e6", "#e8c48f", "#fff3b0"],
    hpMul: 3.2,
    speedMul: 0.5,
    knockMul: 0.3,
    stunMul: 0.4,
    deathSfx: "tankDeath",
    flipRight: true,
    hopRate: 0.6,
    deathSeq: true,
  },
  heel: {
    name: "하이힐 몬스터",
    dir: "assets/monster-heel",
    frames: SLIPPER_FRAMES,
    canvasW: 360,
    canvasH: 320,
    anchorX: 180,
    baseline: 308,
    drawW: 88,
    centerOff: 34,
    touchR: 46,
    sepR: 50,
    hpBarW: 44,
    hpColor: "#ff4d6d",
    ring: "rgba(255,77,109,.95)",
    floater: "#ff8fab",
    burst: ["#ffffff", "#ffd9ec", "#ff4d6d", "#ffd23e"],
    hpMul: 1.25,
    speedMul: 0.95,
    knockMul: 0.9,
    stunMul: 0.9,
    deathSfx: "spitDeath",
    flipRight: true,
    hopRate: 1.05,
    deathSeq: true,
  },
};
// Bosses render ~1.3x larger than the first sizing (drawW / centerOff /
// touchR / sepR below already include that factor; HP, speed and pattern
// timings are untouched). bossCapScale() caps the on-screen body width
// at 40% of the arena width so a narrow screen is never covered.
// Two bosses alternate every minute: the king leaps onto a telegraphed
// ring, the queen keeps her distance, throws a 3-blob spread and
// summons small jellies. Her sheet was used exactly as drawn too —
// magenta keyed out, frames cropped/aligned by body centre + baseline.
// Her canvas is wider because throw-2 carries the blob beside her.
var BOSS_DEFS = {
  king: {
    name: "젤리왕",
    dir: "assets/boss",
    frames: BOSS_FRAMES,
    canvasW: 380,
    canvasH: 330,
    anchorX: 190,
    baseline: 321,
    drawW: 202,
    centerOff: 68,
    touchR: 91,
    sepR: 114,
    hpBarW: 0,
    hpColor: "#ff4d6d",
    ring: "rgba(255,210,62,.95)",
    floater: "#ffd23e",
    burst: ["#ffffff", "#d8c2ff", "#c9a7ff", "#fff3b0"],
    hpMul: 1,
    speedMul: 1,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: true,
    hopRate: 0.8,
  },
  queen: {
    name: "젤리 여왕",
    dir: "assets/boss-queen",
    frames: QUEEN_FRAMES,
    canvasW: 470,
    canvasH: 312,
    anchorX: 185,
    baseline: 300,
    drawW: 293,
    centerOff: 62,
    touchR: 91,
    sepR: 114,
    hpBarW: 0,
    hpColor: "#ff6bb5",
    ring: "rgba(255,158,199,.95)",
    floater: "#ff9ec7",
    bodyFrac: 0.46,
    burst: ["#ffffff", "#ffd9ec", "#ff6bb5", "#fff3b0"],
    hpMul: 1,
    speedMul: 1,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: false,
    hopRate: 0.8,
  },
  dragon: {
    name: "용 젤리",
    dir: "assets/boss-dragon",
    frames: NEW_MON_FRAMES,
    canvasW: 440,
    canvasH: 370,
    anchorX: 220,
    baseline: 358,
    drawW: 218,
    centerOff: 73,
    touchR: 94,
    sepR: 117,
    hpBarW: 0,
    hpColor: "#22c55e",
    ring: "rgba(255,122,26,.95)",
    floater: "#ffb703",
    burst: ["#ffffff", "#ffedd5", "#ff7a1a", "#22c55e"],
    hpMul: 1,
    speedMul: 0.92,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: true,
    hopRate: 0.8,
  },
  pirate: {
    name: "해적 젤리",
    dir: "assets/boss-pirate",
    frames: NEW_MON_FRAMES,
    canvasW: 440,
    canvasH: 370,
    anchorX: 220,
    baseline: 358,
    drawW: 218,
    centerOff: 73,
    touchR: 94,
    sepR: 117,
    hpBarW: 0,
    hpColor: "#38bdf8",
    ring: "rgba(56,189,248,.95)",
    floater: "#7dd3fc",
    burst: ["#ffffff", "#e0f2fe", "#38bdf8", "#ffd23e"],
    hpMul: 1,
    speedMul: 0.95,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: true,
    hopRate: 0.8,
  },
  zombieking: {
    name: "좀비왕 젤리",
    dir: "assets/boss-zombieking",
    frames: NEW_MON_FRAMES,
    canvasW: 440,
    canvasH: 370,
    anchorX: 220,
    baseline: 358,
    drawW: 218,
    centerOff: 73,
    touchR: 94,
    sepR: 117,
    hpBarW: 0,
    hpColor: "#84cc16",
    ring: "rgba(132,204,22,.95)",
    floater: "#bef264",
    burst: ["#ffffff", "#ecfccb", "#84cc16", "#c084fc"],
    hpMul: 1,
    speedMul: 0.88,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: true,
    hopRate: 0.75,
  },
  kingslipper: {
    name: "왕슬리퍼",
    dir: "assets/boss-kingslipper",
    frames: KINGSLIPPER_FRAMES,
    canvasW: 440,
    canvasH: 370,
    anchorX: 220,
    baseline: 358,
    drawW: 229,
    centerOff: 70,
    touchR: 94,
    sepR: 117,
    hpBarW: 0,
    hpColor: "#ffd23e",
    ring: "rgba(255,210,62,.95)",
    floater: "#ffd23e",
    burst: ["#ffffff", "#fff3b0", "#ffd23e", "#ff6bb5"],
    hpMul: 1,
    speedMul: 1,
    knockMul: 0.16,
    stunMul: 0.3,
    deathSfx: "bossDeath",
    flipRight: true,
    hopRate: 0.8,
    deathSeq: true,
  },
};
// 던전 5개: 라임 들판부터 차례로 열고, 앞 던전 보스를 잡으면 다음이 열린다.
// 황금 젤리는 모든 던전 보너스. bg = 배경 테마 색.
// hpMul=몬스터 체력 배율, bossHp=첫 보스 체력,
// speedMul=몬스터·보스 이동 속도 배율, attackCdMul=공격 간격 배율(작을수록 자주 공격).
// signature = 그 던전을 골랐다는 게 시작하자마자 보이게 첫 스폰에 섞는 대표 젤리.
// 배경은 폰에서도 한눈에 구분되게 색을 확실히 벌렸다 (보라/파랑/초록/빨강).
var DUNGEONS = {
  field: {
    name: "라임 들판",
    monsters: ["normal", "fast", "tank", "spit"],
    bosses: ["king", "queen"],
    signature: null,
    hpMul: 1.0,
    bossHp: 3500,
    speedMul: 1.0,
    attackCdMul: 1.0,
    bg: {
      top: "#463a75",
      mid: "#2e2650",
      bot: "#211a3d",
      pool: "rgba(124,58,237,.30)",
      pool2: "rgba(185,230,46,.16)",
      ring: "rgba(185,230,46,.38)",
    },
  },
  pirate: {
    name: "해적 바다",
    monsters: ["normal", "fast", "split", "boom", "spit"],
    bosses: ["pirate"],
    signature: "split",
    hpMul: 1.3,
    bossHp: 4500,
    speedMul: 1.06,
    attackCdMul: 0.92,
    bg: {
      top: "#14507a",
      mid: "#0d3554",
      bot: "#082238",
      pool: "rgba(56,189,248,.36)",
      pool2: "rgba(255,210,62,.14)",
      ring: "rgba(56,189,248,.48)",
    },
  },
  zombie: {
    name: "좀비 묘지",
    monsters: ["normal", "fast", "zombie", "tank", "bigtank"],
    bosses: ["zombieking"],
    signature: "zombie",
    hpMul: 1.6,
    bossHp: 5500,
    speedMul: 1.12,
    attackCdMul: 0.86,
    bg: {
      top: "#33512c",
      mid: "#223a20",
      bot: "#152615",
      pool: "rgba(132,204,22,.32)",
      pool2: "rgba(192,132,252,.16)",
      ring: "rgba(132,204,22,.45)",
    },
  },
  volcano: {
    name: "용의 화산",
    monsters: ["normal", "fast", "boom", "bigtank", "spit"],
    bosses: ["dragon"],
    signature: "boom",
    hpMul: 2.0,
    bossHp: 7000,
    speedMul: 1.18,
    attackCdMul: 0.8,
    bg: {
      top: "#6e2b1e",
      mid: "#4a1e16",
      bot: "#2e130e",
      pool: "rgba(255,122,26,.38)",
      pool2: "rgba(255,210,62,.16)",
      ring: "rgba(255,122,26,.50)",
    },
  },
  // 신발장: 기본 젤리 없이 슬리퍼 몬스터만 (황금 젤리 보너스는 공통 유지).
  // 배경은 따뜻한 나무 신발장 + 금빛 테마.
  shoe: {
    name: "신발장",
    monsters: ["slipper", "flip", "ugg", "heel"],
    bosses: ["kingslipper"],
    signature: "flip",
    hpMul: 2.4,
    bossHp: 8500,
    speedMul: 1.24,
    attackCdMul: 0.74,
    bg: {
      top: "#5a3d22",
      mid: "#3d2817",
      bot: "#281809",
      pool: "rgba(255,210,62,.34)",
      pool2: "rgba(255,107,181,.15)",
      ring: "rgba(255,210,62,.48)",
    },
  },
};
var DUNGEON_STORAGE_KEY = "hy-slipper-hunters-dungeon";
var currentDungeon = "field";
try {
  var savedDungeon = window.localStorage.getItem(DUNGEON_STORAGE_KEY);
  if (savedDungeon && DUNGEONS[savedDungeon]) currentDungeon = savedDungeon;
} catch (err) {
  /* storage unavailable: keep the field */
}
var DUNGEON_ORDER = ["field", "pirate", "zombie", "volcano", "shoe"];
function dungeonDef() {
  return DUNGEONS[currentDungeon];
}
function dungeonAttackCd(sec) {
  return sec * (dungeonDef().attackCdMul || 1);
}
var BOSS_DEF = BOSS_DEFS.king;
function monDef(m) {
  return m.isBoss
    ? BOSS_DEFS[m.bossKind || "king"]
    : MONSTER_TYPES[m.type || "normal"];
}
// Screen-size cap for the enlarged bosses: the body (not the full
// sprite canvas, which carries empty margin / the queen's blob) may
// take at most 40% of the arena width. At phone width (390) the full
// 1.3x size fits under the cap; only narrower arenas scale the boss
// back down, and every size-derived value (draw, centre, touch and
// separation radii) goes through this factor so they stay in sync.
// W / SF are declared with the canvas sizing below; this only runs
// during play, after resize() has set them.
function bossCapScale(m) {
  if (!m || !m.isBoss || !W || !SF) return 1;
  var def = monDef(m);
  var bodyW = def.drawW * SF * (def.bodyFrac || 0.72);
  var capW = W * 0.4;
  return bodyW > capW ? capW / bodyW : 1;
}
// Four selectable heroes: identical stats/skills/cooldowns, only the
// sprite set and effect colors differ. The silver ponytail and blonde
// long-hair frames use a wider canvas (264 vs 226) so hair and motion
// marks are never clipped; height, baseline and in-game scale match
// hero 1 exactly.
var PALETTES = {
  brown: {
    star: "#ffd23e",
    starLight: "#ffe98a",
    starPale: "#fff3b0",
    starDeep: "#ffb703",
    starRing: "rgba(255,210,62,.95)",
    starFlash: "rgba(255,210,62,.85)",
    light: "#b9e62e",
    lightLight: "#dcf78a",
    lightPale: "#eaffb0",
    lightDeep: "#7fb80e",
    lightRing: "rgba(185,230,46,.9)",
    lightFlash: "rgba(185,230,46,.8)",
    impactAlt: "#ffd23e",
    impactFlash: "rgba(255,243,176,.85)",
  },
  silver: {
    star: "#c9a7ff",
    starLight: "#e6dcff",
    starPale: "#f4efff",
    starDeep: "#8b5cf6",
    starRing: "rgba(201,167,255,.95)",
    starFlash: "rgba(201,167,255,.85)",
    light: "#2ee6a8",
    lightLight: "#a7f3d0",
    lightPale: "#d1fae5",
    lightDeep: "#0ea47a",
    lightRing: "rgba(94,234,212,.92)",
    lightFlash: "rgba(46,230,168,.8)",
    impactAlt: "#c9a7ff",
    impactFlash: "rgba(230,220,255,.85)",
  },
  boy: {
    star: "#4da3ff",
    starLight: "#a5d8ff",
    starPale: "#e0f2fe",
    starDeep: "#2563eb",
    starRing: "rgba(77,163,255,.95)",
    starFlash: "rgba(77,163,255,.85)",
    light: "#3ddc84",
    lightLight: "#a7f3c9",
    lightPale: "#dcfce7",
    lightDeep: "#16a34a",
    lightRing: "rgba(61,220,132,.92)",
    lightFlash: "rgba(61,220,132,.8)",
    impactAlt: "#4da3ff",
    impactFlash: "rgba(224,242,254,.85)",
  },
  blonde: {
    star: "#ff6bb5",
    starLight: "#ffb3d9",
    starPale: "#ffd9ec",
    starDeep: "#e84393",
    starRing: "rgba(255,107,181,.95)",
    starFlash: "rgba(255,107,181,.85)",
    light: "#ffab5e",
    lightLight: "#ffd9a8",
    lightPale: "#fff0d6",
    lightDeep: "#e07b2a",
    lightRing: "rgba(255,171,94,.92)",
    lightFlash: "rgba(255,171,94,.8)",
    impactAlt: "#ff6bb5",
    impactFlash: "rgba(255,217,236,.85)",
  },
};
var QUEEN_BURST_PALETTE = {
  star: "#ff6bb5",
  starLight: "#ffb3d9",
  starPale: "#ffd9ec",
  starDeep: "#e84393",
  starRing: "rgba(255,107,181,.95)",
  light: "#ffd23e",
};
function bossBurstPalette(m) {
  return m.bossKind === "queen" ? QUEEN_BURST_PALETTE : PALETTES.brown;
}
var CHARACTERS = {
  // 던지는 슬리퍼 그림은 캐릭터가 아니라 고른 디자인(SLIPPER_DESIGNS)을 쓴다
  brown: { dir: "assets/frames", canvasW: 226, palette: PALETTES.brown },
  silver: { dir: "assets/frames2", canvasW: 264, palette: PALETTES.silver },
  // boy frames: basic sheet is side-view, skill sheet more front-facing,
  // kept exactly as supplied (magenta keyed out only), same height/baseline
  boy: { dir: "assets/frames3", canvasW: 280, palette: PALETTES.boy },
  // blonde frames: long wavy hair on the wider 264 canvas, magenta keyed
  // out only, same height/baseline as the other heroes
  blonde: { dir: "assets/frames4", canvasW: 264, palette: PALETTES.blonde },
};
var CHAR_STORAGE_KEY = "hy-mini-hunt-character";
var currentChar = "brown";
try {
  var savedChar = window.localStorage.getItem(CHAR_STORAGE_KEY);
  if (savedChar && CHARACTERS[savedChar]) currentChar = savedChar;
} catch (err) {
  /* storage unavailable: keep the default hero */
}
// 직업 표시 정보 (수치는 BALANCE.jobs). 직업감은 이름·아이콘·기본 공격
// 이펙트·능력치·전용 카드로 낸다. 네 직업 모두 포즈 시트가 따로 있다.
// color/ring = 직업 빛 색. 무기는 빛(궤적·글로우)으로 구분하고,
// 날아가는 슬리퍼 그림은 아래 SLIPPER_DESIGNS에서 고른 디자인을 쓴다.
// skillName/skillLabel = 2번 버튼 직업 스킬 이름(버튼/접근성),
// starName/starLabel/starIcon = 3번 버튼(별 마법 대체) 이름·아이콘,
// defenseName/defenseLabel/defenseIcon = 4번 방어 스킬 이름·아이콘
// (마법사는 캐릭터 빛 색을 앞에 붙여 defenseName()이 만든다),
// cardName/cardIcon = 레벨업 직업 스킬 강화 카드 표시.
var JOB_DEFS = {
  warrior: {
    name: "전사",
    weapon: "왕슬리퍼",
    color: "#ffd23e",
    ring: "rgba(255,210,62,.95)",
    skillName: "왕슬리퍼 내려찍기",
    skillLabel: "내려찍기",
    starName: "왕슬리퍼 회전 베기",
    starLabel: "회전<br />베기",
    starIcon: "↻",
    defenseName: "왕슬리퍼 방패돌진",
    defenseLabel: "방패돌진",
    defenseIcon: "♛",
    spinName: "왕슬리퍼 땅찍기",
    spinLabel: "왕슬리퍼<br />땅찍기",
    spinIcon: "♛",
    ultName: "거대 왕슬리퍼",
    ultLabel: "거대<br />왕슬리퍼",
    ultIcon: "♛",
    cardName: "내려찍기 강화",
    cardIcon: "♛",
    cardColor: "#ffd23e",
  }, // 금빛
  archer: {
    name: "궁수",
    weapon: "슬리퍼 화살",
    color: "#2ee6a8",
    ring: "rgba(46,230,168,.95)",
    skillName: "관통 화살",
    skillLabel: "관통화살",
    starName: "빛화살 난사",
    starLabel: "빛화살<br />난사",
    starIcon: "➹",
    defenseName: "민트 회전방패",
    defenseLabel: "회전방패",
    defenseIcon: "◎",
    spinName: "슬리퍼 화살비",
    spinLabel: "슬리퍼<br />화살비",
    spinIcon: "➶",
    ultName: "민트 빛 화살 폭풍",
    ultLabel: "빛 화살<br />폭풍",
    ultIcon: "➶",
    cardName: "관통 화살 강화",
    cardIcon: "➶",
    cardColor: "#2ee6a8",
  }, // 민트빛
  mage: {
    name: "마법사",
    weapon: "별슬리퍼",
    color: "#a78bfa",
    ring: "rgba(167,139,250,.95)",
    skillName: "강화 별비",
    skillLabel: "강화별비",
    starName: "별 마법",
    starLabel: "별 마법",
    starIcon: "★",
    defenseName: "빛 순간이동",
    defenseLabel: "순간이동",
    defenseIcon: "✦",
    spinName: "회전 땅찍기",
    spinLabel: "회전<br />땅찍기",
    spinIcon: "◎",
    ultName: "필살기",
    ultLabel: "필살기",
    ultIcon: "✦",
    cardName: "별비 스킬 강화",
    cardIcon: "★",
    cardColor: "#c9a7ff",
  }, // 보랏빛
  bomber: {
    name: "폭탄술사",
    weapon: "폭탄슬리퍼",
    color: "#ff9d3c",
    ring: "rgba(255,157,60,.95)",
    skillName: "폭탄 3연속",
    skillLabel: "폭탄3개",
    starName: "폭탄 뿌리기",
    starLabel: "폭탄<br />뿌리기",
    starIcon: "✸",
    defenseName: "연막폭탄",
    defenseLabel: "연막폭탄",
    defenseIcon: "☁",
    spinName: "폭탄 대폭발",
    spinLabel: "폭탄<br />대폭발",
    spinIcon: "✸",
    ultName: "연쇄 대폭발",
    ultLabel: "연쇄<br />대폭발",
    ultIcon: "✸",
    cardName: "폭탄 스킬 강화",
    cardIcon: "✸",
    cardColor: "#ffab5e",
  }, // 주황빛
};
// 슬리퍼 디자인 4종: 사용자가 가져온 시트(마젠타 배경 2x2)를 배경만
// 지우고 네 장으로 자른 그림 그대로. 옆모습 시트는 날아가는 투사체
// (432x236 공통 캔버스), 대각선 시트는 선택 카드 아이콘(icon-*.png).
// 신발 선택은 코인 상점으로 합쳐졌다: 기본 슬리퍼는 처음부터 장착된
// 기본값이고, 어그·클로그·쪼리는 상점 기본 신발로 산다. 옛 직업 화면
// 선택 저장값(SLIPPER_STORAGE_KEY)은 상점 보유·장착으로 이어받는다.
var SLIPPER_DESIGNS = {
  basic: { name: "기본 슬리퍼", img: "assets/slipper-design/basic.webp" },
  ugg: { name: "어그 슬리퍼", img: "assets/slipper-design/ugg.webp" },
  clog: { name: "클로그", img: "assets/slipper-design/clog.webp" },
  flip: { name: "쪼리", img: "assets/slipper-design/flip.webp" },
};
var SLIPPER_STORAGE_KEY = "hy-slipper-hunters-slipper-design";
var currentSlipper = "basic";
try {
  var savedSlipper = window.localStorage.getItem(SLIPPER_STORAGE_KEY);
  if (savedSlipper && SLIPPER_DESIGNS[savedSlipper])
    currentSlipper = savedSlipper;
} catch (err) {
  /* storage unavailable: keep the basic slipper */
}
function slipperDesignImg(id) {
  var def = SLIPPER_DESIGNS[id] || SLIPPER_DESIGNS.basic;
  var img = imgCache[def.img];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// ---------- 코인 상점 데이터 (꾸미기 + 영구 강화) ----------
// 꾸미기는 능력치가 없다. 지비츠·신발은 사용자가 만든 이미지 시트
// 두 장을 마젠타 배경만 지우고 잘라낸 그림(assets/shop/) 그대로 쓴다.
// 슬롯마다 하나씩 장착: 지비츠 1개 + 신발 1개(기본/클로그/화려한
// 신발 중 하나) + 발자국 효과 1개. 장착한 신발·지비츠는 날아가는
// 무기 그림과 상점·마이페이지 미리보기에 그대로 반영된다.
var COSMETICS = [
  // 지비츠 4종 (시트1 1행)
  {
    id: "jibbit-pearl-flower",
    slot: "jibbit",
    group: "jibbit",
    name: "진주 꽃 지비츠",
    price: 120,
    desc: "진주 꽃잎이 동글동글한 지비츠",
    img: "assets/shop/jibbit-pearl-flower.webp",
  },
  {
    id: "jibbit-ribbon",
    slot: "jibbit",
    group: "jibbit",
    name: "리본 지비츠",
    price: 150,
    desc: "진주 단추가 달린 하얀 리본 지비츠",
    img: "assets/shop/jibbit-ribbon.webp",
  },
  {
    id: "jibbit-heart-jewel",
    slot: "jibbit",
    group: "jibbit",
    name: "하트 보석 지비츠",
    price: 220,
    desc: "분홍 하트 보석이 반짝이는 지비츠",
    img: "assets/shop/jibbit-heart-jewel.webp",
  },
  {
    id: "jibbit-pearl-rose",
    slot: "jibbit",
    group: "jibbit",
    name: "진주 장미 지비츠",
    price: 280,
    desc: "분홍 장미에 진주가 달린 지비츠",
    img: "assets/shop/jibbit-pearl-rose.webp",
  },
  // 기본 슬리퍼 + 옛 직업 화면 슬리퍼 3종 — 기본 슬리퍼는 처음부터
  // 장착된 기본값(free), 나머지는 기본 신발 가격대로 산다.
  // img는 날아가는 무기 그림(옆모습), icon은 상점·마이페이지 미리보기.
  {
    id: "shoe-basic-slipper",
    slot: "shoe",
    group: "basic",
    name: "기본 슬리퍼",
    price: 0,
    color: "#b9e62e",
    desc: "처음부터 장착된 기본 슬리퍼",
    img: "assets/slipper-design/basic.webp",
    icon: "assets/slipper-design/icon-basic.webp",
    design: "basic",
    free: true,
  },
  {
    id: "shoe-ugg",
    slot: "shoe",
    group: "basic",
    name: "어그 슬리퍼",
    price: 150,
    color: "#e8c39a",
    desc: "복슬복슬 따뜻한 어그 슬리퍼",
    img: "assets/slipper-design/ugg.webp",
    icon: "assets/slipper-design/icon-ugg.webp",
    design: "ugg",
  },
  {
    id: "shoe-clog",
    slot: "shoe",
    group: "basic",
    name: "클로그",
    price: 120,
    color: "#ffd23e",
    desc: "동글동글 귀여운 기본 클로그",
    img: "assets/slipper-design/clog.webp",
    icon: "assets/slipper-design/icon-clog.webp",
    design: "clog",
  },
  {
    id: "shoe-flip",
    slot: "shoe",
    group: "basic",
    name: "쪼리",
    price: 100,
    color: "#ff8fab",
    desc: "가볍게 톡 던지는 쪼리",
    img: "assets/slipper-design/flip.webp",
    icon: "assets/slipper-design/icon-flip.webp",
    design: "flip",
  },
  // 기본 신발 4종 (시트2 1행) — 저렴하게
  {
    id: "shoe-basic-dress",
    slot: "shoe",
    group: "basic",
    name: "검은 구두",
    price: 100,
    color: "#9aa3b2",
    desc: "반짝반짝 닦은 검은 구두",
    img: "assets/shop/shoe-basic-dress.webp",
  },
  {
    id: "shoe-basic-white-flat",
    slot: "shoe",
    group: "basic",
    name: "하얀 고무신",
    price: 100,
    color: "#e9e4ff",
    desc: "깨끗한 하얀 고무신",
    img: "assets/shop/shoe-basic-white-flat.webp",
  },
  {
    id: "shoe-basic-black-flat",
    slot: "shoe",
    group: "basic",
    name: "검정 고무신",
    price: 120,
    color: "#9aa3b2",
    desc: "단정한 검정 고무신",
    img: "assets/shop/shoe-basic-black-flat.webp",
  },
  {
    id: "shoe-basic-black-sneaker",
    slot: "shoe",
    group: "basic",
    name: "검은 운동화",
    price: 150,
    color: "#cfd6e4",
    desc: "어디든 잘 어울리는 검은 운동화",
    img: "assets/shop/shoe-basic-black-sneaker.webp",
  },
  // 화려한 클로그 4종 (시트1 2행)
  {
    id: "clog-pearl-white",
    slot: "shoe",
    group: "clog",
    name: "하얀 진주 클로그",
    price: 500,
    color: "#ffe9b8",
    desc: "진주 체인과 꽃 장식이 달린 하얀 클로그",
    img: "assets/shop/clog-pearl-white.webp",
  },
  {
    id: "clog-ribbon-pink",
    slot: "shoe",
    group: "clog",
    name: "분홍 리본 클로그",
    price: 600,
    color: "#ff8fab",
    desc: "큰 리본과 하트 보석이 달린 분홍 클로그",
    img: "assets/shop/clog-ribbon-pink.webp",
  },
  {
    id: "clog-jewel-black",
    slot: "shoe",
    group: "clog",
    name: "검은 보석 클로그",
    price: 700,
    color: "#ffd23e",
    desc: "금빛 보석이 박힌 검은 클로그",
    img: "assets/shop/clog-jewel-black.webp",
  },
  {
    id: "clog-jewel-lime",
    slot: "shoe",
    group: "clog",
    name: "라임 보석 클로그",
    price: 800,
    color: "#b9e62e",
    desc: "무지개 보석과 별 참이 달린 라임 클로그",
    img: "assets/shop/clog-jewel-lime.webp",
  },
  // 화려한 신발 4종 (시트2 2행) — 비싸게
  {
    id: "shoe-sparkle",
    slot: "shoe",
    group: "fancy",
    name: "반짝이 운동화",
    price: 550,
    color: "#c9a7ff",
    desc: "별 장식이 반짝이는 은빛 운동화",
    img: "assets/shop/shoe-sparkle.webp",
  },
  {
    id: "shoe-rainbow",
    slot: "shoe",
    group: "fancy",
    name: "무지개 쪼리",
    price: 650,
    color: "#5eead4",
    desc: "무지개 색에 별과 조개가 달린 쪼리",
    img: "assets/shop/shoe-rainbow.webp",
  },
  {
    id: "shoe-goldugg",
    slot: "shoe",
    group: "fancy",
    name: "황금 어그",
    price: 800,
    color: "#ffb703",
    desc: "복슬복슬 털에 별 참이 달린 황금 어그",
    img: "assets/shop/shoe-goldugg.webp",
  },
  {
    id: "shoe-jewel-heel",
    slot: "shoe",
    group: "fancy",
    name: "보석 하이힐",
    price: 1000,
    color: "#ff6bb5",
    desc: "보석과 진주가 박힌 분홍 하이힐",
    img: "assets/shop/shoe-jewel-heel.webp",
  },
  // 발자국 효과 (기존 유지)
  {
    id: "foot-star",
    slot: "footprint",
    group: "footprint",
    name: "별 발자국",
    price: 150,
    desc: "걸을 때 금빛 별이 떨어져",
    shape: "star",
    color: "#ffd23e",
    img: null,
  },
  {
    id: "foot-heart",
    slot: "footprint",
    group: "footprint",
    name: "하트 발자국",
    price: 150,
    desc: "걸을 때 분홍 하트가 터져",
    shape: "heart",
    color: "#ff6bb5",
    img: null,
  },
];
var COSMETIC_SLOTS = {
  jibbit: "지비츠",
  shoe: "신발",
  footprint: "발자국 효과",
};
// 영구 강화: 단계마다 가격이 점진 상승하고, 모든 판에 실제 적용된다.
var PERM_UPGRADES = [
  {
    id: "atk",
    name: "공격력 강화",
    icon: "✦",
    color: "#ffd23e",
    max: 10,
    base: 70,
    growth: 1.6,
    per: "공격력 +4%",
    effect: function (s) {
      return "공격력 +" + s * 4 + "%";
    },
  },
  {
    id: "hp",
    name: "체력 강화",
    icon: "♥",
    color: "#ff8fab",
    max: 5,
    base: 120,
    growth: 1.8,
    per: "하트 +1개",
    effect: function (s) {
      return "하트 +" + s + "개";
    },
  },
  {
    id: "speed",
    name: "이동속도 강화",
    icon: "➤",
    color: "#5eead4",
    max: 10,
    base: 60,
    growth: 1.55,
    per: "이동속도 +3%",
    effect: function (s) {
      return "이동속도 +" + s * 3 + "%";
    },
  },
  {
    id: "magnet",
    name: "자석 범위 강화",
    icon: "◉",
    color: "#a7f3d0",
    max: 10,
    base: 50,
    growth: 1.5,
    per: "자석 범위 +12",
    effect: function (s) {
      return "자석 범위 +" + s * 12;
    },
  },
];
var SHOP_STORAGE_KEY = "hy-slipper-hunters-shop-v1";
var BASIC_SHOE_ID = "shoe-basic-slipper";
function emptyShopState() {
  var owned = {};
  owned[BASIC_SHOE_ID] = true; // 기본 슬리퍼는 처음부터 보유·장착
  return {
    owned: owned,
    equipped: { jibbit: null, shoe: BASIC_SHOE_ID, footprint: null },
    upgrades: { atk: 0, hp: 0, speed: 0, magnet: 0 },
  };
}
function cosmeticById(id) {
  for (var i = 0; i < COSMETICS.length; i++)
    if (COSMETICS[i].id === id) return COSMETICS[i];
  return null;
}
function permUpgradeById(id) {
  for (var i = 0; i < PERM_UPGRADES.length; i++)
    if (PERM_UPGRADES[i].id === id) return PERM_UPGRADES[i];
  return null;
}
var shopState = emptyShopState();
try {
  var savedShop = JSON.parse(
    window.localStorage.getItem(SHOP_STORAGE_KEY) || "null",
  );
  if (savedShop && typeof savedShop === "object") {
    // 코드 장식이던 옛 지비츠는 새 이미지 지비츠로 이어받는다
    var LEGACY_JIBBITS = {
      "jibbit-star": "jibbit-pearl-flower",
      "jibbit-heart": "jibbit-heart-jewel",
      "jibbit-jelly": "jibbit-ribbon",
      "jibbit-crown": "jibbit-pearl-rose",
    };
    COSMETICS.forEach(function (c) {
      if (savedShop.owned && savedShop.owned[c.id])
        shopState.owned[c.id] = true;
    });
    Object.keys(LEGACY_JIBBITS).forEach(function (oldId) {
      if (savedShop.owned && savedShop.owned[oldId]) {
        shopState.owned[LEGACY_JIBBITS[oldId]] = true;
      }
    });
    Object.keys(COSMETIC_SLOTS).forEach(function (slot) {
      var eq = savedShop.equipped && savedShop.equipped[slot];
      if (eq && LEGACY_JIBBITS[eq]) eq = LEGACY_JIBBITS[eq];
      var def = eq && cosmeticById(eq);
      if (def && def.slot === slot && shopState.owned[eq])
        shopState.equipped[slot] = eq;
    });
    PERM_UPGRADES.forEach(function (u) {
      var s = savedShop.upgrades
        ? Math.floor(Number(savedShop.upgrades[u.id]) || 0)
        : 0;
      shopState.upgrades[u.id] = Math.max(0, Math.min(u.max, s));
    });
  }
} catch (err) {
  /* storage unavailable: start with an empty shop */
}
// 옛 직업 화면 슬리퍼 선택 이어받기: 골랐던 어그·클로그·쪼리는 보유로
// 인정하고, 상점 신발을 장착한 적이 없으면 그 디자인을 장착한 채 시작한다.
// 신발 슬롯은 비지 않는다 — 장착이 없으면 기본 슬리퍼가 기본값이다.
var LEGACY_DESIGN_SHOES = {
  ugg: "shoe-ugg",
  clog: "shoe-clog",
  flip: "shoe-flip",
};
shopState.owned[BASIC_SHOE_ID] = true;
if (LEGACY_DESIGN_SHOES[currentSlipper]) {
  shopState.owned[LEGACY_DESIGN_SHOES[currentSlipper]] = true;
}
if (!shopState.equipped.shoe) {
  shopState.equipped.shoe =
    LEGACY_DESIGN_SHOES[currentSlipper] || BASIC_SHOE_ID;
}
// currentSlipper는 장착 신발의 디자인으로 맞춘다 (무기 그림 폴백·옛 저장 호환)
function syncCurrentSlipper() {
  var shoe = equippedCosmetic("shoe");
  currentSlipper = shoe && shoe.design ? shoe.design : "basic";
  // 스킬 버튼(발차기)에도 장착 신발 그림을 그대로 반영한다.
  // 스킬 효과 그림(drawSlipperDesign)과 같은 신발이 버튼에도 보인다.
  var kickIcon = document.getElementById("kickShoeIcon");
  if (kickIcon && shoe) {
    var kickSrc = shoe.icon || shoe.img;
    if (kickSrc && kickIcon.getAttribute("src") !== kickSrc) {
      kickIcon.setAttribute("src", kickSrc);
    }
  }
  try {
    window.localStorage.setItem(SLIPPER_STORAGE_KEY, currentSlipper);
  } catch (err) {
    /* ignore */
  }
}
function saveShopState() {
  try {
    window.localStorage.setItem(SHOP_STORAGE_KEY, JSON.stringify(shopState));
  } catch (err) {
    /* ignore */
  }
}
function equippedCosmetic(slot) {
  var id = shopState.equipped[slot];
  return id ? cosmeticById(id) : null;
}
syncCurrentSlipper();
saveShopState(); // 이어받은 보유·장착을 상점 저장에 확정
function permStage(id) {
  return shopState.upgrades[id] || 0;
}
function permDmgMul() {
  return 1 + permStage("atk") * 0.04;
}
function permHpBonus() {
  return permStage("hp") * 20;
} // 하트 1개 = 20
function permSpeedMul() {
  return 1 + permStage("speed") * 0.03;
}
function permMagnetBonus() {
  return permStage("magnet") * 12;
}
function permUpgradePrice(def) {
  var stage = permStage(def.id);
  if (stage >= def.max) return null;
  return Math.round((def.base * Math.pow(def.growth, stage)) / 10) * 10;
}
// 상점 꾸미기 이미지(지비츠·신발) 로드 상태 확인
function cosmeticImg(def) {
  if (!def || !def.img) return null;
  var img = imgCache[def.img];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// 고른 슬리퍼 디자인을 중심 기준 회전시켜 그리고, 직업 빛 글로우를 입힌다.
// flipX면 발가락이 오른쪽(앞쪽)을 향하게 뒤집는다(손에 잡은 왕슬리퍼용).
function drawSlipperDesign(x, y, w, rot, designId, glow, squash, flipX) {
  var h = (w * 236) / 432;
  var shoe = equippedCosmetic("shoe");
  var shoeImg = cosmeticImg(shoe);
  var img = shoeImg || slipperDesignImg(designId);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.scale((flipX ? -1 : 1) * (squash || 1), squash ? 1 / squash : 1);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 16 * SF;
  }
  if (img) {
    var dw = w,
      dh = h;
    if (shoeImg) {
      // 장착한 신발 그림을 원래 비율 그대로, 무기 크기 상자 안에 맞춘다
      var boxH = w * 0.62;
      var sc = Math.min(w / img.naturalWidth, boxH / img.naturalHeight);
      dw = img.naturalWidth * sc;
      dh = img.naturalHeight * sc;
    }
    if (!shoeImg || (shoe && shoe.design)) ctx.imageSmoothingEnabled = false;
    ctx.drawImage(img, -dw / 2, -dh / 2, dw, dh);
    ctx.imageSmoothingEnabled = true;
    // 지비츠: 신발 윗부분에 이미지 장식을 단다
    var jibbitImg = cosmeticImg(equippedCosmetic("jibbit"));
    if (jibbitImg) {
      var jw = Math.max(14, w * 0.34);
      var jh = (jw * jibbitImg.naturalHeight) / jibbitImg.naturalWidth;
      ctx.shadowBlur = 0;
      ctx.drawImage(jibbitImg, w * 0.04 - jw / 2, -dh * 0.42 - jh / 2, jw, jh);
    }
  } else {
    ctx.fillStyle = "#b9e62e";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}
var JOB_STORAGE_KEY = "hy-slipper-hunters-job";
var currentJob = "warrior";
try {
  var savedJob = window.localStorage.getItem(JOB_STORAGE_KEY);
  if (savedJob && JOB_DEFS[savedJob]) currentJob = savedJob;
} catch (err) {
  /* storage unavailable: keep the default job */
}
function jobDef() {
  return JOB_DEFS[currentJob];
}
function jobBalance() {
  return BALANCE.jobs[currentJob];
}
// 마법사 방어(순간이동)는 옛 컬러빛 느낌을 유지한다: 캐릭터마다
// 라임빛·민트빛·초록빛·복숭아빛 반짝이가 남는다.
function charLightName() {
  return currentChar === "silver"
    ? "민트빛"
    : currentChar === "boy"
      ? "초록빛"
      : currentChar === "blonde"
        ? "복숭아빛"
        : "라임빛";
}
function defenseName() {
  return currentJob === "mage"
    ? charLightName() + " 순간이동"
    : jobDef().defenseName;
}
function heroDef() {
  return CHARACTERS[currentChar];
}
function pal() {
  return heroDef().palette;
}
function skillColor(kind) {
  var P = pal();
  if (kind === "kick") return jobDef().color; // 던진 슬리퍼 빛 = 직업 빛 색
  if (kind === "lime") return currentJob === "mage" ? P.light : jobDef().color;
  if (kind === "star") return currentJob === "mage" ? P.star : jobDef().color;
  if (kind === "spin" || kind === "ult")
    return currentJob === "mage" ? P.star : jobDef().color;
  if (kind === "bomb") return "#ffd23e";
  if (kind === "basic" || kind === "job") return jobDef().color;
  return "#ffffff";
}

var imgCache = {};
function loadImg(path) {
  if (!imgCache[path]) {
    var im = new Image();
    im.src = path;
    imgCache[path] = im;
  }
  return imgCache[path];
}
Object.keys(CHARACTERS).forEach(function (cid) {
  Object.keys(HERO_FRAMES).forEach(function (k) {
    HERO_FRAMES[k].forEach(function (f) {
      loadImg(CHARACTERS[cid].dir + "/" + f + ".webp");
    });
  });
});
Object.keys(MONSTER_TYPES).forEach(function (tid) {
  var def = MONSTER_TYPES[tid];
  Object.keys(def.frames).forEach(function (k) {
    def.frames[k].forEach(function (f) {
      loadImg(def.dir + "/" + f + ".webp");
    });
  });
});
Object.keys(BOSS_DEFS).forEach(function (kind) {
  var bdef = BOSS_DEFS[kind];
  Object.keys(bdef.frames).forEach(function (k) {
    bdef.frames[k].forEach(function (f) {
      loadImg(bdef.dir + "/" + f + ".webp");
    });
  });
});
loadImg("assets/monster-spit/blob.webp"); // the spitter's jelly blob, cropped from its sheet
loadImg("assets/boss-queen/blob.webp"); // the queen's thrown blob, from her sheet
// Transform/ult wings: the uploaded wing sheet used exactly as
// drawn — magenta keyed out only, cropped into up/down flap frames on a
// shared 580x380 canvas whose attach point (back centre, star line) is
// (290, 226) in both frames, so flapping never shifts the anchor.
loadImg("assets/wings/wing-up.webp");
loadImg("assets/wings/wing-down.webp");
// 슬리퍼 디자인 4종 미리 불러오기 (상점 신발 무기 그림과 같은 파일)
Object.keys(SLIPPER_DESIGNS).forEach(function (id) {
  loadImg(SLIPPER_DESIGNS[id].img);
});
COSMETICS.forEach(function (c) {
  if (c.img) loadImg(c.img);
  if (c.icon) loadImg(c.icon);
});
// 궁수 포즈 시트: 무기 없는 새 시트(활·화살 없음)를 사용자가 만든
// 그림 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로
// 잘라 바닥선·키를 기존 프레임과 맞춘 320x276 공통 캔버스
// (assets/archer/<캐릭터>-<1..8>.png). 발사 때 쓰는 조준·당기기·
// 발사 프레임(3~6)만 미리 불러온다. 활은 코드 빛 활로만 그린다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [3, 4, 5, 6].forEach(function (n) {
    loadImg("assets/archer/" + cid + "-" + n + ".webp");
  });
});
function archerImg(frame) {
  return imgCache["assets/archer/" + currentChar + "-" + frame + ".webp"];
}
// 코드 빛 활을 붙일 자리: 포즈 캔버스(320x276) 기준 앞손(활 잡은
// 주먹) 중심(gripX, cy)과 프레임별 시위 당김 깊이(활 끝 기준).
// 조준(3)은 시위 그대로, 당기기(4)→꽉 당기기(5)는 턱 옆 뒷손까지,
// 발사(6)는 시위가 앞으로 튕긴다.
var ARCHER_BOW_GRIP_X = { brown: 206, silver: 204, boy: 198, blonde: 203 };
var ARCHER_BOW_CY = { brown: 145, silver: 143, boy: 141, blonde: 144 };
var ARCHER_BOW_PULL = { 3: 0, 4: -38, 5: -58, 6: 8 };
// 전사 포즈 시트: 무기 없는 시트(두 손 동작만)를 사용자가 만든 그림
// 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로 잘라
// 바닥선·키·몸 중심을 궁수 프레임에 맞춘 320x292 공통 캔버스
// (assets/warrior/<캐릭터>-<1..8>.png, 머리 위로 들어올리는 프레임
// 때문에 궁수보다 16px 높다). 휘두르기 때 쓰는 잡기·들어올리기·
// 내려찍기·마무리 프레임(2~5)만 미리 불러온다. 큰 슬리퍼는 코드로
// 그린 금빛 왕슬리퍼(고른 디자인 확대+금빛 글로우)를 손에 붙인다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [2, 3, 4, 5].forEach(function (n) {
    loadImg("assets/warrior/" + cid + "-" + n + ".webp");
  });
});
function warriorImg(frame) {
  return imgCache["assets/warrior/" + currentChar + "-" + frame + ".webp"];
}
// 금빛 왕슬리퍼를 붙일 자리: 포즈 캔버스(320x292) 기준 두 손 중심
// (hx, hy)과 슬리퍼 기울기(rot, 발가락이 앞쪽). 잡기(2)는 몸 앞
// 아래, 들어올리기(3)는 머리 위, 내려찍기(4)는 앞발 쪽 땅, 마무리
// (5)는 앞으로 뻗은 손끝에 맞췄다. 슬리퍼는 캐릭터 앞 레이어에
// 그리므로, 뒤꿈치가 얼굴을 완전히 가리지 않게 손 기준점을 앞쪽
// (들어올리기는 앞+위쪽)으로 살짝 밀어 뒀다.
var WARRIOR_HAND = {
  // carry: 평소(서 있기·이동)에도 왕슬리퍼를 들고 있다. 잡기(2)와
  // 같은 손 x·기울기라 공격 포즈로 넘어갈 때 하나로 이어지고,
  // 발가락 끝이 땅에 닿게 손만 살짝 위로 올렸다.
  carry: { hx: 196, hy: 188, rot: 0.55 },
  2: { hx: 196, hy: 202, rot: 0.55 },
  3: { hx: 208, hy: 40, rot: -0.2 },
  4: { hx: 202, hy: 252, rot: 0.95 },
  5: { hx: 246, hy: 160, rot: 0.3 },
};
// 마법사·폭탄술사 포즈 시트: 무기 없는 시트(동작만)를 사용자가 만든
// 그림 그대로, 마젠타 배경만 지우고 4행(캐릭터)×8열=32프레임으로 잘라
// 바닥선·키·몸 중심을 궁수 프레임에 맞춘 320x276 공통 캔버스
// (assets/mage/<캐릭터>-<1..8>.png, assets/bomber/<캐릭터>-<1..8>.png).
// 공격 때 쓰는 프레임(2~5)만 미리 불러온다. 마법사는 코드로 그린
// 보랏빛 별을, 폭탄술사는 주황빛 폭탄를 손에 붙인다.
Object.keys(CHARACTERS).forEach(function (cid) {
  [2, 3, 4, 5].forEach(function (n) {
    loadImg("assets/mage/" + cid + "-" + n + ".webp");
    loadImg("assets/bomber/" + cid + "-" + n + ".webp");
  });
});
function mageImg(frame) {
  return imgCache["assets/mage/" + currentChar + "-" + frame + ".webp"];
}
function bomberImg(frame) {
  return imgCache["assets/bomber/" + currentChar + "-" + frame + ".webp"];
}
// 폭탄술사 폭탄 그림: 사용자가 준 화난 폭탄 이미지(마젠타 배경만
// 지움). 원래 모습대로 장착한 신발 앞쪽 위에 폭탄을 얹어 그리고,
// 손에 든 폭탄·던지는 폭탄·떨어지는 큰 폭탄이 전부
// 이 한 모습으로 통일된다.
loadImg("assets/bomb/bomb.webp");
function bombImg() {
  var img = imgCache["assets/bomb/bomb.webp"];
  return img && img.complete && img.naturalWidth > 0 ? img : null;
}
// 폭탄 그림을 중심 기준 높이 h로 그린다. flip이면 좌우 반전해
// 심지가 보는 쪽을 향하게 한다.
function drawBombImage(x, y, h, rot, flip, glow) {
  var img = bombImg();
  var w = (h * 391) / 512;
  ctx.save();
  ctx.translate(x, y);
  if (rot) ctx.rotate(rot);
  if (flip) ctx.scale(-1, 1);
  if (glow) {
    ctx.shadowColor = glow;
    ctx.shadowBlur = 14 * SF;
  }
  if (img) {
    ctx.drawImage(img, -w / 2, -h / 2, w, h);
  } else {
    ctx.fillStyle = "#272136";
    ctx.strokeStyle = "#1b1b18";
    ctx.lineWidth = 2.5 * SF;
    ctx.beginPath();
    ctx.arc(0, h * 0.12, w * 0.46, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    ctx.strokeStyle = "#ffd23e";
    ctx.lineWidth = 3 * SF;
    ctx.lineCap = "round";
    ctx.beginPath();
    ctx.moveTo(0, -h * 0.3);
    ctx.quadraticCurveTo(w * 0.24, -h * 0.46, w * 0.38, -h * 0.38);
    ctx.stroke();
  }
  ctx.restore();
}
// 원래 모습 복구: 장착한 신발(drawSlipperDesign이 상점 장착 신발·
// 지비츠까지 그대로 반영)을 아래에 깔고, 그 앞쪽 위에 새 폭탄
// 이미지를 얹는다. x·y는 폭탄 중심, h는 폭탄 높이 기준이라 기존
// 호출부의 크기가 그대로 유지되고 신발만 아래로 살짝 더 나온다.
// flip이면 신발 발가락과 폭탄 심지가 함께 반대쪽을 향한다.
function drawBombOnSlipper(x, y, h, rot, flip, glow, designId) {
  var dir = flip ? -1 : 1;
  // 신발: 폭탄보다 넓게 깔아 발가락·뒤꿈치가 양쪽으로 보이게 하고,
  // 폭탄이 신발 앞쪽에 앉도록 신발 중심은 살짝 뒤로 민다.
  drawSlipperDesign(
    x - dir * h * 0.07,
    y + h * 0.35,
    h * 1.24,
    (rot || 0) * 0.55,
    designId || currentSlipper,
    glow,
    1,
    dir > 0,
  );
  // 폭탄: 신발 앞쪽 위에 얹혀 아랫부분이 신발에 파묻힌 모습
  drawBombImage(x + dir * h * 0.06, y - h * 0.03, h * 0.96, rot, flip, glow);
}
// 캐릭터별 몸 중심 차이만큼 무기 앵커를 옮긴다 (갈색 단발 기준).
var POSE_CHAR_DX = { brown: 0, silver: -8, boy: -14, blonde: -6 };
// 보랏빛 별을 붙일 자리: 포즈 캔버스(320x276) 기준 별 중심.
// 두 손 모으기(2)는 가슴 앞, 손 들어 올리기(3)는 앞손 끝,
// 하늘로 손 뻗기(4)는 뻗은 손 위, 마법 시전(5)은 두 손끝 앞.
// carry는 평소(서 있기·이동)에도 별을 들고 있는 자리다.
var MAGE_STAR = {
  carry: { hx: 222, hy: 152 },
  2: { hx: 168, hy: 142 },
  3: { hx: 238, hy: 100 },
  4: { hx: 246, hy: 54 },
  5: { hx: 254, hy: 132 },
};
// 작은 폭탄를 잡은 손 자리: 포즈 캔버스 기준 주먹 중심(hx, hy)과
// 슬리퍼 기울기(rot). 잡기(2)는 앞손, 팔 뒤로 젖히기(3)는 뒤로 뻗은
// 손(발가락이 뒤쪽)이다. 힘껏 던지기(4)·던진 뒤(5)에는 손의 슬리퍼가
// 이미 투사체로 날아가 손이 비어 있고, carry는 평소 들고 있는 자리다.
var BOMBER_HAND = {
  carry: { hx: 190, hy: 155, rot: 0.5, flip: true },
  2: { hx: 212, hy: 140, rot: 0.45, flip: true },
  3: { hx: 58, hy: 132, rot: -0.45, flip: false },
  4: { hx: 252, hy: 138, rot: 0.15, flip: true },
  5: { hx: 202, hy: 188, rot: 0.6, flip: true, scale: 0.85 },
};
// 폭탄술사 손 상태: 들고 있다가 던지는 순간 손이 비고(투사체가 그
// 슬리퍼다), 잠시 뒤 다음 던지기 전에 작은 팝과 함께 손에 다시
// 나타난다. 전사처럼 계속 들고 휘두르는 모습이 되지 않게 하는 연출.
var BOMBER_POP_DUR = 0.18; // 손에 다시 나타나는 팝 시간
function throwBomberHand(emptyDur) {
  if (!hero || currentJob !== "bomber") return;
  hero.bomberEmptyT = Math.max(hero.bomberEmptyT || 0, emptyDur);
  hero.bomberEmptyTotal = hero.bomberEmptyT;
  hero.bomberPopT = 0;
}
function restoreBomberHand() {
  if (!hero || currentJob !== "bomber" || !(hero.bomberEmptyT > 0)) return;
  hero.bomberEmptyT = 0;
  hero.bomberPopT = BOMBER_POP_DUR;
}
function updateBomberHand(dt) {
  if (!hero || currentJob !== "bomber") return;
  if (hero.bomberEmptyT > 0) {
    hero.bomberEmptyT -= dt;
    var emptiedFor = (hero.bomberEmptyTotal || 0) - hero.bomberEmptyT;
    // 다음 기본 던지기 준비 동작(쿨타임 0.3초 전)이 오기 전에 손에
    // 돌아오게, 쿨타임이 가까우면 빈손 시간을 조금 앞당겨 끝낸다.
    // 단 연막폭탄이 아직 날아가는 중이면 손에 먼저 나타나지 않는다
    // (폭탄이 두 개로 보인다).
    var smokeFlying =
      hero.defense && hero.defense.job === "bomber" && !hero.defense.burst;
    if (
      hero.bomberEmptyT <= 0 ||
      (!smokeFlying && emptiedFor >= 0.34 && basicCd > 0 && basicCd <= 0.48)
    ) {
      hero.bomberEmptyT = 0;
      hero.bomberPopT = BOMBER_POP_DUR;
    }
  } else if (hero.bomberPopT > 0) {
    hero.bomberPopT = Math.max(0, hero.bomberPopT - dt);
  }
}
// 손 슬리퍼 크기 배율: 빈손이면 0(안 그림), 다시 나타날 때는 작게
// 튀어나와 살짝 커졌다가 제 크기로 앉는다.
function bomberHandScale() {
  if (!hero || currentJob !== "bomber" || hero.bomberEmptyT > 0) return 0;
  if (!hero.bomberPopT || hero.bomberPopT <= 0) return 1;
  var t = 1 - hero.bomberPopT / BOMBER_POP_DUR;
  if (reduced) return 0.82 + 0.18 * t;
  return 0.3 + 0.7 * (1 - Math.pow(1 - t, 3)) + Math.sin(t * Math.PI) * 0.12;
}
function heroImg(name) {
  return imgCache[heroDef().dir + "/" + name + ".webp"];
}
function monImg(m, name) {
  return imgCache[monDef(m).dir + "/" + name + ".webp"];
}

// ---------- balance: src/data/balance.ts ----------
// Per-character ultimate visuals. A new hero only needs a new entry
// here (e.g. { kind: "heart-rain", name: "분홍 하트비!" }) plus a matching
// branch in ultSkyFx / ultHitFx — damage and cooldown stay shared.
var ULT_STYLES = {
  brown: { kind: "star-rain", name: "황금 별비!" },
  silver: { kind: "comet-shower", name: "달빛 혜성!" },
  boy: { kind: "lightning", name: "파란 번개!" },
  blonde: { kind: "heart-rain", name: "분홍 하트비!" },
};
function ultStyle() {
  return ULT_STYLES[currentChar] || ULT_STYLES.brown;
}
