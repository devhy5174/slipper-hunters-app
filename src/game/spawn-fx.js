// ============================================================
// src/game/spawn-fx.js
// 스폰·이벤트·타격 이펙트·픽업·배너.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
function rand(min, max) {
  return min + Math.random() * (max - min);
}
function dist(ax, ay, bx, by) {
  var dx = bx - ax,
    dy = by - ay;
  return Math.sqrt(dx * dx + dy * dy);
}
function heroCenterY() {
  return hero.y - 40 * SF;
}
function monCenterY(m) {
  return (
    m.y -
    monDef(m).centerOff * SF * bossCapScale(m) -
    (m.isBoss ? m.airH || 0 : 0)
  );
}
function targetBonus(m) {
  if (m.isBoss) return 47 * SF * bossCapScale(m);
  if (m.type === "tank" || m.type === "ugg") return 14 * SF;
  if (m.type === "fast") return -4 * SF;
  return 0;
}

function resetGame() {
  // 레벨·경험치·카드 능력치는 저장된 성장을 그대로 불러온다.
  // 판마다 초기화되는 건 위치·체력·쿨타임·몬스터 같은 이번 판 상태뿐이다.
  applyGrowthToRun();
  hero = {
    x: W / 2,
    y: H * 0.55,
    face: 1,
    hp: heroMaxHp(),
    moving: false,
    walkT: 0,
    idleT: 0,
    footT: 0,
    footSide: 1,
    action: null,
    hitT: 0,
    invuln: 0,
    archerPoseT: 0,
    archerFace: 1,
    archerAng: 0, // 궁수 발사 포즈 남은 시간/방향/목표 각도
    warriorPoseT: 0,
    warriorFace: 1,
    warriorAng: 0, // 전사 휘두르기 포즈 남은 시간/방향/목표 각도
    magePoseT: 0,
    mageFace: 1,
    mageAng: 0, // 마법사 시전 포즈 남은 시간/방향/목표 각도
    bomberPoseT: 0,
    bomberFace: 1,
    bomberAng: 0, // 폭탄술사 투척 포즈 남은 시간/방향/목표 각도
    bomberEmptyT: 0,
    bomberEmptyTotal: 0,
    bomberPopT: 0, // 던진 뒤 빈손 시간/전체/다시 나타나는 팝
    whirl: null,
    whirlLean: 0, // 전사 회전 베기 상태/이동 방향으로 기우는 양
    defense: null, // 4번 방어 스킬 상태 { job, t, dur, dx, dy, radius, design }
  };
  monsters = [];
  projectiles = [];
  slippers = [];
  basicProjectiles = [];
  pendingBlasts = [];
  basicCd = 0.45; // AUTO를 켠 뒤 첫 기본 공격까지 짧은 유예
  enemyProjectiles = [];
  particles = [];
  floaters = [];
  pickups = [];
  elapsed = 0;
  kills = 0;
  wave = 1; // level·exp는 성장 저장값 유지
  spawnTimer = 1.4;
  shake = 0;
  flashRed = 0;
  bossRef = null;
  spawnPause = 0;
  bossSpawned = false;
  eventIndex = 0;
  currentChoices = []; // pendingChoices도 성장 저장값 유지
  runCoins = 0;
  runCoinsBanked = 0;
  combo = 0;
  comboTimer = 0;
  maxCombo = 0;
  hitStop = 0;
  endingT = 0;
  runEnded = false;
  endClear = false;
  endless = false;
  clearCounted = false;
  bossCount = 0;
  runBossKills = 0;
  nextBossAt = Infinity;
  nextEndlessEventAt = Infinity;
  endlessEventCycle = 0;
  goldTimer = rand(22, 34);
  endReason = null;
  levelOverlay.classList.add("hidden");
  renderHeartSlots(Math.round(heroMaxHp() / TOUCH_DAMAGE));
  bossBar.classList.remove("show");
  bossBanner.classList.remove("show");
  bossBanner.classList.remove("transform");
  transformed = level >= TRANSFORM_LEVEL;
  transformT = 99;
  ultWingT = 99;
  wingDur = ULT_WING_DUR;
  auraSparkT = 0;
  screenFlash = 0;
  ultTint = 0;
  ultHits = [];
  scheduledFx = [];
  levelBadge.classList.toggle("transformed", transformed);
  if (bannerTimeout) {
    clearTimeout(bannerTimeout);
    bannerTimeout = null;
  }
  cooldowns = { kick: 0, job: 0, star: 0, lime: 0, spin: 0, ult: 0 };
  idleControlT = 0;
  kickReaction = null; // 피격 반응은 새 판에서 다시 쌓인다
  joy.x = 0;
  joy.y = 0;
  joy.active = false;
  // 새 판은 항상 수동으로 시작한다. 이전 판에서 AUTO를 켜 뒀어도
  // 던전에 들어가면 꺼진 상태라, 조종하기 전에는 가만히 서 있고
  // 기본 공격도 나가지 않는다. AUTO 버튼을 눌러야 자동사냥이 된다.
  setAutoHunt(false, false);
  autoVec.x = 0;
  autoVec.y = 0;
  autoDesired.x = 0;
  autoDesired.y = 0;
  autoThinkT = 0;
  autoSkillT = 0.2;
  moveKnob(0, 0);
  updateHud(true);
  updateSkillButtons(true);
}

function pickMonsterType() {
  // 던전 구성 안에서 웨이브가 오를수록 새 젤리가 섞인다.
  // 황금 젤리는 여기서 나오지 않고 보너스 타이머로만 등장한다.
  var pool = dungeonDef().monsters;
  var weights = {
    normal: 100,
    fast: wave >= 2 ? Math.min(58, 40 + (wave - 2) * 4) : 0,
    tank: wave >= 3 ? Math.min(30, 20 + (wave - 3) * 2.5) : 0,
    spit: wave >= 4 ? Math.min(26, 18 + (wave - 4) * 2) : 0,
    split: Math.min(34, 14 + (wave - 1) * 4),
    boom: Math.min(28, 9 + (wave - 1) * 4),
    bigtank: wave >= 4 ? Math.min(18, 10 + (wave - 4) * 2) : 0,
    zombie: Math.min(42, 18 + (wave - 1) * 5),
    // 신발장: 슬리퍼 기본, 쪼리 0:30, 어그 1:00, 하이힐 1:30부터
    slipper: 100,
    flip: wave >= 2 ? Math.min(58, 40 + (wave - 2) * 4) : 0,
    ugg: wave >= 3 ? Math.min(30, 20 + (wave - 3) * 2.5) : 0,
    heel: wave >= 4 ? Math.min(26, 18 + (wave - 4) * 2) : 0,
  };
  var spitters = aliveMonsters().filter(function (m) {
    return m.type === "spit";
  }).length;
  if (spitters >= SPITTER_CAP) weights.spit = 0;
  var total = 0;
  pool.forEach(function (t) {
    total += weights[t] || 0;
  });
  var roll = Math.random() * total;
  for (var i = 0; i < pool.length; i++) {
    roll -= weights[pool[i]] || 0;
    if (roll <= 0) return pool[i];
  }
  return pool[0] || "normal"; // 신발장에서는 슬리퍼가 기본 (젤리 없음)
}
function spawnMonster(forceType) {
  var type =
    forceType && MONSTER_TYPES[forceType] ? forceType : pickMonsterType();
  var def = MONSTER_TYPES[type];
  var x = 0,
    y = 0,
    tries = 0;
  do {
    var side = Math.floor(Math.random() * 4);
    if (side === 0) {
      x = rand(44, W - 44);
      y = 126;
    } else if (side === 1) {
      x = rand(44, W - 44);
      y = H - 44;
    } else if (side === 2) {
      x = 44;
      y = rand(150, H - 60);
    } else {
      x = W - 44;
      y = rand(150, H - 60);
    }
    tries++;
  } while (dist(x, y, hero.x, hero.y) < 190 && tries < 12);
  return createMonster(type, x, y);
}
function createMonster(type, x, y) {
  var def = MONSTER_TYPES[type];
  var hp = Math.round(
    monsterHpAt(elapsed, level) * def.hpMul * (dungeonDef().hpMul || 1),
  );
  var m = {
    type: type,
    x: x,
    y: y,
    hp: hp,
    maxHp: hp,
    speed: Math.min(
      168,
      monsterSpeedAt(elapsed, level) *
        def.speedMul *
        (dungeonDef().speedMul || 1) *
        rand(0.88, 1.12),
    ),
    face: hero.x >= x ? 1 : -1,
    hopT: rand(0, 6.28),
    spawnT: 0,
    hitT: 0,
    stun: 0,
    pauseT: 0,
    kx: 0,
    ky: 0,
    dying: 0,
    dead: false,
    burstDone: false,
    spitCd: dungeonAttackCd(rand(1.3, 2.2)),
    spitT: 0,
    spitFired: false,
    defenseHitT: 0,
    orbitDir: Math.random() < 0.5 ? -1 : 1,
    lifeT: 0,
    fuseT: 0,
    dashCd: dungeonAttackCd(rand(2.2, 4.2)),
    dashT: 0,
    wobbleSeed: rand(0, 6.28),
    heelPhase: 0,
    heelT: 0,
    dashDx: 0,
    dashDy: 0,
    spinRot: 0,
    dyingTotal: 0,
  };
  monsters.push(m);
  ringFx(x, y - 6, def.ring);
  return m;
}

function bossAlive() {
  return !!(bossRef && !bossRef.dead && bossRef.dying <= 0);
}
function showBanner(title, sub, isTransform) {
  bannerTitle.textContent = title;
  bannerSub.textContent = sub || "";
  bossBanner.classList.toggle("transform", !!isTransform);
  bossBanner.classList.add("show");
  if (bannerTimeout) clearTimeout(bannerTimeout);
  bannerTimeout = setTimeout(function () {
    bossBanner.classList.remove("show");
  }, 1900);
}
function updateBossBar() {
  if (bossRef && bossRef.dying <= 0) {
    bossNameEl.textContent = monDef(bossRef).name;
    bossBar.classList.add("show");
    bossFill.style.width =
      Math.max(0, (bossRef.hp / bossRef.maxHp) * 100) + "%";
  } else {
    bossBar.classList.remove("show");
  }
}
function spawnBoss() {
  if (bossAlive() || (bossRef && bossRef.dying > 0)) return null;
  // enter from the edge point farthest from the hero
  var spots = [
    { x: W / 2, y: 196 },
    { x: W / 2, y: H - 56 },
    { x: 96, y: H * 0.42 },
    { x: W - 96, y: H * 0.42 },
  ];
  spots.sort(function (a, b) {
    return dist(b.x, b.y, hero.x, hero.y) - dist(a.x, a.y, hero.x, hero.y);
  });
  // 던전 보스: 라임 들판은 왕/여왕이 번갈아, 나머지는 전용 보스.
  // 무한 구간 재등장도 같은 보스가 더 강해져서 온다.
  var bossPool = dungeonDef().bosses;
  var kind =
    bossPool[
      (bossCount + (nextBossKind === "queen" ? 1 : 0)) % bossPool.length
    ];
  bossCount += 1;
  bossSpawned = true;
  nextBossAt = Infinity;
  var hp = bossHpAt(elapsed, level);
  var m = {
    isBoss: true,
    type: "boss",
    bossKind: kind,
    x: spots[0].x,
    y: spots[0].y,
    hp: hp,
    maxHp: hp,
    speed: bossSpeedAt(elapsed, level),
    face: hero.x >= spots[0].x ? 1 : -1,
    hopT: 0,
    spawnT: 0,
    hitT: 0,
    stun: 0,
    pauseT: 0,
    defenseHitT: 0,
    kx: 0,
    ky: 0,
    dying: 0,
    dead: false,
    burstDone: false,
    mode: "entrance",
    modeT: 0,
    jumpCd: dungeonAttackCd(3.2),
    airH: 0,
    touchCd: 0,
    landX: 0,
    landY: 0,
    fromX: 0,
    fromY: 0,
    throwCd: dungeonAttackCd(2.4),
    throwFired: false,
    summonCd: dungeonAttackCd(7),
    summonFired: false,
    patternCd: dungeonAttackCd(3.4),
    patternFired: false,
    fireAng: 0,
    patternKind: "slam",
    spinRot: 0,
    dyingTotal: 0,
    dashDx: 0,
    dashDy: 0,
    orbitDir: Math.random() < 0.5 ? -1 : 1,
  };
  bossRef = m;
  monsters.push(m);
  spawnPause = 2; // normal spawning pauses briefly for the entrance
  ringFx(m.x, m.y - 6, monDef(m).ring);
  var bossTips = {
    king: "착지 링을 피하고, 시간 안에 처치해!",
    queen: "젤리 덩어리를 피하고, 시간 안에 처치해!",
    dragon: "불 뿜기 부채꼴을 피해!",
    pirate: "대포알을 피해!",
    zombieking: "좀비 젤리 소환을 막아!",
    kingslipper: "착지 링과 회전 돌진을 피해!",
  };
  playSfx(kind === "queen" ? "queenAppear" : "bossAppear");
  showBanner(
    monDef(m).name + " 등장!",
    endless
      ? "더 강해져서 돌아왔어! Lv." + level + "의 힘으로 막아봐!"
      : bossTips[kind] || "남은 시간 안에 처치하면 클리어!",
  );
  updateBossBar();
  syncMusic(); // 등장 순간 바로 보스곡(Tiny Titans)으로
  return m;
}

function aliveMonsters() {
  return monsters.filter(function (m) {
    return !m.dead && m.dying <= 0;
  });
}
function nearestMonster(maxDist) {
  var best = null,
    bestD = maxDist || Infinity;
  monsters.forEach(function (m) {
    if (m.dead || m.dying > 0) return;
    var d = dist(hero.x, heroCenterY(), m.x, monCenterY(m));
    if (d < bestD) {
      bestD = d;
      best = m;
    }
  });
  return best;
}

// ---------- effects ----------
function addParticle(p) {
  if (particles.length > 340) particles.splice(0, particles.length - 340);
  particles.push(p);
}
// Effect hierarchy: melee = impact marks only, star magic = a little
// stardust, lime = light shards, death = a small sparkle, level up = a
// gentle upward sprinkle, and 회전 땅찍기 alone keeps the rich burst.
function impactFx(x, y, scale) {
  // white/yellow impact marks only — no stardust for melee hits
  addParticle({
    type: "impact",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 34 * (scale || 1),
    rot: rand(0, 0.8),
    vr: 0,
    life: 0,
    maxLife: 0.24,
    color: "#ffffff",
    altColor: pal().impactAlt,
  });
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 20 * (scale || 1),
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.16,
    color: pal().impactFlash,
  });
}
function starBurstFx(x, y) {
  var P = pal();
  // star magic impact: half the old stardust (8 stars + 16 dust, was
  // 16 + 34) and a faster fade
  var counts = reduced ? 0.45 : 1;
  var n = Math.round(8 * counts);
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
    var sp = rand(80, 200);
    addParticle({
      type: "star",
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.82 - 50,
      size: rand(8, 14),
      rot: rand(0, 6.28),
      vr: rand(-9, 9),
      life: 0,
      maxLife: rand(0.3, 0.45),
      color: P.star,
    });
  }
  var dust = Math.round(16 * counts);
  var colors = ["#ffffff", P.starPale, P.starLight, P.star];
  for (var d = 0; d < dust; d++) {
    var da = rand(0, Math.PI * 2),
      dsp = rand(35, 170);
    addParticle({
      type: d % 4 === 0 ? "spark" : "dot",
      x: x,
      y: y,
      vx: Math.cos(da) * dsp,
      vy: Math.sin(da) * dsp * 0.75 - rand(15, 55),
      size: d % 4 === 0 ? rand(6, 10) : rand(2, 4),
      rot: rand(0, 6.28),
      vr: rand(-6, 6),
      life: -rand(0, 0.06),
      maxLife: rand(0.4, 0.65),
      color: colors[d % colors.length],
    });
  }
  ringFx(x, y, P.starRing);
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 24,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.18,
    color: P.starFlash,
  });
}
// 마법사 직업 스킬(강화 별비) 전용 보랏빛 별 폭발 — 별 마법 버튼의
// 캐릭터 색 별가루와 구분되게 항상 보랏빛으로 터진다.
function violetStarBurstFx(x, y) {
  var counts = reduced ? 0.45 : 1;
  var colors = ["#ffffff", "#e6dcff", "#c9a7ff", "#a78bfa", "#8b5cf6"];
  var n = Math.round(10 * counts);
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
    var sp = rand(85, 215);
    addParticle({
      type: "star",
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.82 - 55,
      size: rand(9, 15),
      rot: rand(0, 6.28),
      vr: rand(-9, 9),
      life: 0,
      maxLife: rand(0.32, 0.5),
      color: colors[i % colors.length],
    });
  }
  var dust = Math.round(14 * counts);
  for (var d = 0; d < dust; d++) {
    var da = rand(0, Math.PI * 2),
      dsp = rand(35, 165);
    addParticle({
      type: d % 4 === 0 ? "spark" : "dot",
      x: x,
      y: y,
      vx: Math.cos(da) * dsp,
      vy: Math.sin(da) * dsp * 0.75 - rand(15, 55),
      size: d % 4 === 0 ? rand(6, 10) : rand(2, 4),
      rot: rand(0, 6.28),
      vr: rand(-6, 6),
      life: -rand(0, 0.06),
      maxLife: rand(0.4, 0.65),
      color: colors[d % colors.length],
    });
  }
  ringFx(x, y, "rgba(167,139,250,.95)");
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 26,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.18,
    color: "rgba(201,167,255,.85)",
  });
}
function limeBurstFx(x, y) {
  // light shards only — lime / mint / green / peach by hero palette
  var P = pal();
  var n = Math.round(10 * (reduced ? 0.45 : 1));
  var colors = [P.light, P.lightLight, P.lightDeep, P.lightPale];
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
    var sp = rand(90, 230);
    addParticle({
      type: "shard",
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.82 - 55,
      size: rand(8, 15),
      rot: rand(0, 6.28),
      vr: rand(-9, 9),
      life: 0,
      maxLife: rand(0.32, 0.5),
      color: colors[i % colors.length],
    });
  }
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 22,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.18,
    color: P.lightFlash,
  });
}
function spinBurstFx(x, y, paletteOverride) {
  var P = paletteOverride || pal();
  // 회전 땅찍기 keeps the rich stardust burst — it is the special AoE.
  // (Per-monster spin hits only get an impact mark; this central burst
  // is where the stardust lives, so it doesn't multiply per target.)
  var counts = reduced ? 0.45 : 1;
  var n = Math.round(18 * counts);
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + rand(-0.25, 0.25);
    var sp = rand(100, 300);
    addParticle({
      type: "star",
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.82 - 70,
      size: rand(10, 19),
      rot: rand(0, 6.28),
      vr: rand(-9, 9),
      life: 0,
      maxLife: rand(0.5, 0.8),
      color: i % 4 === 0 ? P.light : P.star,
    });
  }
  var dust = Math.round(32 * counts);
  var colors = ["#ffffff", P.starPale, P.starLight, P.star, P.starDeep];
  for (var d = 0; d < dust; d++) {
    var da = rand(0, Math.PI * 2),
      dsp = rand(45, 260);
    addParticle({
      type: d % 3 === 0 ? "spark" : "dot",
      x: x,
      y: y,
      vx: Math.cos(da) * dsp,
      vy: Math.sin(da) * dsp * 0.75 - rand(25, 90),
      size: d % 3 === 0 ? rand(8, 15) : rand(2.5, 5.5),
      rot: rand(0, 6.28),
      vr: rand(-6, 6),
      life: -rand(0, 0.12),
      maxLife: rand(0.8, 1.25),
      color: colors[d % colors.length],
    });
  }
  ringFx(x, y, P.starRing);
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 34,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.24,
    color: P.starFlash,
  });
}
function levelUpFx(x, y) {
  // gentle upward stardust sprinkle around the hero, in her colors
  var P = pal();
  ringFx(x, y, P.lightRing);
  var n = Math.round(14 * (reduced ? 0.45 : 1));
  var colors = [P.star, P.starPale, P.light, "#ffffff"];
  for (var i = 0; i < n; i++) {
    addParticle({
      type: i % 3 === 0 ? "star" : "dot",
      x: x + rand(-34, 34) * SF,
      y: y + rand(-6, 26) * SF,
      vx: rand(-14, 14),
      vy: rand(-125, -70),
      size: i % 3 === 0 ? rand(7, 11) : rand(2.5, 4.5),
      rot: rand(0, 6.28),
      vr: rand(-4, 4),
      life: -rand(0, 0.25),
      maxLife: rand(0.85, 1.15),
      color: colors[i % colors.length],
      grav: 0.06,
    });
  }
}
// ----- ult transformation + ultimate effects -----
// Reaching Lv.5 shows nothing: it only unlocks the ult and quietly
// raises damage. The transformation show (burst, aura, wings — no
// "변신!" text banner) plays when the ult is cast, in fireSkill below.
// The sprite itself never changes: transformation is light around her.
function transformFx() {
  var P = pal();
  spinBurstFx(hero.x, heroCenterY()); // rich stardust, her colours
  shockwaveFx(hero.x, hero.y - 4, 150 * SF, [P.starRing, P.lightRing]);
  addParticle({
    type: "pillar",
    x: hero.x,
    y: hero.y,
    vx: 0,
    vy: 0,
    size: 230 * SF,
    w: 54 * SF,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.85,
    color: P.starRing,
    glitter: currentChar === "silver",
  });
  addParticle({
    type: "flash",
    x: hero.x,
    y: heroCenterY(),
    vx: 0,
    vy: 0,
    size: 64,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.4,
    color: P.starFlash,
  });
  levelUpFx(hero.x, heroCenterY());
}
function checkTransform(sfxDelay) {
  // Lv.5 도달: 아무 연출도 없이 필살기 해금 + 공격력 +20%만 조용히 적용.
  // 변신 이펙트·날개는 필살기를 쓸 때만 나오고, 문구 배너는 없다.
  if (transformed || level < TRANSFORM_LEVEL) return false;
  transformed = true;
  levelBadge.classList.add("transformed");
  updateSkillButtons(true);
  updateHud(true);
  return true;
}
function boltPoints(height) {
  // jagged lightning path, relative to the strike point (0,0 at ground)
  var pts = [],
    segs = 6,
    x = rand(-26, 26);
  for (var i = 0; i <= segs; i++) {
    var t = i / segs;
    pts.push({
      x: x * (1 - t) + (i > 0 && i < segs ? rand(-17, 17) : 0),
      y: -height * (1 - t),
    });
  }
  pts[segs].x = 0;
  pts[segs].y = 0;
  return pts;
}
function addBolt(x, y, h, w, color, delay, maxLife, branchCount) {
  // one jagged bolt plus thinner side branches forking off its middle
  var pts = boltPoints(h),
    branches = [];
  for (var b = 0; b < (branchCount || 0); b++) {
    var from = pts[2 + Math.floor(rand(0, 3))];
    var dir = Math.random() < 0.5 ? -1 : 1,
      bl = h * rand(0.22, 0.36);
    var bp = [{ x: from.x, y: from.y }];
    for (var i = 1; i <= 3; i++) {
      bp.push({
        x: from.x + dir * bl * 0.42 * (i / 3) + rand(-8, 8),
        y: from.y + bl * (i / 3),
      });
    }
    branches.push(bp);
  }
  addParticle({
    type: "bolt",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: h,
    w: w,
    rot: 0,
    vr: 0,
    life: -delay,
    maxLife: maxLife,
    color: color,
    pts: pts,
    branches: branches,
  });
}
function arcPoints(len) {
  // jagged horizontal electric arc, centred on (0,0)
  var pts = [],
    segs = 5;
  for (var i = 0; i <= segs; i++) {
    pts.push({
      x: -len / 2 + len * (i / segs),
      y: i === 0 || i === segs ? 0 : rand(-len * 0.14, len * 0.14),
    });
  }
  return pts;
}
function ultSkyFx() {
  // Sky-wide part of the ultimate; the per-monster pillars/bolts and the
  // scheduled hits live in fireSkill. Style differs per character,
  // damage/cooldown are shared (SKILLS.ult).
  var P = pal(),
    kind = ultStyle().kind;
  var counts = reduced ? 0.45 : 1,
    i,
    n;
  if (kind === "star-rain") {
    n = Math.round(34 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "fallstar",
        x: rand(-10, W + 10),
        y: rand(-70, H * 0.32),
        vx: rand(-36, 36),
        vy: rand(270, 430),
        size: rand(9, 18),
        rot: rand(0, 6.28),
        vr: rand(-7, 7),
        life: -rand(0, 0.4),
        maxLife: rand(0.85, 1.2),
        color: i % 4 === 0 ? P.light : P.star,
        grav: 0.22,
      });
    }
    n = Math.round(18 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "dot",
        x: rand(0, W),
        y: rand(-40, H * 0.4),
        vx: rand(-24, 24),
        vy: rand(150, 260),
        size: rand(2.5, 5),
        rot: 0,
        vr: 0,
        life: -rand(0, 0.35),
        maxLife: rand(0.9, 1.3),
        color: i % 2 ? P.light : P.starPale,
        grav: 0.12,
      });
    }
  } else if (kind === "comet-shower") {
    // moonlight comet shower: a big crescent moon glows at the top,
    // comets with long silver/lavender trails rain diagonally through
    // a soft purple wash, and stardust lingers after they pass
    ultTintRgb = "139,92,246";
    ultTint = reduced ? 0.1 : 0.22;
    ultTintDecay = 0.32;
    addParticle({
      type: "bigmoon",
      x: W * 0.7,
      y: 142 * SF,
      vx: -7,
      vy: 3,
      size: 60 * SF,
      rot: -0.32,
      vr: 0,
      life: 0,
      maxLife: 1.55,
      color: P.starLight,
    });
    var cometColors = [
      P.starLight,
      P.star,
      "#ffffff",
      P.light,
      P.starPale,
      P.star,
    ];
    n = Math.round(42 * counts);
    for (i = 0; i < n; i++) {
      var sp = rand(400, 590);
      addParticle({
        type: "comet",
        x: rand(50, W + 230),
        y: rand(-130, H * 0.26),
        vx: -sp * 0.58,
        vy: sp * 0.81,
        size: i % 7 === 0 ? rand(14, 17) : rand(8, 13),
        rot: rand(0, 6.28),
        vr: rand(-5, 5),
        life: -rand(0, 0.38),
        maxLife: rand(0.75, 1.05),
        trail: rand(0.38, 0.54),
        color: cometColors[i % cometColors.length],
        grav: 0.04,
      });
    }
    n = Math.round(12 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "crescent",
        x: rand(20, W - 20),
        y: rand(-60, H * 0.3),
        vx: rand(-52, -20),
        vy: rand(130, 215),
        size: rand(12, 20),
        rot: rand(-0.7, 0.7),
        vr: rand(-2.4, 2.4),
        life: -rand(0, 0.4),
        maxLife: rand(1.05, 1.45),
        color: i % 3 === 0 ? P.lightLight : P.starLight,
        grav: 0.07,
      });
    }
    // lingering glitter powder drifting down slowly in mint / lavender / white
    var dustColors = [P.light, P.starPale, "#ffffff", P.star, P.lightLight];
    n = Math.round(46 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: i % 3 === 0 ? "spark" : "dot",
        x: rand(0, W),
        y: rand(-30, H * 0.55),
        vx: rand(-28, 8),
        vy: rand(42, 112),
        size: i % 3 === 0 ? rand(6, 10) : rand(2.5, 5),
        rot: rand(0, 6.28),
        vr: rand(-5, 5),
        life: -rand(0, 0.55),
        maxLife: rand(1.35, 2.05),
        color: dustColors[i % dustColors.length],
        grav: 0.03,
      });
    }
  } else if (kind === "heart-rain") {
    // pink hearts drifting down with gold sparkles between them
    n = Math.round(30 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "heart",
        x: rand(6, W - 6),
        y: rand(-80, H * 0.3),
        vx: rand(-26, 26),
        vy: rand(215, 360),
        size: rand(10, 19),
        rot: 0,
        vr: 0,
        phase: rand(0, 6.28),
        life: -rand(0, 0.45),
        maxLife: rand(0.95, 1.35),
        color:
          i % 4 === 0
            ? P.starLight
            : i % 4 === 1
              ? P.star
              : i % 4 === 2
                ? "#ff8fc0"
                : P.starDeep,
        grav: 0.14,
      });
    }
    n = Math.round(16 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "fallstar",
        x: rand(-10, W + 10),
        y: rand(-70, H * 0.35),
        vx: rand(-30, 30),
        vy: rand(250, 400),
        size: rand(7, 13),
        rot: rand(0, 6.28),
        vr: rand(-7, 7),
        life: -rand(0, 0.4),
        maxLife: rand(0.85, 1.2),
        color: i % 3 === 0 ? P.light : "#ffd23e",
        grav: 0.2,
      });
    }
    n = Math.round(16 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "dot",
        x: rand(0, W),
        y: rand(-40, H * 0.4),
        vx: rand(-22, 22),
        vy: rand(140, 240),
        size: rand(2.5, 5),
        rot: 0,
        vr: 0,
        life: -rand(0, 0.35),
        maxLife: rand(0.9, 1.3),
        color: i % 2 ? "#ffe98a" : P.starPale,
        grav: 0.12,
      });
    }
  } else {
    // lightning storm: dark blue flash, bolts striking all
    // over the ground, electric arcs crackling between them
    ultTintRgb = "16,38,104";
    ultTint = reduced ? 0.14 : 0.32;
    ultTintDecay = 0.85;
    n = Math.round(14 * counts);
    for (i = 0; i < n; i++) {
      var gy = rand(H * 0.3, H - 26);
      addBolt(
        rand(22, W - 22),
        gy,
        gy + 34,
        rand(2.4, 3.8),
        P.star,
        rand(0, 0.55),
        rand(0.3, 0.46),
        1,
      );
    }
    n = Math.round(8 * counts);
    for (i = 0; i < n; i++) {
      var arcLen = rand(90, 195) * SF;
      addParticle({
        type: "arc",
        x: rand(60, W - 60),
        y: rand(H * 0.14, H * 0.8),
        vx: 0,
        vy: 0,
        size: arcLen,
        w: rand(1.8, 2.6),
        rot: rand(-0.5, 0.5),
        vr: 0,
        life: -rand(0, 0.5),
        maxLife: rand(0.28, 0.42),
        color: i % 3 === 0 ? P.light : P.starLight,
        pts: arcPoints(arcLen),
      });
    }
    n = Math.round(30 * counts);
    for (i = 0; i < n; i++) {
      addParticle({
        type: "spark",
        x: rand(0, W),
        y: rand(0, H * 0.8),
        vx: rand(-95, 95),
        vy: rand(30, 190),
        size: rand(6, 13),
        rot: rand(0, 6.28),
        vr: rand(-9, 9),
        life: -rand(0, 0.45),
        maxLife: rand(0.5, 0.9),
        color: i % 4 === 0 ? "#ffffff" : i % 3 === 0 ? P.light : P.star,
        grav: 0.3,
      });
    }
  }
}
function ultHitFx(x, y) {
  var P = pal(),
    kind = ultStyle().kind;
  if (kind === "heart-rain") {
    starBurstFx(x, y); // pink stars
    ringFx(x, y, P.lightRing); // peach/gold ring
    for (var hi = 0; hi < (reduced ? 2 : 3); hi++) {
      addParticle({
        type: "heart",
        x: x + rand(-18, 18),
        y: y + rand(-12, 4),
        vx: rand(-55, 55),
        vy: rand(-135, -75),
        size: rand(9, 14),
        rot: 0,
        vr: 0,
        phase: rand(0, 6.28),
        life: 0,
        maxLife: rand(0.5, 0.7),
        color: hi % 2 ? P.starLight : P.star,
        grav: 0.3,
      });
    }
    for (var gi = 0; gi < (reduced ? 3 : 5); gi++) {
      addParticle({
        type: "spark",
        x: x + rand(-22, 22),
        y: y + rand(-16, 8),
        vx: rand(-80, 80),
        vy: rand(-130, -40),
        size: rand(6, 10),
        rot: rand(0, 6.28),
        vr: rand(-6, 6),
        life: 0,
        maxLife: rand(0.45, 0.65),
        color: "#ffd23e",
        grav: 0.35,
      });
    }
  } else if (kind === "comet-shower") {
    // mint sparkle burst: shards, double ring, crescents, lingering dust
    limeBurstFx(x, y); // mint shards
    ringFx(x, y, P.starRing);
    addParticle({
      type: "ring",
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      size: 22,
      rot: 0,
      vr: 0,
      life: -0.13,
      maxLife: 0.5,
      color: P.lightRing,
    });
    addParticle({
      type: "flash",
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      size: 34,
      rot: 0,
      vr: 0,
      life: 0,
      maxLife: 0.26,
      color: P.impactFlash,
    });
    for (var i = 0; i < (reduced ? 2 : 3); i++) {
      addParticle({
        type: "crescent",
        x: x + rand(-16, 16),
        y: y + rand(-14, 6),
        vx: rand(-60, 60),
        vy: rand(-120, -60),
        size: rand(11, 16),
        rot: rand(-0.8, 0.8),
        vr: rand(-4, 4),
        life: 0,
        maxLife: rand(0.5, 0.72),
        color: P.starLight,
        grav: 0.25,
      });
    }
    for (var si = 0; si < (reduced ? 2 : 5); si++) {
      var sa = (si / 5) * Math.PI * 2 + rand(-0.3, 0.3),
        ssp = rand(70, 165);
      addParticle({
        type: "spark",
        x: x,
        y: y,
        vx: Math.cos(sa) * ssp,
        vy: Math.sin(sa) * ssp * 0.8 - 42,
        size: rand(7, 11),
        rot: rand(0, 6.28),
        vr: rand(-7, 7),
        life: 0,
        maxLife: rand(0.45, 0.7),
        color: si % 2 ? P.light : "#ffffff",
        grav: 0.3,
      });
    }
    for (var di2 = 0; di2 < (reduced ? 2 : 5); di2++) {
      addParticle({
        type: "dot",
        x: x + rand(-24, 24),
        y: y + rand(-18, 8),
        vx: rand(-24, 24),
        vy: rand(-46, -8),
        size: rand(2.5, 4.5),
        rot: 0,
        vr: 0,
        life: -rand(0, 0.15),
        maxLife: rand(0.9, 1.4),
        color: di2 % 2 ? P.starPale : P.lightLight,
        grav: 0.04,
      });
    }
  } else {
    starBurstFx(x, y); // gold stars (brown) / blue stars (boy)
    if (kind === "lightning") {
      // electric crackle on top: green ring, fast sparks, mini arcs
      ringFx(x, y, P.lightRing);
      addParticle({
        type: "flash",
        x: x,
        y: y,
        vx: 0,
        vy: 0,
        size: 36,
        rot: 0,
        vr: 0,
        life: 0,
        maxLife: 0.22,
        color: P.starFlash,
      });
      for (var ei = 0; ei < (reduced ? 3 : 7); ei++) {
        var ea = (ei / 7) * Math.PI * 2 + rand(-0.3, 0.3),
          esp = rand(110, 240);
        addParticle({
          type: "spark",
          x: x,
          y: y,
          vx: Math.cos(ea) * esp,
          vy: Math.sin(ea) * esp * 0.8 - 55,
          size: rand(7, 12),
          rot: rand(0, 6.28),
          vr: rand(-9, 9),
          life: 0,
          maxLife: rand(0.35, 0.55),
          color: ei % 3 === 0 ? "#ffffff" : ei % 3 === 1 ? P.star : P.light,
          grav: 0.35,
        });
      }
      for (var ai = 0; ai < (reduced ? 1 : 2); ai++) {
        var alen = rand(56, 92) * SF;
        addParticle({
          type: "arc",
          x: x + rand(-10, 10),
          y: y + rand(-16, 6),
          vx: 0,
          vy: 0,
          size: alen,
          w: 2,
          rot: rand(-0.6, 0.6),
          vr: 0,
          life: -ai * 0.09,
          maxLife: 0.3,
          color: P.starLight,
          pts: arcPoints(alen),
        });
      }
    }
  }
}
function hitFx(kind, x, y) {
  if (kind === "star" && currentJob === "mage") starBurstFx(x, y);
  else if (kind === "star") {
    // 직업 스킬 타격: 임팩트 마크 + 직업 색 링·스파크 (별가루 없음)
    impactFx(x, y, 1.2);
    ringFx(x, y, jobDef().ring);
    var starHitColors =
      currentJob === "warrior"
        ? ["#ffffff", "#ffd23e", "#ff9d0a"]
        : currentJob === "archer"
          ? ["#ffffff", "#5eead4", "#2ee6a8"]
          : ["#ffffff", "#ffd23e", "#ff7a1a"];
    jobBurstFx(x, y, starHitColors, 6, 200 * SF, 11 * SF, 0);
  } else if (kind === "lime") {
    // 방어 접촉: 마법사는 캐릭터 빛 파편, 나머지는 직업 색 임팩트
    if (currentJob === "mage") limeBurstFx(x, y);
    else {
      impactFx(x, y, 1.15);
      ringFx(x, y, jobDef().ring);
    }
  } else if (kind === "spin" && currentJob === "mage") impactFx(x, y, 1.25);
  else if (kind === "ult" && currentJob === "mage") ultHitFx(x, y);
  else if (kind === "spin" || kind === "ult") {
    // 직업 색 타격: 임팩트 마크 + 링 + 스파크 (숫자 팝업 색도 직업 색)
    impactFx(x, y, kind === "ult" ? 1.5 : 1.35);
    ringFx(x, y, jobDef().ring);
    var hitColors =
      currentJob === "warrior"
        ? ["#ffffff", "#ffd23e", "#ff9d0a"]
        : currentJob === "archer"
          ? ["#ffffff", "#5eead4", "#2ee6a8"]
          : ["#ffffff", "#ffd23e", "#ff7a1a"];
    jobBurstFx(x, y, hitColors, kind === "ult" ? 9 : 7, 210 * SF, 12 * SF, 0);
  } else if (kind === "basic")
    impactFx(x, y, currentJob === "warrior" ? 1.3 : 1.05);
  else if (kind === "job") {
    impactFx(x, y, currentJob === "warrior" ? 1.45 : 1.15);
    ringFx(x, y, jobDef().ring);
  } else impactFx(x, y, kind === "kick" ? 1.15 : 1);
}
function ringFx(x, y, color) {
  addParticle({
    type: "ring",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 14,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.42,
    color: color,
  });
}
function shockwaveFx(x, y, radius, ringColors) {
  var rc = ringColors || ["rgba(255,210,62,.95)", "rgba(185,230,46,.9)"];
  addParticle({
    type: "shockwave",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: radius,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.55,
    color: rc[0],
  });
  addParticle({
    type: "shockwave",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: radius * 0.8,
    rot: 0,
    vr: 0,
    life: -0.13,
    maxLife: 0.55,
    color: rc[1],
  });
  var cracks = [];
  for (var i = 0; i < 9; i++) {
    cracks.push({
      a: (i / 9) * Math.PI * 2 + rand(-0.22, 0.22),
      len: radius * rand(0.42, 0.78),
      bend: rand(-0.35, 0.35),
    });
  }
  addParticle({
    type: "crack",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: radius * 0.62,
    rot: 0,
    vr: 0,
    life: 0,
    maxLife: 0.95,
    color: rc[0],
    glow2: rc[1],
    cracks: cracks,
  });
}
// ----- 직업 땅찍기·필살기 공용 연출 -----
// 화려하되 모바일이 버벅이지 않게: 파티클은 addParticle 상한(340) 안에서
// 직업 색 빛 궤적·스파크·링으로 풍성하게, 큰 순간은 scheduledFx로
// 착탄 타이밍에 흔들림·히트스톱·소리를 맞춘다.
function scheduleFx(delay, fn) {
  scheduledFx.push({ t: delay, fn: fn });
}
function scheduleSkillHit(kind, m, delay, fromX, fromY) {
  ultHits.push({ m: m, t: delay, kind: kind, fromX: fromX, fromY: fromY });
}
function jobBurstFx(x, y, colors, count, speed, size, delay) {
  var n = Math.round(count * (reduced ? 0.45 : 1));
  for (var i = 0; i < n; i++) {
    var a = (i / Math.max(1, n)) * Math.PI * 2 + rand(-0.3, 0.3);
    var sp = rand(speed * 0.35, speed);
    addParticle({
      type: i % 3 === 0 ? "star" : i % 3 === 1 ? "spark" : "dot",
      x: x,
      y: y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.78 - speed * 0.28,
      size: i % 3 === 2 ? rand(2.5, 5) : rand(size * 0.6, size),
      rot: rand(0, 6.28),
      vr: rand(-9, 9),
      life: -(delay || 0) - rand(0, 0.06),
      maxLife: rand(0.45, 0.85),
      color: colors[i % colors.length],
    });
  }
}
// 전사 금빛 내려찍기: 겹겹 충격파 링 + 갈라진 땅 + 금빛 스파크 기둥
function goldSlamFx(x, y, radius, delay, scale) {
  delay = delay || 0;
  scale = scale || 1;
  if (delay <= 0) {
    shockwaveFx(x, y, radius, [
      "rgba(255,210,62,.98)",
      "rgba(255,240,170,.92)",
    ]);
  } else {
    var gcracks = [];
    for (var gi = 0; gi < 9; gi++) {
      gcracks.push({
        a: (gi / 9) * Math.PI * 2 + rand(-0.22, 0.22),
        len: radius * rand(0.42, 0.78),
        bend: rand(-0.35, 0.35),
      });
    }
    addParticle({
      type: "crack",
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      size: radius * 0.62,
      rot: 0,
      vr: 0,
      life: -delay,
      maxLife: 0.95,
      color: "rgba(255,210,62,.98)",
      glow2: "rgba(255,240,170,.92)",
      cracks: gcracks,
    });
  }
  [0.62, 0.85, 1.12].forEach(function (rf, ri) {
    addParticle({
      type: "shockwave",
      x: x,
      y: y,
      vx: 0,
      vy: 0,
      size: radius * rf,
      rot: 0,
      vr: 0,
      life: -delay - ri * 0.09,
      maxLife: 0.62,
      color: ri % 2 ? "rgba(255,240,170,.95)" : "rgba(255,210,62,.98)",
    });
  });
  addParticle({
    type: "flash",
    x: x,
    y: y - 16 * SF,
    vx: 0,
    vy: 0,
    size: 40 * SF * scale,
    rot: 0,
    vr: 0,
    life: -delay,
    maxLife: 0.3,
    color: "rgba(255,210,62,.9)",
  });
  // 빛기둥은 가늘게: 캐릭터·왕슬리퍼가 가려지지 않게
  addParticle({
    type: "pillar",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 190 * SF * scale,
    w: 30 * SF * scale,
    rot: 0,
    vr: 0,
    life: -delay,
    maxLife: 0.55,
    color: "rgba(255,210,62,.95)",
  });
  jobBurstFx(
    x,
    y - 10 * SF,
    ["#ffffff", "#fff3b0", "#ffd23e", "#ff9d0a"],
    Math.round(30 * scale),
    300 * SF,
    15 * SF,
    delay,
  );
  // 땅에서 솟는 금빛 빛줄기
  var rays = reduced ? 5 : 10;
  for (var i = 0; i < rays; i++) {
    var ra = (i / rays) * Math.PI * 2 + rand(-0.15, 0.15);
    addParticle({
      type: "spark",
      x: x + Math.cos(ra) * radius * rand(0.25, 0.8),
      y: y + Math.sin(ra) * radius * 0.5 * rand(0.25, 0.8),
      vx: Math.cos(ra) * rand(30, 90),
      vy: rand(-230, -130),
      size: rand(8, 14) * SF,
      rot: rand(0, 6.28),
      vr: rand(-7, 7),
      life: -delay - rand(0, 0.1),
      maxLife: rand(0.5, 0.8),
      color: i % 3 === 0 ? "#ffffff" : "#ffd23e",
      grav: 0.35,
    });
  }
}
// 폭탄술사 대폭발: 주황 충격파 + 섬광 + 불꽃 스파크 + 연기
function explosionFx(x, y, radius, delay, scale) {
  delay = delay || 0;
  scale = scale || 1;
  [0.7, 1.0].forEach(function (rf, ri) {
    addParticle({
      type: "shockwave",
      x: x,
      y: y + 8 * SF,
      vx: 0,
      vy: 0,
      size: radius * rf,
      rot: 0,
      vr: 0,
      life: -delay - ri * 0.08,
      maxLife: 0.58,
      color: ri ? "rgba(255,210,62,.92)" : "rgba(255,122,26,.98)",
    });
  });
  var cracks = [];
  for (var ci = 0; ci < 8; ci++) {
    cracks.push({
      a: (ci / 8) * Math.PI * 2 + rand(-0.22, 0.22),
      len: radius * rand(0.4, 0.75),
      bend: rand(-0.35, 0.35),
    });
  }
  addParticle({
    type: "crack",
    x: x,
    y: y + 8 * SF,
    vx: 0,
    vy: 0,
    size: radius * 0.6,
    rot: 0,
    vr: 0,
    life: -delay,
    maxLife: 0.9,
    color: "rgba(255,157,60,.95)",
    glow2: "rgba(255,210,62,.9)",
    cracks: cracks,
  });
  addParticle({
    type: "flash",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: 56 * SF * scale,
    rot: 0,
    vr: 0,
    life: -delay,
    maxLife: 0.28,
    color: "rgba(255,122,26,.9)",
  });
  jobBurstFx(
    x,
    y,
    ["#ffffff", "#ffd23e", "#ff9d3c", "#ff5e1a", "#ff6bb5"],
    Math.round(28 * scale),
    320 * SF,
    15 * SF,
    delay,
  );
  // 연기 뭉게뭉게 (천천히 떠오르는 회보라 점)
  var smoke = Math.round(9 * scale * (reduced ? 0.45 : 1));
  for (var si = 0; si < smoke; si++) {
    addParticle({
      type: "dot",
      x: x + rand(-34, 34) * SF * scale,
      y: y + rand(-16, 10) * SF,
      vx: rand(-26, 26),
      vy: rand(-72, -34),
      size: rand(7, 13) * SF,
      rot: 0,
      vr: 0,
      life: -delay - rand(0, 0.12),
      maxLife: rand(0.7, 1.1),
      color: si % 2 ? "rgba(180,170,205,.55)" : "rgba(255,171,94,.5)",
      grav: -0.12,
    });
  }
}
// 궁수 화살비/빛 화살 폭풍: 착탄 지점마다 하늘에서 슬리퍼 화살·빛 화살이
// 비스듬히 쏟아지고, 닿는 순간 민트 링이 퍼진다
function arrowRainFx(points, light) {
  points.forEach(function (pt, i) {
    var fallDur = light ? 0.3 : 0.36;
    var vx = (hero.face > 0 ? -1 : 1) * (light ? 105 : 72) * SF;
    var vy = (light ? 700 : 620) * SF;
    addParticle({
      type: "arrowrain",
      x: pt.x - vx * fallDur,
      y: pt.y - vy * fallDur,
      vx: vx,
      vy: vy,
      size: (light ? 15 : 17) * SF,
      rot: Math.atan2(vy, vx),
      vr: 0,
      life: -pt.delay,
      maxLife: fallDur + 0.06,
      color: i % 4 === 0 ? "#ffffff" : "#2ee6a8",
      light: !!light && i % 4 !== 0,
      design: currentSlipper,
    });
    addParticle({
      type: "ring",
      x: pt.x,
      y: pt.y + 8 * SF,
      vx: 0,
      vy: 0,
      size: 10 * SF,
      rot: 0,
      vr: 0,
      life: -(pt.delay + fallDur),
      maxLife: 0.4,
      color: "rgba(46,230,168,.95)",
    });
    if (i % 3 === 0) {
      addParticle({
        type: "spark",
        x: pt.x,
        y: pt.y,
        vx: rand(-70, 70),
        vy: rand(-150, -70),
        size: rand(7, 11) * SF,
        rot: rand(0, 6.28),
        vr: rand(-7, 7),
        life: -(pt.delay + fallDur),
        maxLife: rand(0.35, 0.55),
        color: i % 2 ? "#a7f3d0" : "#ffffff",
        grav: 0.4,
      });
    }
  });
}
// 큰 폭탄가 착탄 지점으로 떨어진다 (폭발은 scheduledFx가 터뜨림)
function bombDropFx(x, y, delay, fallDur, size) {
  addParticle({
    type: "bombdrop",
    x: x,
    y: y,
    vx: 0,
    vy: 0,
    size: size,
    rot: rand(-0.4, 0.4),
    vr: (reduced ? 3 : 8) * hero.face,
    life: -delay,
    maxLife: fallDur,
    color: "#ff9d3c",
    design: currentSlipper,
  });
}
function jellyBurst(x, y, burstColors) {
  // monster death: a small sparkle only — the death sprite's own
  // sparkle frame (death-2) carries the moment
  var colors = burstColors || ["#ffffff", "#d8c2ff", "#c9a7ff", "#fff3b0"];
  var n = reduced ? 4 : 7;
  for (var i = 0; i < n; i++) {
    var a = (i / n) * Math.PI * 2 + rand(-0.3, 0.3);
    var sp = rand(35, 95);
    addParticle({
      type: "spark",
      x: x + rand(-14, 14),
      y: y + rand(-10, 8),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp * 0.6 - 45,
      size: rand(6, 11),
      rot: rand(0, 6.28),
      vr: rand(-5, 5),
      life: -rand(0, 0.1),
      maxLife: rand(0.45, 0.7),
      color: colors[i % colors.length],
    });
  }
}
function addFloater(text, x, y, size, color, sub) {
  floaters.push({
    text: text,
    sub: sub || null,
    x: x,
    y: y,
    size: size,
    color: color,
    life: 0,
    maxLife: 1.05,
  });
}

// ---------- pickups (경험치 구슬 · 코인 · 하트 · 폭탄) ----------
function dropPickup(kind, x, y, value) {
  pickups.push({
    kind: kind,
    x: x + rand(-12, 12),
    y: y + rand(-8, 8),
    vx: rand(-46, 46),
    vy: rand(-70, -18),
    value: value || 1,
    t: 0,
  });
  if (pickups.length > 90) {
    // 구슬이 너무 쌓이면 가장 오래된 경험치 구슬부터 합친다
    var merged = false;
    for (var i = 0; i < pickups.length && !merged; i++) {
      if (pickups[i].kind === "exp") {
        for (var j = pickups.length - 1; j > i; j--) {
          if (pickups[j].kind === "exp") {
            pickups[i].value += pickups[j].value;
            pickups.splice(j, 1);
            merged = true;
            break;
          }
        }
      }
    }
  }
}
function collectPickup(pk) {
  if (pk.kind === "exp") {
    playSfx("expPickup");
    gainExp(pk.value * mods.expMul);
  } else if (pk.kind === "coin") {
    runCoins += pk.value * mods.coinMul;
    bankRunCoins(); // 먹는 즉시 보유 코인에 저장
    playSfx("coinPickup");
    addFloater(
      "+" + pk.value + " 코인",
      hero.x,
      hero.y - 104 * SF,
      21,
      "#ffd23e",
    );
    updateHud(true);
  } else if (pk.kind === "heart") {
    hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE);
    playSfx("heartPickup");
    addFloater("+1 ♥", hero.x, hero.y - 104 * SF, 26, "#ff8fab");
    levelUpFx(hero.x, heroCenterY());
    updateHud(true);
  } else if (pk.kind === "bomb") {
    jellyBomb();
  }
}
function updatePickups(dt) {
  var mr = magnetRadius() * SF;
  pickups.forEach(function (pk) {
    pk.t += dt;
    var dx = hero.x - pk.x,
      dy = heroCenterY() - pk.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    if (d < mr) {
      // 자석 범위 안에서는 주인공에게 빨려 들어온다
      var pull = 620 * (1 - d / (mr * 1.6));
      pk.vx += (dx / d) * pull * dt * 3.2;
      pk.vy += (dy / d) * pull * dt * 3.2;
    } else {
      pk.vx *= Math.pow(0.02, dt);
      pk.vy = pk.vy * Math.pow(0.02, dt) + 26 * dt; // 살짝 가라앉으며 멈춤
    }
    var sp = Math.sqrt(pk.vx * pk.vx + pk.vy * pk.vy);
    if (sp > 560) {
      pk.vx = (pk.vx / sp) * 560;
      pk.vy = (pk.vy / sp) * 560;
    }
    pk.x += pk.vx * dt;
    pk.y += pk.vy * dt;
    if (d < 40 * SF && state === "playing") {
      pk.collected = true;
      collectPickup(pk);
    }
  });
  pickups = pickups.filter(function (pk) {
    return !pk.collected;
  });
}
function jellyBomb() {
  // 화면의 모든 젤리에게 피해 + 넉백 (보스 포함, 단일 대상 규칙과 무관한 아이템)
  playSfx("bombBlast");
  if (!reduced) {
    shake = Math.max(shake, 10);
    hitStop = Math.max(hitStop, 0.07);
  }
  screenFlash = Math.max(screenFlash, reduced ? 0.14 : 0.34);
  shockwaveFx(hero.x, hero.y - 4, Math.min(330, W * 0.46), [
    pal().starRing,
    pal().lightRing,
  ]);
  addFloater("젤리 폭탄!", hero.x, hero.y - 128 * SF, 34, "#ffd23e");
  aliveMonsters()
    .slice()
    .forEach(function (m) {
      damageMonster(m, "bomb", hero.x, heroCenterY());
    });
}

// ---------- 레벨업 3택 ----------
// 선택지 풀: 공통 18종 + 방어 카드 1종(직업별 거리·시간) +
// 직업 전용 12종(직업마다 3장, 고른 직업 것만 섞인다).
// 같은 카드를 반복해 쌓을 수 있고, 카드에 보유 개수를 표시한다.
var UPGRADES = [
  {
    id: "jobUp",
    name: "직업 스킬 강화",
    icon: "✜",
    color: "#ffd23e",
    desc: "직업 스킬 피해 +25%",
    weight: 10,
  },
  {
    id: "kickUp",
    name: "슬리퍼 강화",
    icon: "➤",
    color: "#b9e62e",
    desc: "발차기 슬리퍼 피해 +25%",
    weight: 10,
  },
  {
    id: "starUp",
    name: "별 마법 강화",
    icon: "★",
    color: "#ffe98a",
    desc: "별 마법 피해 +25%",
    weight: 10,
  },
  // 방어 카드: 이름·설명·효과는 직업마다 다르다(DEFENSE_CARD).
  // 아래 name/desc는 표시 교체 전 기본값이다.
  {
    id: "limeUp",
    name: "방어 스킬 강화",
    icon: "⬢",
    color: "#dcf78a",
    desc: "방어 거리·시간 +15% (최대 1.75배)",
    weight: 13,
  },
  {
    id: "spinUp",
    name: "회전 땅찍기 강화",
    icon: "◎",
    color: "#c4a6ff",
    desc: "회전 땅찍기 피해 +30%",
    weight: 8,
  },
  {
    id: "ultUp",
    name: "필살기 강화",
    icon: "✦",
    color: "#ffd9ec",
    desc: "필살기 피해 +30%",
    weight: 7,
    needsTransform: true,
  },
  {
    id: "atkUp",
    name: "공격력 UP",
    icon: "▲",
    color: "#ffb3d9",
    desc: "모든 공격 피해 +12%",
    weight: 10,
  },
  {
    id: "speedUp",
    name: "이동속도 UP",
    icon: "»",
    color: "#a5d8ff",
    desc: "이동속도 +10% (최대 1.6배)",
    weight: 8,
  },
  {
    id: "maxHpUp",
    name: "최대 체력 UP",
    icon: "♥",
    color: "#ff8fab",
    desc: "하트 +1개, 그만큼 회복 (최대 +8개)",
    weight: 7,
  },
  {
    id: "magnetUp",
    name: "자석 범위 UP",
    icon: "◉",
    color: "#5eead4",
    desc: "구슬·코인 자석 범위 +45 (최대 +225)",
    weight: 8,
  },
  {
    id: "cdUp",
    name: "쿨타임 감소",
    icon: "◐",
    color: "#e6dcff",
    desc: "스킬 쿨타임 -8% (하한 0.45배)",
    weight: 8,
  },
  {
    id: "critUp",
    name: "치명타",
    icon: "✸",
    color: "#ffd23e",
    desc: "치명타 확률 +10% (최대 60%, 피해 1.8배)",
    weight: 8,
  },
  {
    id: "expUp",
    name: "경험치 UP",
    icon: "↗",
    color: "#b9e62e",
    desc: "경험치 획득 +15% (최대 2배)",
    weight: 7,
  },
  {
    id: "coinUp",
    name: "코인 UP",
    icon: "●",
    color: "#ffd23e",
    desc: "코인 획득 +25% (최대 3배)",
    weight: 6,
  },
  {
    id: "shieldUp",
    name: "보호막",
    icon: "⬢",
    color: "#a5d8ff",
    desc: "피해 1회를 막아줘 (최대 3겹)",
    weight: 6,
  },
  {
    id: "toughUp",
    name: "튼튼함",
    icon: "⬣",
    color: "#cfc8e8",
    desc: "맞은 뒤 무적 시간 +0.4초 (최대 +1.6초)",
    weight: 6,
  },
  {
    id: "healNow",
    name: "하트 회복",
    icon: "✚",
    color: "#ff8fab",
    desc: "지금 하트 2개 회복",
    weight: 7,
    instant: true,
  },
  {
    id: "bombNow",
    name: "젤리 폭탄",
    icon: "✺",
    color: "#ffab5e",
    desc: "지금 화면 전체 젤리에게 피해",
    weight: 5,
    instant: true,
  },
  {
    id: "magnetNow",
    name: "자석 폭발",
    icon: "✧",
    color: "#5eead4",
    desc: "지금 모든 구슬·코인을 끌어와",
    weight: 5,
    instant: true,
  },
  // 전사 전용
  {
    id: "kingBigger",
    job: "warrior",
    name: "왕슬리퍼 더 크게",
    icon: "♛",
    color: "#b9e62e",
    desc: "휘두르기 범위 +20%, 피해 +10% (범위 최대 1.7배)",
    weight: 14,
  },
  {
    id: "kingFaster",
    job: "warrior",
    name: "연속 휘두르기",
    icon: "↻",
    color: "#dcf78a",
    desc: "기본 공격 쿨타임 -16% (하한 0.45배)",
    weight: 13,
  },
  {
    id: "kingShock",
    job: "warrior",
    name: "왕슬리퍼 충격파",
    icon: "✺",
    color: "#ffd23e",
    desc: "기본 공격 피해 +18%, 넉백 +60% (넉백 최대 2.6배)",
    weight: 13,
  },
  // 궁수 전용
  {
    id: "arrowSplit",
    job: "archer",
    name: "소용돌이 화살",
    icon: "➶",
    color: "#2ee6a8",
    desc: "기본 화살이 주변을 소용돌이치며 날아가 (최대 4단계)",
    weight: 14,
  },
  {
    id: "arrowPierce",
    job: "archer",
    name: "화살 더 멀리",
    icon: "➤",
    color: "#a7f3d0",
    desc: "화살 거리 +16%, 피해 +10% (최대 1.7배)",
    weight: 13,
  },
  {
    id: "arrowWind",
    job: "archer",
    name: "바람 걸음",
    icon: "»",
    color: "#5eead4",
    desc: "기본 공격 쿨타임 -14%, 이동 +6%",
    weight: 13,
  },
  // 마법사 전용
  {
    id: "starWider",
    job: "mage",
    name: "별비 범위 확대",
    icon: "★",
    color: "#c9a7ff",
    desc: "별비 범위 +16% (최대 1.7배)",
    weight: 14,
  },
  {
    id: "starTwin",
    job: "mage",
    name: "쌍별 낙하",
    icon: "✦",
    color: "#e6dcff",
    desc: "별비가 한 곳 더 떨어져 (피해 75%, 최대 +2곳)",
    weight: 13,
  },
  {
    id: "starFaster",
    job: "mage",
    name: "별빛 가속",
    icon: "◐",
    color: "#a78bfa",
    desc: "기본 공격 쿨타임 -18% (하한 0.45배)",
    weight: 13,
  },
  // 폭탄술사 전용
  {
    id: "bombChain",
    job: "bomber",
    name: "폭탄 연쇄 폭발",
    icon: "✸",
    color: "#ffab5e",
    desc: "연쇄 폭발 +1회 (피해 70%, 최대 3회)",
    weight: 14,
  },
  {
    id: "bombBigger",
    job: "bomber",
    name: "폭탄 더 크게",
    icon: "●",
    color: "#ffc98a",
    desc: "폭발 범위 +22%, 피해 +10% (범위 최대 1.9배)",
    weight: 13,
  },
  {
    id: "bombFaster",
    job: "bomber",
    name: "빠른 투척",
    icon: "↻",
    color: "#ff9ec7",
    desc: "기본 공격 쿨타임 -16% (하한 0.45배)",
    weight: 13,
  },
];
function upgradeDef(id) {
  for (var i = 0; i < UPGRADES.length; i++)
    if (UPGRADES[i].id === id) return UPGRADES[i];
  return null;
}
// 방어 카드 직업별 표시: 전사 돌진 거리 / 궁수 회전 시간 /
// 마법사 순간이동 거리 / 폭탄술사 연막 시간이 한 장 +15%씩
// 최대 1.75배까지 늘어난다. 수치 문자열은 DEFENSE_STEP·
// DEFENSE_POWER_CAP과 같이 맞춘다.
var DEFENSE_CARD = {
  warrior: {
    name: "방패돌진 거리 UP",
    desc: "돌진 거리 +15% (최대 1.75배)",
    capped: "돌진 거리 최대!",
  },
  archer: {
    name: "회전방패 시간 UP",
    desc: "회전 시간 +15% (최대 1.75배)",
    capped: "회전 시간 최대!",
  },
  mage: {
    name: "순간이동 거리 UP",
    desc: "순간이동 거리 +15% (최대 1.75배)",
    capped: "순간이동 거리 최대!",
  },
  bomber: {
    name: "연막 시간 UP",
    desc: "연막 시간 +15% (최대 1.75배)",
    capped: "연막 시간 최대!",
  },
};
function defenseCard() {
  return DEFENSE_CARD[currentJob] || DEFENSE_CARD.warrior;
}
// 상한에 닿은 카드의 전환 효과 설명 (아직 상한 전이면 null).
// applyUpgrade의 전환 수치와 반드시 같이 맞춘다.
function cappedUpgradeDesc(id) {
  switch (id) {
    case "speedUp":
      return mods.speedMul >= SPEED_MUL_CAP ? "이동속도 최대! 피해 +6%" : null;
    case "maxHpUp":
      return mods.maxHpBonus >= MAX_HP_BONUS_CAP * TOUCH_DAMAGE
        ? "하트 최대! 하트 2개 회복, 피해 +6%"
        : null;
    case "magnetUp":
      return mods.magnetBonus >= MAGNET_BONUS_CAP
        ? "자석 범위 최대! 피해 +6%"
        : null;
    case "cdUp":
      return mods.cdMul <= CD_MUL_FLOOR ? "쿨타임 최소! 피해 +8%" : null;
    case "critUp":
      return mods.critChance >= CRIT_CHANCE_CAP
        ? "치명타 확률 최대 60%! 치명타 피해 +15%"
        : null;
    case "expUp":
      return mods.expMul >= EXP_MUL_CAP ? "경험치 획득 최대! 피해 +8%" : null;
    case "coinUp":
      return mods.coinMul >= COIN_MUL_CAP ? "코인 획득 최대! 피해 +8%" : null;
    case "limeUp":
      if ((mods.skillMul.lime || 1) < DEFENSE_POWER_CAP) return null;
      return (mods.defenseCdMul || 1) > DEFENSE_CD_MUL_FLOOR
        ? defenseCard().capped + " 방어 쿨타임 -6% (최소 0.75배)"
        : "방어 쿨타임 최소! 피해 +8%";
    case "shieldUp":
      return mods.shield >= SHIELD_CAP
        ? "보호막 최대 3겹! 하트 1개 회복, 피해 +6%"
        : null;
    case "toughUp":
      return mods.invulnBonus >= INVULN_BONUS_CAP
        ? "무적 시간 최대! 피해 +8%"
        : null;
    case "kingFaster":
    case "starFaster":
    case "bombFaster":
      return mods.job.cdMul <= JOB_CD_MUL_FLOOR
        ? "기본 공격 쿨타임 최소! 기본 공격 피해 +12%"
        : null;
    case "kingShock":
      return mods.job.knockMul >= WARRIOR_KNOCK_CAP
        ? "기본 공격 피해 +18% (넉백 최대)"
        : null;
    case "arrowSplit":
      return (mods.job.swirl || 0) >= ARCHER_SWIRL_CAP
        ? "소용돌이 최대! 기본 공격 피해 +18%"
        : null;
    case "arrowWind": {
      var cdCapped = mods.job.cdMul <= JOB_CD_MUL_FLOOR;
      var spCapped = mods.speedMul >= SPEED_MUL_CAP;
      if (cdCapped && spCapped) return "쿨타임·이동속도 최대! 피해 +12%";
      if (cdCapped) return "기본 공격 피해 +8%, 이동 +6%";
      if (spCapped) return "기본 공격 쿨타임 -14%, 피해 +4%";
      return null;
    }
    case "starTwin":
      return mods.job.extra >= MAGE_TWIN_CAP
        ? "별비 지점 최대! 기본 공격 피해 +15%"
        : null;
    case "bombChain":
      return mods.job.extra >= BOMBER_CHAIN_CAP
        ? "연쇄 폭발 최대! 기본 공격 피해 +15%"
        : null;
    case "bombBigger":
      return mods.job.sizeMul >= BOMBER_SIZE_CAP
        ? "폭발 범위 최대! 기본 공격 피해 +18%"
        : null;
    default:
      return null;
  }
}
// 직업 스킬 강화 카드는 고른 직업의 스킬 이름·아이콘·색으로 보여준다
