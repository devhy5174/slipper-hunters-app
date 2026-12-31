// ============================================================
// src/data/balance.js
// 밸런스 숫자(BALANCE)와 시간·레벨 수치 계산. 숫자 패스는 여기만.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
// 슬리퍼 헌터스 밸런스 숫자 모음.
// 숫자만 고치는 패스는 이 파일만 만지면 된다. 엔진(engine.ts)은 여기서 읽어 쓴다.
//
// 한 판 구조:
// - 3분(180초) 카운트다운. 2:20(140초)에 보스 등장, 보스를 처치하면 클리어.
//   시간이 다 되면(보스 생존) 시간 초과 패배, 체력이 다하면 패배.
// - 클리어한 뒤에는 끝나지 않고 무한 성장 구간으로 이어진다. 레벨 상한은
//   없고(15 이후에도 경험치 곡선·레벨업 3택이 계속), 보스가 주기적으로
//   더 강해져서 재등장하며, 젤리도 시간과 플레이어 레벨에 따라 조금씩
//   강해진다. 체력이 다하면 그때 결과 화면으로 간다.
// - 약 30초마다 작은 이벤트(젤리 러시 / 포위 링 / 아이템 드롭), 무한
//   구간에서는 45초마다 돌아가며 반복된다.

var BALANCE = {
  // ----- 한 판 구조 -----
  stageDuration: 180, // 클리어 제한 시간(초). 클리어 후에는 무한 성장
  bossAt: 140, // 첫 보스 등장 시점(초). 남은 40초 안에 처치하면 클리어
  endlessBossEvery: 75, // 클리어 후 다음 보스까지(초, 처치 시점부터)
  endlessEventEvery: 45, // 무한 구간 이벤트 간격(초)
  clearCoinBonus: 40, // 클리어 보너스 코인
  bossCoinDrop: 20, // 보스 처치 코인

  // ----- 주인공 -----
  heroMaxHp: 100, // 하트 5개 (하트 1개 = 20)
  heroSpeed: 196,
  touchDamage: 20, // 한 번 닿으면 하트 1개
  heroInvuln: 1.6, // 피격 후 무적 시간(초)
  magnetRadius: 110, // 경험치 구슬·코인 자석 기본 범위
  levelDamageStep: 0.04, // 레벨당 공격력 +4%
  transformLevel: 5, // Lv.5: 필살기 해금 + 공격력 강화 (연출 없음)
  transformDamageMul: 1.2, // Lv.5부터 공격력 +20% (조용히 적용)

  // ----- 스킬 버튼 -----
  // 1번 버튼은 전 직업 공통 기본공격 발차기, 2번 버튼은 직업 스킬
  // (기본 공격의 강화판, 수치는 jobs[].skill).
  // 쿨타임 0.85초로 기존 주먹(0.55초) 수준으로 짧게 잡고, 대신
  // 한 방 피해는 주먹(14~20)보다 조금만 세게 해서 과하지 않게 했다.
  skills: {
    job: {
      frames: "attack",
      dur: 0.48,
      fireAt: 0.26,
      cooldown: 0.85,
      dmgMin: 16,
      dmgMax: 22,
      range: 200,
      knock: 420,
    },
    // 발차기(1번, 전 직업 공통 기본공격): 발이 뻗는 프레임에 신발 색
    // 슬리퍼가 한 마리에게 날아가고 부메랑으로 돌아온다
    kick: {
      frames: "kick",
      dur: 0.46,
      fireAt: 0.24,
      cooldown: 1.6,
      dmgMin: 20,
      dmgMax: 28,
      range: 172,
      arcDot: -0.35,
      knock: 460,
      projSpeed: 560,
    },
    // 별 마법(3번): 마법사는 기존 유도 별 그대로, 전사 왕슬리퍼 회전
    // 베기 / 궁수 빛화살 난사 / 폭탄술사 폭탄 뿌리기로 대체된다.
    // 피해·쿨타임은 전 직업 공통으로 기존 별 마법 수준 유지
    // (여러 마리를 맞히는 직업 스킬은 한 마리당 배율로 나눈다).
    star: {
      frames: "cast",
      dur: 0.58,
      fireAt: 0.34,
      cooldown: 1.8,
      dmgMin: 22,
      dmgMax: 30,
      projSpeed: 430,
      knock: 170,
    },
    // 방어 스킬(4번): 옛 컬러빛 투사체를 직업별 방어로 교체했다.
    // 내부 키는 기존 lime를 유지해 쿨타임·버튼·강화 카드 연결을
    // 그대로 쓴다. 피해는 없고 밀어내기·회피·접근 차단만 한다.
    // 직업별 쿨타임·동작 시간은 skillDef에서 덮어쓴다
    // (전사 6.5초 / 궁수 8.5초 / 마법사 7초 / 폭탄술사 9.5초).
    lime: { frames: "cast", dur: 0.55, fireAt: 0.18, cooldown: 7, knock: 520 },
    // 땅찍기(5번): 직업마다 연출·범위 모양이 다르다(전사 금빛 충격파 /
    // 궁수 부채꼴 화살비 / 폭탄술사 대폭발 / 마법사 기존 회전 땅찍기).
    // 피해·쿨타임은 전 직업 공통으로 기존 수준 유지.
    spin: {
      frames: "spin",
      dur: 0.95,
      fireAt: 0.62,
      cooldown: 6,
      dmgMin: 34,
      dmgMax: 46,
      knock: 560,
    },
    // 필살기(6번): Lv.5 해금, 화면 전체. 변신 연출은 이때만 나온다. 전사 거대 왕슬리퍼 /
    // 궁수 빛 화살 폭풍 / 폭탄술사 연쇄 대폭발 / 마법사는 캐릭터마다
    // 연출이 다른 기존 필살기 그대로. 피해·쿨타임 공통 유지.
    ult: {
      frames: "cast",
      dur: 0.72,
      fireAt: 0.36,
      cooldown: 20,
      dmgMin: 72,
      dmgMax: 96,
      knock: 420,
    },
  },

  // ----- 직업 (1.5단계) -----
  // 캐릭터는 외형, 직업은 기본 공격·능력치를 정한다. 직업마다 포즈 시트가 따로 있다.
  // 기본 공격은 AUTO를 켰을 때만 자동 발동하고, 수동일 때는 스킬
  // 버튼을 눌러야 공격이 나간다. 한 판 클리어
  // 감각을 1단계와 비슷하게 유지하려고 보스 체력을 올렸다(현재 3500, 아래 보스 항목 참고).
  // 직업별 단일 대상 DPS(기본): 전사 약 16.5(부채꼴) / 궁수 약 17.7(관통) /
  // 마법사 약 11.7(넓은 범위) / 폭탄술사 약 14.1(폭발). 범위·속도·체력으로 균형.
  jobs: {
    warrior: {
      hpBonus: 40,
      speedMul: 0.92, // 하트 7개, 이동 살짝 느림
      basic: {
        cooldown: 1.15,
        dmgMin: 16,
        dmgMax: 22,
        range: 132,
        halfAngle: 1.08,
        knock: 400,
      },
      // 직업 스킬: 왕슬리퍼 큰 내려찍기 (기본 휘두르기보다 넓고 세게)
      skill: {
        frames: "attack",
        dur: 0.52,
        fireAt: 0.3,
        cooldown: 0.85,
        dmgMin: 20,
        dmgMax: 27,
        range: 172,
        halfAngle: 1.22,
        knock: 560,
      },
    },
    archer: {
      hpBonus: 0,
      speedMul: 1.14, // 하트 5개, 이동 빠름
      // 화살 거리는 짧게 시작한다(기본 340 / 스킬 380). '화살 더 멀리'
      // 카드로 +16%씩 길어져 최대 1.7배(578 / 646)에서 멈추고, 그 뒤
      // 카드는 피해로 전환된다 (archerRangeMul / ARCHER_RANGE_CAP).
      basic: {
        cooldown: 0.62,
        dmgMin: 9,
        dmgMax: 13,
        range: 340,
        projSpeed: 740,
        hitWidth: 34,
        knock: 130,
      },
      // 직업 스킬: 관통 화살 한 발 (기본 화살보다 굵고 세게 일직선 관통.
      // 여러 발을 쏘는 건 3번 빛화살 난사 몫이라 겹치지 않는다)
      skill: {
        frames: "attack",
        dur: 0.44,
        fireAt: 0.26,
        cooldown: 0.85,
        dmgMin: 20,
        dmgMax: 28,
        range: 380,
        projSpeed: 830,
        hitWidth: 44,
        knock: 220,
      },
    },
    mage: {
      hpBonus: 0,
      speedMul: 1.0,
      basic: {
        cooldown: 2.4,
        dmgMin: 24,
        dmgMax: 32,
        range: 560,
        radius: 122,
        fallDelay: 0.48,
        knock: 280,
      },
      // 직업 스킬: 강화 별비 (보랏빛 별 5개가 넓게, 한 마리는 한 번만 맞는다)
      skill: {
        frames: "cast",
        dur: 0.52,
        fireAt: 0.3,
        cooldown: 0.85,
        dmgMin: 16,
        dmgMax: 23,
        range: 620,
        radius: 84,
        stars: 5,
        spread: 118,
        fallDelay: 0.38,
        knock: 300,
      },
    },
    bomber: {
      hpBonus: 20,
      speedMul: 0.97, // 하트 6개
      basic: {
        cooldown: 1.7,
        dmgMin: 20,
        dmgMax: 28,
        range: 500,
        radius: 96,
        throwTime: 0.55,
        knock: 480,
      },
      // 직업 스킬: 폭탄 3개가 차례로 폭발 (한 개 피해는 낮게)
      skill: {
        frames: "attack",
        dur: 0.48,
        fireAt: 0.26,
        cooldown: 0.85,
        dmgMin: 8,
        dmgMax: 13,
        range: 560,
        radius: 94,
        throwTime: 0.5,
        knock: 460,
      },
    },
  },

  // ----- 젤리 -----
  // 종류별 배율은 engine.ts의 MONSTER_TYPES에 있고, 기본 체력·속도는 시간에 따라 오른다
  monsterHpBase: 32,
  monsterHpPerSec: 0.55, // 140초 시점 기본 체력 약 109 (기본 공격 추가분 반영)
  monsterHpPerSecLate: 0.85, // 180초(무한 구간) 이후 초당 체력 증가
  monsterHpEndlessMul: 1.18, // 무한 구간 분마다 체력 배율 (성장 곡선을 따라잡는 완만한 지수)
  monsterLevelHpStep: 0.015, // Lv.6부터 레벨당 젤리 체력 +1.5% (점진 스케일링)
  monsterSpeedBase: 40,
  monsterSpeedPerSec: 0.3, // 140초 시점 약 82 (상한 88)
  monsterSpeedPerSecLate: 0.05, // 무한 구간 속도 증가(초당)
  monsterLevelSpeedStep: 0.005, // Lv.6부터 레벨당 젤리 속도 +0.5%
  monsterSpeedCap: 88, // 무한 구간에서는 상한도 조금씩 풀린다 (monsterSpeedAt)
  expByType: {
    normal: 12,
    fast: 12,
    tank: 30,
    spit: 18,
    gold: 20,
    split: 16,
    splitMini: 6,
    boom: 16,
    bigtank: 42,
    zombie: 24,
    slipper: 12,
    flip: 12,
    ugg: 36,
    heel: 20,
  },
  coinChanceByType: {
    normal: 0.28,
    fast: 0.32,
    tank: 1,
    spit: 0.5,
    gold: 1,
    split: 0.4,
    splitMini: 0.2,
    boom: 0.45,
    bigtank: 1,
    zombie: 0.5,
    slipper: 0.28,
    flip: 0.32,
    ugg: 1,
    heel: 0.5,
  },
  coinValueByType: {
    normal: 1,
    fast: 1,
    tank: 2,
    spit: 2,
    gold: 30,
    split: 2,
    splitMini: 1,
    boom: 2,
    bigtank: 4,
    zombie: 3,
    slipper: 1,
    flip: 1,
    ugg: 3,
    heel: 2,
  },
  heartChanceByType: {
    normal: 0.08,
    fast: 0.05,
    tank: 0.35,
    spit: 0.12,
    gold: 0,
    split: 0.1,
    splitMini: 0.04,
    boom: 0.1,
    bigtank: 0.4,
    zombie: 0.14,
    slipper: 0.08,
    flip: 0.05,
    ugg: 0.35,
    heel: 0.12,
  },

  // 시간 구간별 밀도: [구간 끝(초), 동시 생존 상한, 스폰 간격(초)]
  density: [
    [30, 5, 1.7],
    [60, 7, 1.4],
    [90, 8, 1.15],
    [120, 8, 1.1],
    [140, 9, 1.0],
    [180, 6, 1.45], // 보스전: 일반 젤리는 얇게
  ],

  // ----- 이벤트 (약 30초마다) -----
  events: [
    {
      at: 30,
      kind: "rush",
      title: "젤리 러시!",
      sub: "빠른 젤리가 한쪽에서 몰려와!",
    },
    {
      at: 60,
      kind: "ring",
      title: "포위 링!",
      sub: "젤리가 빙 둘러쌌어. 한쪽을 뚫어!",
    },
    {
      at: 90,
      kind: "drop",
      title: "아이템 드롭!",
      sub: "하트와 코인 주머니, 폭탄이 떨어졌어!",
    },
    {
      at: 120,
      kind: "ringRush",
      title: "마지막 포위!",
      sub: "보스 전에 한 번 더 몰려와!",
    },
  ],
  rushCount: 7,
  ringCount: 9,
  ringRushCount: 10,

  // ----- 보스 (젤리왕 / 젤리 여왕, 판마다 번갈아 등장) -----
  // 재등장 보스는 등장 시점과 플레이어 레벨을 반영해 조금씩
  // 강해진다 (bossHpAt / bossSpeedAt).
  // 체력 2350 -> 3500: 패턴을 몇 번은 보고 죽게. 로테이션 DPS
  // 시뮬레이션(직업 4종, 액션 잠금·쿨타임·카드 배율 반영) 기준
  // 첫 보스전은 보통 빌드 수동 약 20~25초, 약한 빌드도 약 29~37초로
  // 제한 시간(등장 후 40초) 안에 클리어가 된다. 무한 구간 배율은
  // 기본 체력이 오른 만큼 1.16 -> 1.13으로 낮춰, 재등장 보스전이
  // 갑자기 늘어지지 않고 서서히 길어지게 했다.
  bossHp: 3500,
  bossSpeed: 38,
  bossExp: 60,
  bossHpTimeStep: 0.0042, // 140초 이후 초당 체력 +0.42%
  bossHpLevelStep: 0.04, // Lv.16부터 레벨당 체력 +4%
  bossHpEndlessMul: 1.13, // 무한 구간 분마다 보스 체력 배율
  bossSpeedTimeStep: 0.03, // 140초 이후 초당 속도 +0.03
  bossSpeedLevelStep: 0.35, // Lv.16부터 레벨당 속도 +0.35
  bossSpeedCapBonus: 16, // 보스 속도 증가 상한

  // ----- 뱉는 젤리 / 여왕 패턴 -----
  spitRange: 220,
  spitCooldown: 2.5,
  spitAnimT: 0.78,
  spitFireAt: 0.34,
  spitProjSpeed: 255,
  spitterCap: 3,
  queenRange: 235,
  queenThrowCd: 3.5,
  queenThrowT: 0.84,
  queenThrowFireAt: 0.36,
  queenBlobSpeed: 252,
  queenSummonCd: 12,
  queenSummonT: 1.0,
  queenSummonFireAt: 0.55,

  // ----- 타격감 -----
  hitStopKill: 0.035, // 일반 젤리 처치 히트스톱(초)
  hitStopTank: 0.06,
  hitStopBoss: 0.14,
  comboWindow: 2.5, // 이 시간 안에 다음 처치가 이어지면 콤보 유지
  bombDamage: 90, // 젤리 폭탄(선택지·아이템) 피해
};

// 레벨업에 필요한 경험치. 상한 없음.
// Lv.15까지는 기존 곡선 그대로(24 + 15*(레벨-1), Lv.15→16은 234).
// 15 이후에는 증가폭이 완만해져서(레벨당 +13에서 조금씩 커지는
// 2차 곡선) 무한 구간에서도 레벨업 3택이 계속 이어진다.
// Lv.20→21 약 308, Lv.25→26 약 399, Lv.30→31 약 508.
function expNeed(level) {
  var lv = Math.max(1, Math.floor(level) || 1);
  if (lv <= 15) return 24 + (lv - 1) * 15;
  var over = lv - 15;
  return Math.round(234 + over * 13 + over * over * 0.35);
}

// 처치 경험치도 후반에 조금씩 늘어난다. 요구량이 완만히 오르는 만큼
// 획득량도 같이 올라서 Lv.20 이상이 무한 구간에서 닿을 수 있게 한다.
function expValueAt(base, elapsed, level) {
  var mul =
    1 +
    Math.max(0, elapsed - BALANCE.bossAt) / 240 + // 보스전부터 분당 약 +25%
    Math.min(0.45, Math.max(0, (level || 1) - 15) * 0.03); // Lv.16부터 레벨당 +3% (상한 +45%)
  return Math.round(base * mul);
}

// 웨이브: 30초 단위, 상한 없음 (무한 구간에서는 WAVE 7, 8, ... 계속)
function waveOf(elapsed) {
  return Math.floor(Math.max(0, elapsed) / 30) + 1;
}

function densityAt(elapsed, endless) {
  if (endless) {
    // 클리어 후: 동시 생존 상한이 분마다 조금씩 늘고 스폰이 촘촘해진다
    var overMin = Math.max(0, elapsed - BALANCE.stageDuration) / 60;
    return {
      cap: Math.min(13, 8 + Math.floor(overMin * 1.2)),
      interval: Math.max(0.72, 1.08 - overMin * 0.09),
    };
  }
  for (var di2 = 0; di2 < BALANCE.density.length; di2++) {
    var until = BALANCE.density[di2][0],
      cap = BALANCE.density[di2][1],
      interval = BALANCE.density[di2][2];
    if (elapsed < until) return { cap: cap, interval: interval };
  }
  var last = BALANCE.density[BALANCE.density.length - 1];
  return { cap: last[1], interval: last[2] };
}

// 젤리 체력: 시간(180초 이후 더 가파르게) + 플레이어 레벨로 점진 증가
function monsterHpAt(elapsed, level) {
  var t = Math.max(0, elapsed);
  var hp =
    BALANCE.monsterHpBase +
    BALANCE.monsterHpPerSec * Math.min(t, BALANCE.stageDuration) +
    BALANCE.monsterHpPerSecLate * Math.max(0, t - BALANCE.stageDuration);
  hp *= 1 + Math.max(0, (level || 1) - 5) * BALANCE.monsterLevelHpStep;
  // 무한 구간에서는 분마다 배율이 쌓인다. 레벨업 카드의 곱연산 성장을
  // 선형 증가만으로는 못 따라가서, 결국 벽이 오도록 하는 장치다.
  hp *= Math.pow(
    BALANCE.monsterHpEndlessMul,
    Math.max(0, t - BALANCE.stageDuration) / 60,
  );
  return hp;
}

// 젤리 속도: 시간 + 레벨로 조금씩, 상한도 무한 구간에서 천천히 풀린다
function monsterSpeedAt(elapsed, level) {
  var t = Math.max(0, elapsed);
  var cap =
    BALANCE.monsterSpeedCap +
    Math.min(
      26,
      Math.max(0, t - BALANCE.stageDuration) * 0.045 +
        Math.max(0, (level || 1) - 15) * 0.7,
    );
  var speed =
    (BALANCE.monsterSpeedBase +
      BALANCE.monsterSpeedPerSec * Math.min(t, BALANCE.stageDuration) +
      BALANCE.monsterSpeedPerSecLate * Math.max(0, t - BALANCE.stageDuration)) *
    (1 + Math.max(0, (level || 1) - 5) * BALANCE.monsterLevelSpeedStep);
  return Math.min(cap, speed);
}

// 보스 강함: 등장 시점(140초 기준)과 플레이어 레벨 반영.
// 첫 보스는 레벨이 15 이하면 기존 체력 그대로라 클리어 감각이 유지된다.
function bossScaleAt(elapsed, level) {
  return (
    (1 +
      Math.max(0, elapsed - BALANCE.bossAt) * BALANCE.bossHpTimeStep +
      Math.max(0, (level || 1) - 15) * BALANCE.bossHpLevelStep) *
    Math.pow(
      BALANCE.bossHpEndlessMul,
      Math.max(0, elapsed - BALANCE.stageDuration) / 60,
    )
  );
}
function bossHpAt(elapsed, level) {
  var base =
    (typeof dungeonDef === "function" && dungeonDef().bossHp) || BALANCE.bossHp;
  // 첫 보스는 던전별 지정 체력 그대로. 클리어 후 재등장 보스만
  // 시간·레벨·무한 구간 배율로 더 강해진다.
  if (!endless) return base;
  return Math.round(base * bossScaleAt(elapsed, level));
}
function bossSpeedAt(elapsed, level) {
  var bonus = Math.min(
    BALANCE.bossSpeedCapBonus,
    Math.max(0, elapsed - BALANCE.bossAt) * BALANCE.bossSpeedTimeStep +
      Math.max(0, (level || 1) - 15) * BALANCE.bossSpeedLevelStep,
  );
  var speedMul =
    (typeof dungeonDef === "function" && dungeonDef().speedMul) || 1;
  return (BALANCE.bossSpeed + bonus) * speedMul;
}
("use strict");
