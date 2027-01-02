// ============================================================
// src/game/update.js
// 입력, 자동사냥, 몬스터·보스 AI, 매 프레임 갱신.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
function inputVector() {
  var x = 0,
    y = 0;
  if (keys.left) x -= 1;
  if (keys.right) x += 1;
  if (keys.up) y -= 1;
  if (keys.down) y += 1;
  if (x !== 0 || y !== 0) {
    var len = Math.sqrt(x * x + y * y);
    return { x: x / len, y: y / len };
  }
  if (joy.active || joy.x !== 0 || joy.y !== 0) return { x: joy.x, y: joy.y };
  return { x: 0, y: 0 };
}
function manualInputActive() {
  return joy.active || keys.left || keys.right || keys.up || keys.down;
}

// ---------- auto hunt ----------
// A helpful but imperfect pilot: it re-decides only every 0.18s, steers
// with smoothing lag, runs at 88% speed and checks skills every 0.25s,
// so a human still kites and reacts better. It chases the nearest
// monster, orbits it at melee-ish range, backs off when crowded,
// avoids the walls, and runs out of the boss landing ring once it locks.
// Holding the joystick (or WASD) overrides its movement until released,
// while auto skills keep firing; manual skill buttons always work.
var autoHunt = false;
var autoVec = { x: 0, y: 0 };
var autoDesired = { x: 0, y: 0 };
var autoThinkT = 0,
  autoSkillT = 0;
var autoOrbitDir = 1,
  autoOrbitT = 0;

function setAutoHunt(on, announce) {
  autoHunt = !!on;
  autoVec.x = 0;
  autoVec.y = 0;
  autoDesired.x = 0;
  autoDesired.y = 0;
  autoThinkT = 0;
  autoSkillT = 0.15;
  autoBtn.classList.toggle("on", autoHunt);
  autoBtn.setAttribute("aria-pressed", autoHunt ? "true" : "false");
  autoBtn.setAttribute(
    "aria-label",
    autoHunt ? "자동사냥 끄기" : "자동사냥 켜기",
  );
  joystickEl.classList.toggle("auto", autoHunt);
  if (!autoHunt && !joy.active) moveKnob(0, 0);
  if (announce) {
    playSfx(autoHunt ? "waveUp" : "blip");
    if (state === "playing" && hero) {
      addFloater(
        autoHunt ? "자동사냥 ON" : "자동사냥 OFF",
        hero.x,
        hero.y - 118 * SF,
        28,
        autoHunt ? pal().light : "#cfc8e8",
      );
    }
  }
}
(function () {
  var suppressClickUntil = 0;
  autoBtn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    suppressClickUntil = Date.now() + 500;
    ensureAudio();
    markManualControl();
    setAutoHunt(!autoHunt, true);
  });
  autoBtn.addEventListener("click", function () {
    if (Date.now() < suppressClickUntil) return;
    ensureAudio();
    markManualControl();
    setAutoHunt(!autoHunt, true); // keyboard activation
  });
})();

function bossTelegraphThreat() {
  // the landing ring only matters once it locks (before that it tracks
  // the hero, so running early gains nothing)
  if (!bossAlive()) return null;
  var m = bossRef;
  if (m.bossKind !== "king" && m.bossKind !== "kingslipper") return null;
  if ((m.mode === "crouch" && m.landLocked) || m.mode === "leap") return m;
  return null;
}

function projectileThreat() {
  // nearest incoming jelly blob whose path will pass close to the hero
  var best = null,
    bestT = Infinity;
  enemyProjectiles.forEach(function (p) {
    var rx = hero.x - p.x,
      ry = heroCenterY() - p.y;
    var vv = p.vx * p.vx + p.vy * p.vy;
    if (!vv) return;
    var t = (rx * p.vx + ry * p.vy) / vv; // time of closest approach
    if (t < 0 || t > 0.6) return;
    var cx = p.x + p.vx * t,
      cy = p.y + p.vy * t;
    var miss = dist(hero.x, heroCenterY(), cx, cy);
    if (miss < 72 * SF && t < bestT) {
      bestT = t;
      best = { p: p, t: t, miss: miss };
    }
  });
  return best;
}

function computeAutoDesired() {
  var alive = aliveMonsters();
  // 1) get out of the boss landing ring first, whatever else is happening
  var threat = bossTelegraphThreat();
  if (threat) {
    var ld = dist(hero.x, hero.y, threat.landX, threat.landY);
    if (ld < bossLandingRadius() + 48) {
      var fx = hero.x - threat.landX,
        fy = hero.y - threat.landY;
      if (ld < 8) {
        fx = hero.x - threat.x;
        fy = hero.y - threat.y;
        ld = Math.sqrt(fx * fx + fy * fy);
      }
      if (ld < 8) {
        fx = hero.face;
        fy = 0.4;
        ld = Math.sqrt(fx * fx + fy * fy);
      }
      // bias toward the middle so fleeing doesn't pin the hero to a wall
      var cx = W / 2 - hero.x,
        cy = H * 0.55 - hero.y;
      var cl = Math.sqrt(cx * cx + cy * cy) || 1;
      var vx = fx / ld + (cx / cl) * 0.35;
      var vy = fy / ld + (cy / cl) * 0.35;
      var vl = Math.sqrt(vx * vx + vy * vy) || 1;
      return { x: vx / vl, y: vy / vl };
    }
  }
  // 1b) sidestep an incoming jelly blob, perpendicular to its path
  var blob = projectileThreat();
  if (blob) {
    var pvx = blob.p.vx,
      pvy = blob.p.vy;
    var pl = Math.sqrt(pvx * pvx + pvy * pvy) || 1;
    // perpendicular, on the side the hero already is (shorter escape)
    var side =
      (hero.x - blob.p.x) * -pvy + (heroCenterY() - blob.p.y) * pvx >= 0
        ? 1
        : -1;
    var dx2 = (-pvy / pl) * side,
      dy2 = (pvx / pl) * side;
    // bias toward the middle so dodging doesn't pin the hero to a wall
    var ccx = W / 2 - hero.x,
      ccy = H * 0.55 - hero.y;
    var ccl2 = Math.sqrt(ccx * ccx + ccy * ccy) || 1;
    var vx2 = dx2 + (ccx / ccl2) * 0.3;
    var vy2 = dy2 + (ccy / ccl2) * 0.3;
    var vl2 = Math.sqrt(vx2 * vx2 + vy2 * vy2) || 1;
    return { x: vx2 / vl2, y: vy2 / vl2 };
  }
  // 2) nothing to hunt: grab the nearest pickup, else drift to the middle
  if (!alive.length && pickups.length) {
    var pkBest = null,
      pkD = Infinity;
    pickups.forEach(function (pk) {
      var pd = dist(hero.x, hero.y, pk.x, pk.y);
      if (pd < pkD) {
        pkD = pd;
        pkBest = pk;
      }
    });
    if (pkBest && pkD > 30) {
      return {
        x: ((pkBest.x - hero.x) / pkD) * 0.9,
        y: ((pkBest.y - hero.y) / pkD) * 0.9,
      };
    }
  }
  if (!alive.length) {
    var dx = W / 2 - hero.x,
      dy = H * 0.55 - hero.y;
    var d = Math.sqrt(dx * dx + dy * dy);
    if (d < 46) return { x: 0, y: 0 };
    return { x: (dx / d) * 0.7, y: (dy / d) * 0.7 };
  }
  // nearest monster (feet distance, matching movement)
  var nearest = null,
    nd = Infinity;
  alive.forEach(function (m) {
    var md = dist(hero.x, hero.y, m.x, m.y);
    if (md < nd) {
      nd = md;
      nearest = m;
    }
  });
  var mx = 0,
    my = 0,
    closeCount = 0;
  // 3) repulsion: back away from anything crowding in, hardest up close
  alive.forEach(function (m) {
    var dx = hero.x - m.x,
      dy = hero.y - m.y;
    var d = Math.sqrt(dx * dx + dy * dy) || 1;
    var danger =
      (m.isBoss
        ? 198
        : m.type === "tank" || m.type === "ugg"
          ? 168
          : m.type === "fast" || m.type === "flip"
            ? 164
            : m.type === "heel"
              ? 176
              : m.type === "spit"
                ? 128
                : 152) * SF;
    if (d < danger) {
      closeCount += 1;
      var w = 1 - d / danger;
      w = w * w * 2.4 + (d < 74 * SF ? 0.9 : 0);
      mx += (dx / d) * w;
      my += (dy / d) * w;
    }
  });
  // 4) chase when far, orbit at a kiting distance when in range
  var rx = (hero.x - nearest.x) / (nd || 1); // away from the nearest
  var ry = (hero.y - nearest.y) / (nd || 1);
  // 직업별 거리 감각: 전사는 붙고, 궁수·마법사는 멀리서, 폭탄술사는 중간
  var jobDist =
    currentJob === "warrior"
      ? 92
      : currentJob === "archer"
        ? 152
        : currentJob === "mage"
          ? 142
          : 128;
  var desired =
    (nearest.isBoss
      ? 136
      : nearest.type === "tank" || nearest.type === "ugg"
        ? Math.max(jobDist, 128)
        : nearest.type === "spit"
          ? 104
          : jobDist) * SF;
  if (nd > desired + 24) {
    mx += -rx * 1.05;
    my += -ry * 1.05;
  } else {
    mx += -ry * autoOrbitDir * 0.8;
    my += rx * autoOrbitDir * 0.8;
    var radialPush = (desired - nd) / desired;
    mx += rx * radialPush * 0.7;
    my += ry * radialPush * 0.7;
  }
  // 5) wall avoidance so kiting never corners the hero (or hides her
  //    behind the joystick / skill buttons along the bottom)
  if (hero.x < 102) mx += ((102 - hero.x) / 102) * 1.5;
  if (hero.x > W - 102) mx -= ((hero.x - (W - 102)) / 102) * 1.5;
  if (hero.y < 214) my += ((214 - hero.y) / 92) * 1.3;
  if (hero.y > H - 120) my -= ((hero.y - (H - 120)) / 92) * 1.3;
  if (closeCount >= 3) {
    var ccx = W / 2 - hero.x,
      ccy = H * 0.55 - hero.y;
    var ccl = Math.sqrt(ccx * ccx + ccy * ccy) || 1;
    mx += (ccx / ccl) * 0.35;
    my += (ccy / ccl) * 0.35;
  }
  var len = Math.sqrt(mx * mx + my * my);
  if (len < 0.12) {
    // pushes cancelled out (surrounded): slide sideways around the nearest
    return { x: -ry * autoOrbitDir * 0.9, y: rx * autoOrbitDir * 0.9 };
  }
  var mag = closeCount > 0 ? 1 : nd > desired + 24 ? 0.95 : 0.82;
  return { x: (mx / len) * mag, y: (my / len) * mag };
}

function updateAutoMovement(dt) {
  autoThinkT -= dt;
  autoOrbitT -= dt;
  if (autoOrbitT <= 0) {
    autoOrbitT = rand(2.6, 4.6);
    if (Math.random() < 0.55) autoOrbitDir *= -1;
  }
  if (autoThinkT <= 0) {
    autoThinkT = 0.18; // reaction beat: decisions lag a little
    autoDesired = computeAutoDesired();
  }
  var k = Math.min(1, dt * 6.5); // steering lag on top of the think beat
  autoVec.x += (autoDesired.x - autoVec.x) * k;
  autoVec.y += (autoDesired.y - autoVec.y) * k;
  if (
    autoDesired.x === 0 &&
    autoDesired.y === 0 &&
    Math.abs(autoVec.x) < 0.02 &&
    Math.abs(autoVec.y) < 0.02
  ) {
    autoVec.x = 0;
    autoVec.y = 0;
  }
}

function updateAutoSkills(dt) {
  autoSkillT -= dt;
  if (autoSkillT > 0) return;
  autoSkillT = 0.25;
  if (hero.action || hero.hitT > 0) return;
  var alive = aliveMonsters();
  if (!alive.length) return;
  var nearest = nearestMonster();
  if (!nearest) return;
  var nd = dist(hero.x, heroCenterY(), nearest.x, monCenterY(nearest));

  // 필살기: screen-wide, so auto spends it on a real crowd or any boss
  if (transformed && cooldowns.ult <= 0 && (alive.length >= 6 || bossAlive())) {
    castSkill("ult");
    return;
  }

  // 땅찍기 is the panic button: only for a real crowd or a close boss
  // (궁수 화살비는 조준 방향 부채꼴 안의 젤리만 센다)
  if (cooldowns.spin <= 0) {
    var spinRadius = Math.min(320, Math.max(150, W * 0.42));
    var inSpin = 0;
    var fanBase = Math.atan2(
      monCenterY(nearest) - heroCenterY(),
      nearest.x - hero.x,
    );
    alive.forEach(function (m) {
      var sd = dist(hero.x, heroCenterY(), m.x, monCenterY(m));
      if (currentJob === "archer") {
        var sdiff =
          Math.atan2(monCenterY(m) - heroCenterY(), m.x - hero.x) - fanBase;
        while (sdiff > Math.PI) sdiff -= Math.PI * 2;
        while (sdiff < -Math.PI) sdiff += Math.PI * 2;
        if (sd <= spinRadius * 1.05 && (Math.abs(sdiff) <= 0.9 || sd < 80 * SF))
          inSpin += 1;
      } else if (sd <= spinRadius * 0.82) inSpin += 1;
    });
    var bossClose =
      bossAlive() &&
      dist(hero.x, heroCenterY(), bossRef.x, monCenterY(bossRef)) <= 178;
    if (inSpin >= 3 || bossClose) {
      castSkill("spin");
      return;
    }
  }
  // inside a locked landing ring, running beats casting (a cast would
  // slow the hero to a crawl); spin above is exempt, it has i-frames
  var threat = bossTelegraphThreat();
  if (
    threat &&
    dist(hero.x, hero.y, threat.landX, threat.landY) < bossLandingRadius() + 34
  )
    return;
  // same for a jelly blob about to land: keep moving, don't start a cast
  var blob = projectileThreat();
  if (blob && blob.t < 0.42 && hero.invuln <= 0) return;

  // 방어 스킬(4번)은 패닉 버튼: 몹이 바짝 붙거나 둘러싸였을 때만 쓴다.
  // 쿨타임이 길어서 평소 공격처럼 낭비하지 않는다.
  if (cooldowns.lime <= 0 && hero.invuln <= 0.25) {
    var closeCount = 0;
    alive.forEach(function (m) {
      if (dist(hero.x, heroCenterY(), m.x, monCenterY(m)) < 124 * SF) {
        closeCount += 1;
      }
    });
    var lowHp = hero.hp <= TOUCH_DAMAGE * 2;
    var defensePanic =
      currentJob === "warrior"
        ? closeCount >= 2 || nd < 92 * SF
        : currentJob === "archer"
          ? closeCount >= 2 || nd < 82 * SF
          : currentJob === "mage"
            ? closeCount >= 2 || nd < 88 * SF || (lowHp && nd < 136 * SF)
            : closeCount >= 2 || nd < 98 * SF;
    if (defensePanic) {
      castSkill("lime");
      return;
    }
  }
  // close-range skills when the nearest is in reach (kick first: the
  // slipper throw knocks the monster back and buys kiting room; its
  // range check below already uses the longer throw reach)
  if (
    cooldowns.kick <= 0 &&
    nd <= (SKILLS.kick.range * SF + 26 + targetBonus(nearest)) * 0.96
  ) {
    castSkill("kick");
    return;
  }
  // 직업 스킬: 전사는 가까이 붙었을 때 내려찍고, 원거리 직업은
  // 무리/보스전에서만 써서 다른 스킬과 번갈아 나가게 한다
  if (cooldowns.job <= 0 && currentJob === "warrior" && nd <= 205) {
    castSkill("job");
    return;
  }
  // point-blank with melee on cooldown: keep kiting instead of starting
  // a slow cast that a touch would interrupt
  if (nd < 84 && hero.invuln <= 0) return;
  var jobAutoRange =
    currentJob === "archer"
      ? jobBalance().skill.range * archerRangeMul() * SF + 40
      : 470;
  if (
    cooldowns.job <= 0 &&
    currentJob !== "warrior" &&
    nd <= jobAutoRange &&
    (alive.length >= 3 || bossAlive())
  ) {
    castSkill("job");
    return;
  }
  // 별 마법 대체 스킬: 전사 회전 베기·폭탄 뿌리기는 주변 범위라
  // 가까이 붙었을 때만 쓰고, 궁수 난사·마법사 별 마법은 원거리로 쓴다
  if (cooldowns.star <= 0 && currentJob === "warrior" && nd <= 175) {
    castSkill("star");
    return;
  }
  if (
    cooldowns.star <= 0 &&
    currentJob === "bomber" &&
    nd <= 245 &&
    (alive.length >= 2 || bossAlive())
  ) {
    castSkill("star");
    return;
  }
  // 별 마법(궁수 난사·마법사 별)은 사거리 안에서 쓴다.
  // 4번 방어 스킬은 위 패닉 조건에서만 나가고 공격처럼 쓰지 않는다.
  if (
    nd <= 372 &&
    currentJob !== "warrior" &&
    currentJob !== "bomber" &&
    cooldowns.star <= 0
  ) {
    castSkill("star");
  }
}

function fireSpitBlob(m) {
  // aim at where the hero is now (no homing: sidestepping dodges it)
  var sx = m.x + m.face * 30 * SF;
  var sy = monCenterY(m) - 2 * SF;
  var tx = hero.x,
    ty = heroCenterY();
  var dx = tx - sx,
    dy = ty - sy;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  enemyProjectiles.push({
    x: sx,
    y: sy,
    vx: (dx / len) * SPIT_PROJ_SPEED * (dungeonDef().speedMul || 1),
    vy: (dy / len) * SPIT_PROJ_SPEED * (dungeonDef().speedMul || 1),
    life: 0,
    trailT: 0,
    source: m,
  });
  playSfx("spitShoot");
}

var BOSS_CROUCH_T = 0.75,
  BOSS_LEAP_T = 0.62,
  BOSS_LAND_T = 0.6;
function bossLandingRadius() {
  return 92 * SF;
}

function fireQueenBlobs(m) {
  // three pink blobs in a spread toward the hero (no homing: sidestep
  // between them). One heart each, invulnerability respected on contact.
  var sx = m.x + m.face * 38 * SF;
  var sy = monCenterY(m) - 4 * SF;
  var base = Math.atan2(heroCenterY() - sy, hero.x - sx);
  [-0.24, 0, 0.24].forEach(function (off, i) {
    var a = base + off;
    var sp =
      QUEEN_BLOB_SPEED * (dungeonDef().speedMul || 1) * (i === 1 ? 1.06 : 0.96);
    enemyProjectiles.push({
      x: sx,
      y: sy,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      life: 0,
      trailT: 0,
      source: m,
      queen: true,
    });
  });
  playSfx("queenThrow");
}
function queenSummon(m) {
  // 2-3 small jellies pop in beside her, capped so the arena never floods
  var cap = densityAt(elapsed, endless).cap + 3;
  var room = cap - aliveMonsters().length;
  var count = Math.min(room, Math.random() < 0.5 ? 2 : 3);
  if (count <= 0) return;
  var spots = [
    [-78, 26],
    [78, 26],
    [0, 64],
  ];
  for (var i = 0; i < count; i++) {
    var type = i === 1 ? "spit" : "normal"; // one pink spitter among the small ones
    if (
      type === "spit" &&
      aliveMonsters().filter(function (o) {
        return o.type === "spit";
      }).length >= SPITTER_CAP
    ) {
      type = "normal";
    }
    var minion = createMonster(
      type,
      m.x + spots[i][0] * SF,
      m.y + spots[i][1] * SF,
    );
    clampToArena(minion);
    ringFx(minion.x, minion.y - 6, "rgba(255,158,199,.95)");
  }
  ringFx(m.x, m.y - 6, "rgba(255,158,199,.95)");
  addFloater("작은 젤리들아, 와라!", m.x, m.y - 128 * SF, 24, "#ff9ec7");
  playSfx("queenSummon");
}
function explodeBoom(m) {
  // 자폭 젤리 폭발: 경고 링 안에서 맞으면 하트 1개. 처치 보상은 없음.
  m.dead = true;
  jellyBurst(m.x, monCenterY(m), monDef(m).burst);
  ringFx(m.x, monCenterY(m), "rgba(255,77,109,.95)");
  shockwaveFx(m.x, m.y - 2, 96 * SF);
  playSfx("bossLand");
  if (!reduced) shake = Math.max(shake, 7);
  addFloater("펑!", m.x, monCenterY(m) - 54 * SF, 34, "#ff8fab");
  if (dist(hero.x, hero.y, m.x, m.y) <= 96 * SF) heroTakeDamage(m, true);
}
function dragonFire(m) {
  // 부채꼴 불 뿜기: 예고 각도 안에서 맞으면 하트 1개
  var ang = m.fireAng;
  for (var i = 0; i < 26; i++) {
    var a = ang + rand(-0.42, 0.42);
    var sp = rand(240, 430) * SF;
    addParticle({
      type: "dot",
      x: m.x + m.face * 34 * SF,
      y: monCenterY(m),
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      size: rand(5, 11),
      rot: 0,
      vr: 0,
      life: 0,
      maxLife: rand(0.35, 0.6),
      color: ["#ff7a1a", "#ffb703", "#ff4d6d", "#fff3b0"][i % 4],
      grav: 0,
    });
  }
  playSfx("bossLeap");
  var d = dist(hero.x, heroCenterY(), m.x, monCenterY(m));
  var ha = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
  var diff = ha - ang;
  while (diff > Math.PI) diff -= Math.PI * 2;
  while (diff < -Math.PI) diff += Math.PI * 2;
  if (d <= 300 * SF && Math.abs(diff) <= 0.46) heroTakeDamage(m, true);
}
function pirateCannon(m) {
  var sx = m.x + m.face * 52 * SF,
    sy = monCenterY(m) + 6 * SF;
  var base = Math.atan2(heroCenterY() - sy, hero.x - sx);
  [-0.16, 0, 0.16].forEach(function (off) {
    var a = base + off;
    enemyProjectiles.push({
      x: sx,
      y: sy,
      vx: Math.cos(a) * 300 * (dungeonDef().speedMul || 1),
      vy: Math.sin(a) * 300 * (dungeonDef().speedMul || 1),
      life: 0,
      trailT: 0,
      source: m,
      cannon: true,
    });
  });
  ringFx(sx, sy, "rgba(255,210,62,.95)");
  playSfx("bossLand");
}
function zombiekingSummon(m) {
  var cap = densityAt(elapsed, endless).cap + 4;
  var room = cap - aliveMonsters().length;
  var count = Math.min(room, 3);
  if (count <= 0) return;
  var spots = [
    [-84, 30],
    [84, 30],
    [0, 70],
  ];
  for (var i = 0; i < count; i++) {
    var minion = createMonster(
      "zombie",
      m.x + spots[i][0] * SF,
      m.y + spots[i][1] * SF,
    );
    clampToArena(minion);
    ringFx(minion.x, minion.y - 6, "rgba(132,204,22,.95)");
  }
  addFloater("일어나라, 좀비 젤리들!", m.x, m.y - 132 * SF, 24, "#bef264");
  playSfx("queenSummon");
}
function updatePatternBoss(m, dt) {
  // 용/해적/좀비왕 공통: 다가오다 멈춰서 패턴 예고 -> 발동
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) {
      m.mode = "chase";
      m.modeT = 0;
    }
    return;
  }
  if (m.mode === "pattern") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.bossKind === "dragon" && m.modeT < 0.55) {
      m.fireAng = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
    }
    if (!m.patternFired && m.modeT >= 0.72) {
      m.patternFired = true;
      if (m.bossKind === "dragon") dragonFire(m);
      else if (m.bossKind === "pirate") pirateCannon(m);
      else zombiekingSummon(m);
    }
    if (m.modeT >= 1.15) {
      m.mode = "chase";
      m.modeT = 0;
      m.patternCd = dungeonAttackCd(
        m.bossKind === "zombieking" ? rand(8, 10) : rand(3.6, 4.6),
      );
    }
    return;
  }
  var dx = hero.x - m.x,
    dy = hero.y - m.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  m.face = dx >= 0 ? 1 : -1;
  if (m.stun <= 0 && m.pauseT <= 0) {
    var want = (m.bossKind === "zombieking" ? 120 : 215) * SF;
    if (d > want + 20) {
      m.x += (dx / d) * m.speed * 1.25 * dt;
      m.y += (dy / d) * m.speed * 1.25 * dt;
    } else if (d < want - 46) {
      m.x -= (dx / d) * m.speed * 0.8 * dt;
      m.y -= (dy / d) * m.speed * 0.8 * dt;
    } else {
      m.x += (-dy / d) * m.orbitDir * m.speed * 0.4 * dt;
      m.y += (dx / d) * m.orbitDir * m.speed * 0.4 * dt;
    }
    m.hopT += dt * 3.2;
  }
  m.patternCd -= dt;
  if (m.patternCd <= 0 && d < 460 * SF) {
    m.mode = "pattern";
    m.modeT = 0;
    m.patternFired = false;
    m.fireAng = Math.atan2(heroCenterY() - monCenterY(m), hero.x - m.x);
  }
}
function updateQueen(m, dt) {
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) {
      m.mode = "chase";
      m.modeT = 0;
    }
    return;
  }
  if (m.mode === "throw") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (!m.throwFired && m.modeT >= QUEEN_THROW_FIRE_AT) {
      m.throwFired = true;
      fireQueenBlobs(m);
    }
    if (m.modeT >= QUEEN_THROW_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.throwCd = dungeonAttackCd(QUEEN_THROW_CD * rand(0.9, 1.1));
    }
    return;
  }
  if (m.mode === "summon") {
    m.face = hero.x >= m.x ? 1 : -1;
    if (!m.summonFired && m.modeT >= QUEEN_SUMMON_FIRE_AT) {
      m.summonFired = true;
      queenSummon(m);
    }
    if (m.modeT >= QUEEN_SUMMON_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.summonCd = dungeonAttackCd(QUEEN_SUMMON_CD);
    }
    return;
  }
  // chase: hop toward the hero but keep a mid distance, strafing slowly
  var dx = hero.x - m.x,
    dy = hero.y - m.y;
  var d = Math.sqrt(dx * dx + dy * dy) || 1;
  m.face = dx >= 0 ? 1 : -1;
  if (m.stun <= 0 && m.pauseT <= 0) {
    var want = QUEEN_RANGE * SF;
    if (d > want + 24) {
      var chaseSp = m.speed * (d > 340 * SF ? 1.5 : 1.18);
      m.x += (dx / d) * chaseSp * dt;
      m.y += (dy / d) * chaseSp * dt;
      m.hopT += dt * 3.4;
    } else if (d < want - 38) {
      m.x -= (dx / d) * m.speed * 0.92 * dt;
      m.y -= (dy / d) * m.speed * 0.92 * dt;
      m.hopT += dt * 3.4;
    } else {
      m.x += (-dy / d) * m.orbitDir * m.speed * 0.42 * dt;
      m.y += (dx / d) * m.orbitDir * m.speed * 0.42 * dt;
      m.hopT += dt * 2.8;
    }
  }
  m.throwCd -= dt;
  m.summonCd -= dt;
  if (m.summonCd <= 0) {
    if (aliveMonsters().length < densityAt(elapsed, endless).cap + 3) {
      m.mode = "summon";
      m.modeT = 0;
      m.summonFired = false;
    } else {
      m.summonCd = dungeonAttackCd(2); // arena full: try again shortly
    }
  } else if (m.throwCd <= 0 && d < 410 * SF) {
    m.mode = "throw";
    m.modeT = 0;
    m.throwFired = false;
  }
}

// 왕슬리퍼: 높이 점프해 플레이어 위치로 내려찍기(착지 링 예고)와
// 회전 돌진(돌진 방향 예고)을 번갈아 쓴다.
function updateKingSlipper(m, dt) {
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) {
      m.mode = "chase";
      m.modeT = 0;
      m.jumpCd = dungeonAttackCd(2.4);
    }
    return;
  }
  if (m.mode === "chase") {
    if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x,
        dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 81 * SF) {
        m.x += (dx / d) * m.speed * 1.18 * dt;
        m.y += (dy / d) * m.speed * 1.18 * dt;
      }
      m.face = dx >= 0 ? 1 : -1;
      m.hopT += dt * 3.4;
    }
    m.jumpCd -= dt;
    if (m.jumpCd <= 0) {
      if (m.patternKind === "spin") {
        m.mode = "spinPrep";
        m.modeT = 0;
        m.landLocked = false;
        var sd =
          Math.sqrt(
            (hero.x - m.x) * (hero.x - m.x) + (hero.y - m.y) * (hero.y - m.y),
          ) || 1;
        m.dashDx = (hero.x - m.x) / sd;
        m.dashDy = (hero.y - m.y) / sd;
      } else {
        m.mode = "crouch";
        m.modeT = 0;
        m.landLocked = false;
        m.landX = hero.x;
        m.landY = hero.y;
      }
    }
    return;
  }
  if (m.mode === "crouch") {
    // 내려찍기 예고: 착지 링이 잠깐 따라오다 고정된다 (피할 시간 보장)
    if (m.modeT < 0.32) {
      m.landX = hero.x;
      m.landY = hero.y;
    } else m.landLocked = true;
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.modeT >= 0.85) {
      m.mode = "leap";
      m.modeT = 0;
      playSfx("bossLeap");
      m.fromX = m.x;
      m.fromY = m.y;
      m.kx = 0;
      m.ky = 0;
      var lx = m.landX - m.x,
        ly = m.landY - m.y;
      var ld = Math.sqrt(lx * lx + ly * ly);
      var maxLeap = 330 * SF;
      if (ld > maxLeap) {
        m.landX = m.x + (lx / ld) * maxLeap;
        m.landY = m.y + (ly / ld) * maxLeap;
      }
      m.landX = Math.max(
        Math.min(W * 0.3, 84),
        Math.min(W - Math.min(W * 0.3, 84), m.landX),
      );
      m.landY = Math.max(Math.min(H * 0.3, 188), Math.min(H - 40, m.landY));
    }
    return;
  }
  if (m.mode === "leap") {
    var t = Math.min(1, m.modeT / 0.66);
    var ease = t * t * (3 - 2 * t);
    m.x = m.fromX + (m.landX - m.fromX) * ease;
    m.y = m.fromY + (m.landY - m.fromY) * ease;
    m.airH = Math.sin(t * Math.PI) * 175 * SF; // 높이 점프
    m.face = m.landX >= m.fromX ? 1 : -1;
    if (t >= 1) {
      m.mode = "land";
      m.modeT = 0;
      m.airH = 0;
      m.x = m.landX;
      m.y = m.landY;
      playSfx("bossLand");
      shockwaveFx(m.x, m.y - 2, bossLandingRadius() + 14 * SF);
      ringFx(m.x, m.y - 2, "rgba(255,210,62,.95)");
      if (!reduced) shake = Math.max(shake, 10);
      addFloater("쿵!", m.x, m.y - 140 * SF, 32, "#ffd23e");
      if (dist(hero.x, hero.y, m.x, m.y) <= bossLandingRadius() + 8 * SF) {
        heroTakeDamage(m);
      }
    }
    return;
  }
  if (m.mode === "land") {
    if (m.modeT >= 0.65) {
      m.mode = "chase";
      m.modeT = 0;
      m.patternKind = "spin";
      m.jumpCd = dungeonAttackCd(rand(2.0, 2.6));
    }
    return;
  }
  if (m.mode === "spinPrep") {
    // 회전 돌진 예고: 방향이 잠깐 따라오다 고정된다
    if (m.modeT < 0.3) {
      var pd =
        Math.sqrt(
          (hero.x - m.x) * (hero.x - m.x) + (hero.y - m.y) * (hero.y - m.y),
        ) || 1;
      m.dashDx = (hero.x - m.x) / pd;
      m.dashDy = (hero.y - m.y) / pd;
    } else m.landLocked = true;
    m.face = m.dashDx >= 0 ? 1 : -1;
    m.spinRot += dt * 6;
    if (m.modeT >= 0.6) {
      m.mode = "spin";
      m.modeT = 0;
      playSfx("bossLeap");
    }
    return;
  }
  if (m.mode === "spin") {
    m.spinRot += dt * 15;
    m.x += m.dashDx * 315 * SF * (dungeonDef().speedMul || 1) * dt;
    m.y += m.dashDy * 315 * SF * (dungeonDef().speedMul || 1) * dt;
    m.face = m.dashDx >= 0 ? 1 : -1;
    if (m.modeT >= 0.85) {
      m.mode = "chase";
      m.modeT = 0;
      m.spinRot = 0;
      m.patternKind = "slam";
      m.jumpCd = dungeonAttackCd(rand(2.4, 3.0));
    }
  }
}

function updateBoss(m, dt) {
  if (m.bossKind === "queen") {
    updateQueen(m, dt);
    return;
  }
  if (m.bossKind === "kingslipper") {
    updateKingSlipper(m, dt);
    return;
  }
  if (m.bossKind !== "king") {
    updatePatternBoss(m, dt);
    return;
  }
  m.modeT += dt;
  if (m.mode === "entrance") {
    if (m.modeT >= 1.15) {
      m.mode = "chase";
      m.modeT = 0;
    }
    return;
  }
  if (m.mode === "chase") {
    if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x,
        dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      if (d > 75 * SF) {
        m.x += (dx / d) * m.speed * dt;
        m.y += (dy / d) * m.speed * dt;
      }
      m.face = dx >= 0 ? 1 : -1;
      m.hopT += dt * 3.4;
    }
    m.jumpCd -= dt;
    if (m.jumpCd <= 0) {
      m.mode = "crouch";
      m.modeT = 0;
      m.landLocked = false;
      m.landX = hero.x;
      m.landY = hero.y;
    }
    return;
  }
  if (m.mode === "crouch") {
    // telegraph: the ring tracks briefly, then locks so the hero can
    // run out of it before the leap (fair dodge window)
    if (m.modeT < 0.3) {
      m.landX = hero.x;
      m.landY = hero.y;
    } else {
      m.landLocked = true;
    }
    m.face = hero.x >= m.x ? 1 : -1;
    if (m.modeT >= BOSS_CROUCH_T) {
      m.mode = "leap";
      m.modeT = 0;
      playSfx("bossLeap");
      m.fromX = m.x;
      m.fromY = m.y;
      m.kx = 0;
      m.ky = 0;
      // cap leap distance so the boss doesn't teleport across the arena
      var lx = m.landX - m.x,
        ly = m.landY - m.y;
      var ld = Math.sqrt(lx * lx + ly * ly);
      var maxLeap = 300 * SF;
      if (ld > maxLeap) {
        m.landX = m.x + (lx / ld) * maxLeap;
        m.landY = m.y + (ly / ld) * maxLeap;
      }
      m.landX = Math.max(
        Math.min(W * 0.3, 84),
        Math.min(W - Math.min(W * 0.3, 84), m.landX),
      );
      m.landY = Math.max(Math.min(H * 0.3, 188), Math.min(H - 40, m.landY));
    }
    return;
  }
  if (m.mode === "leap") {
    var t = Math.min(1, m.modeT / BOSS_LEAP_T);
    var ease = t * t * (3 - 2 * t);
    m.x = m.fromX + (m.landX - m.fromX) * ease;
    m.y = m.fromY + (m.landY - m.fromY) * ease;
    m.airH = Math.sin(t * Math.PI) * 118 * SF;
    m.face = m.landX >= m.fromX ? 1 : -1;
    if (t >= 1) {
      m.mode = "land";
      m.modeT = 0;
      m.airH = 0;
      m.x = m.landX;
      m.y = m.landY;
      playSfx("bossLand");
      shockwaveFx(m.x, m.y - 2, bossLandingRadius());
      ringFx(m.x, m.y - 2, "rgba(255,77,109,.9)");
      if (!reduced) shake = Math.max(shake, 9);
      addFloater("쿵!", m.x, m.y - 128 * SF, 30, "#ff8fab");
      if (dist(hero.x, hero.y, m.x, m.y) <= bossLandingRadius()) {
        heroTakeDamage(m); // respects invulnerability + spin i-frames
      }
    }
    return;
  }
  if (m.mode === "land") {
    if (m.modeT >= BOSS_LAND_T) {
      m.mode = "chase";
      m.modeT = 0;
      m.jumpCd = dungeonAttackCd(rand(3.6, 4.4));
    }
  }
}

function update(dt) {
  if (state === "paused") return; // 일시정지: 전부 멈춤
  timeNow += dt;
  transformT += dt;
  ultWingT += dt;
  if (screenFlash > 0) screenFlash = Math.max(0, screenFlash - dt * 1.7);
  if (ultTint > 0) ultTint = Math.max(0, ultTint - dt * ultTintDecay);
  // effects always tick so overlays sit over a living scene
  updateEffects(dt);
  if (state === "ending") {
    // 클리어/패배 연출이 끝나면 결과 화면으로
    hero.idleT += dt;
    monsters.forEach(function (m) {
      m.hopT += dt * 5;
      if (m.dying > 0) {
        m.dying -= dt;
        var burstAt = monDef(m).deathSeq
          ? (m.dyingTotal || 1.2) * 0.22
          : m.isBoss
            ? 0.55
            : 0.45;
        if (m.dying <= burstAt && !m.burstDone) {
          m.burstDone = true;
          jellyBurst(m.x, monCenterY(m), monDef(m).burst);
          if (m.isBoss) spinBurstFx(m.x, monCenterY(m), bossBurstPalette(m));
        }
        if (m.dying <= 0) m.dead = true;
      }
    });
    monsters = monsters.filter(function (m) {
      return !m.dead;
    });
    endingT -= dt;
    if (endingT <= 0) showResult();
    return;
  }
  if (state !== "playing") {
    hero.idleT += dt;
    monsters.forEach(function (m) {
      m.hopT += dt * 5;
    });
    return;
  }

  elapsed += dt;
  // 시간 초과: 클리어 전에만 패배 (클리어 후 무한 구간은 시간 제한 없음)
  if (!endless && elapsed >= BALANCE.stageDuration) {
    elapsed = BALANCE.stageDuration;
    updateHud(true);
    endRun("time");
    return;
  }
  var newWave = waveOf(elapsed);
  if (newWave !== wave) {
    wave = newWave;
    spawnTimer = Math.min(spawnTimer, 0.4);
    if (endless) {
      addFloater(
        "WAVE " + wave,
        W / 2,
        H * 0.24,
        36,
        "#c4a6ff",
        currentDungeon === "shoe"
          ? "슬리퍼들이 조금씩 강해지고 있어!"
          : "젤리가 조금씩 강해지고 있어!",
      );
      playSfx("waveUp");
    }
  }
  // 약 30초마다 작은 이벤트
  while (
    eventIndex < BALANCE.events.length &&
    elapsed >= BALANCE.events[eventIndex].at
  ) {
    fireEvent(BALANCE.events[eventIndex]);
    eventIndex += 1;
  }
  if (endless) {
    // 무한 구간: 이벤트가 돌아가며 반복되고, 보스가 주기적으로 재등장
    if (elapsed >= nextEndlessEventAt) {
      var cycle = [
        {
          kind: "rush",
          title: "젤리 러시!",
          sub: "빠른 젤리가 한쪽에서 몰려와!",
        },
        {
          kind: "ring",
          title: "포위 링!",
          sub: "젤리가 빙 둘러쌌어. 한쪽을 뚫어!",
        },
        {
          kind: "drop",
          title: "아이템 드롭!",
          sub: "하트와 코인 주머니, 폭탄이 떨어졌어!",
        },
        { kind: "ringRush", title: "대포위!", sub: "한 번 더 몰려와. 뚫어내!" },
      ];
      fireEvent(cycle[endlessEventCycle % cycle.length]);
      endlessEventCycle += 1;
      nextEndlessEventAt = elapsed + BALANCE.endlessEventEvery;
    }
    if (
      !bossAlive() &&
      !(bossRef && bossRef.dying > 0) &&
      elapsed >= nextBossAt
    ) {
      spawnBoss();
    }
  } else if (!bossSpawned && elapsed >= BALANCE.bossAt) {
    spawnBoss(); // 첫 보스 등장 (2:20)
  }
  if (comboTimer > 0) {
    comboTimer -= dt;
    if (comboTimer <= 0) {
      combo = 0;
      updateHud(true);
    }
  }

  Object.keys(cooldowns).forEach(function (k) {
    if (cooldowns[k] > 0) cooldowns[k] = Math.max(0, cooldowns[k] - dt);
  });
  updateSkillButtons(false);

  // 착탄 연출(폭발·거대 왕슬리퍼 충격파 등) 타이밍 실행
  if (scheduledFx.length) {
    var dueFx = [];
    scheduledFx = scheduledFx.filter(function (f) {
      f.t -= dt;
      if (f.t <= 0) {
        dueFx.push(f.fn);
        return false;
      }
      return true;
    });
    dueFx.forEach(function (fn) {
      fn();
    });
  }
  // scheduled 땅찍기·필살기 impacts land with their visuals
  // (마법사 필살기는 kind 없이 들어와 기존처럼 ult 피해)
  if (ultHits.length) {
    var due = [];
    ultHits = ultHits.filter(function (h) {
      h.t -= dt;
      if (h.t <= 0) {
        due.push(h);
        return false;
      }
      return true;
    });
    due.forEach(function (h) {
      damageMonster(
        h.m,
        h.kind || "ult",
        h.fromX != null ? h.fromX : hero.x,
        h.fromY != null ? h.fromY : heroCenterY(),
      );
    });
  }

  // ult aura: gentle rising sparkles while the transform wings are out
  if (ultWingT < wingDur) {
    auraSparkT -= dt;
    if (auraSparkT <= 0) {
      auraSparkT = reduced ? 0.3 : 0.11;
      var AP = pal();
      var sparkColors = [AP.star, AP.light, "#ffffff", AP.starPale];
      addParticle({
        type: Math.random() < 0.3 ? "star" : "dot",
        x: hero.x + rand(-40, 40) * SF,
        y: hero.y - rand(0, 20) * SF,
        vx: rand(-13, 13),
        vy: rand(-98, -58),
        size: rand(2.5, 5.5),
        rot: rand(0, 6.28),
        vr: rand(-4, 4),
        life: 0,
        maxLife: rand(0.8, 1.1),
        color: sparkColors[Math.floor(Math.random() * sparkColors.length)],
        grav: -0.05,
      });
    }
  }

  // hero
  if (hero.invuln > 0) hero.invuln -= dt;
  if (hero.hitT > 0) hero.hitT -= dt;
  if (hero.archerPoseT > 0) hero.archerPoseT -= dt;
  if (hero.warriorPoseT > 0) hero.warriorPoseT -= dt;
  if (hero.magePoseT > 0) hero.magePoseT -= dt;
  if (hero.bomberPoseT > 0) hero.bomberPoseT -= dt;
  updateBomberHand(dt); // 빈손 -> 손에 다시 팝 등장
  if (hero.whirl) {
    hero.whirl.t += dt;
    if (hero.whirl.t >= hero.whirl.dur) {
      // 두 바퀴를 정확히 마치고 시전 시작 방향으로 복귀한다.
      // 마무리 프레임(5)을 잠깐 유지해 평소 자세로 자연스럽게 잇는다.
      var whirlFace = hero.whirl.face;
      hero.whirl = null;
      hero.face = whirlFace;
      hero.warriorPoseT = Math.max(hero.warriorPoseT, 0.12);
      hero.warriorFace = whirlFace;
      hero.warriorAng = whirlFace > 0 ? 0 : Math.PI;
    }
  }
  updateDefense(dt); // 방어 스킬 지속·밀어내기·차단 반경
  // manual input (joystick held or WASD) overrides auto *movement* while
  // it lasts; releasing it hands steering straight back to the pilot.
  // Auto skills keep firing either way, and manual skill buttons always work.
  var manual = manualInputActive();
  var autoDriving = autoHunt && !manual;
  var vec;
  if (manual) {
    vec = inputVector();
  } else if (autoDriving) {
    updateAutoMovement(dt);
    vec = autoVec;
  } else {
    vec = { x: 0, y: 0 };
  }
  if (autoHunt) updateAutoSkills(dt);
  // 전사 방패돌진 중에는 입력보다 돌진 방향이 우선한다
  var warriorDashing =
    currentJob === "warrior" && hero.defense && hero.defense.job === "warrior";
  if (warriorDashing) {
    vec = { x: hero.defense.dx, y: hero.defense.dy };
    hero.face = vec.x >= 0 ? 1 : -1;
  }
  // 무입력 시간: 직접 이동 중이거나 AUTO 중이거나 스킬 동작 중이면
  // 비워진다. 피격 반응 발차기 동작만 예외로 계속 쌓인다.
  if (manual || autoHunt || (hero.action && !hero.action.reaction)) {
    idleControlT = 0;
  } else {
    idleControlT += dt;
  }
  // 전사 회전 베기는 돌면서 이동할 수 있다. 준비 동작에서는 조금
  // 느려지고, 회전 중에는 평소의 78% 속도로 움직인다. 이동 방향을
  // 바꿔도 회전 방향은 그대로 두고 몸 기울기만 부드럽게 따라간다.
  var warriorWhirling = currentJob === "warrior" && !!hero.whirl;
  var warriorWindup =
    currentJob === "warrior" &&
    hero.action &&
    hero.action.kind === "star" &&
    !hero.action.fired;
  var speedScale =
    (warriorDashing
      ? 2.55
      : hero.hitT > 0
        ? 0.25
        : warriorWhirling
          ? 0.78
          : warriorWindup
            ? 0.34
            : hero.action
              ? hero.action.kind === "job"
                ? 0.5
                : 0.12
              : 1) * (autoDriving ? 0.88 : 1); // auto runs a touch slower
  var vecMag = Math.sqrt(vec.x * vec.x + vec.y * vec.y);
  hero.moving =
    vecMag > 0.08 &&
    hero.hitT <= 0 &&
    (!hero.action || warriorWhirling || warriorDashing);
  var leanTarget = warriorWhirling
    ? Math.max(-1, Math.min(1, vec.x)) * (reduced ? 0.05 : 0.11)
    : 0;
  hero.whirlLean += (leanTarget - (hero.whirlLean || 0)) * Math.min(1, dt * 9);
  if (vecMag > 0.01) {
    hero.x +=
      vec.x *
      HERO_SPEED *
      jobBalance().speedMul *
      mods.speedMul *
      permSpeedMul() *
      speedScale *
      dt;
    hero.y +=
      vec.y *
      HERO_SPEED *
      jobBalance().speedMul *
      mods.speedMul *
      permSpeedMul() *
      speedScale *
      dt;
    if (Math.abs(vec.x) > 0.12 && !hero.action && !hero.whirl) {
      hero.face = vec.x > 0 ? 1 : -1;
    }
    hero.walkT += dt;
  } else {
    hero.idleT += dt;
  }
  clampToArena(hero);
  // 발자국 효과: 장착했으면 걸을 때마다 발밑에 모양이 떨어진다
  var footFx = equippedCosmetic("footprint");
  if (footFx && hero.moving && vecMag > 0.25) {
    hero.footT -= dt;
    if (hero.footT <= 0) {
      hero.footT = 0.17;
      hero.footSide = -hero.footSide;
      var perpX = vecMag > 0 ? -vec.y / vecMag : 0;
      var perpY = vecMag > 0 ? vec.x / vecMag : 0;
      addParticle({
        type: "footprint",
        shape: footFx.shape,
        x: hero.x + perpX * hero.footSide * 13 * SF,
        y: hero.y - 2 + perpY * hero.footSide * 6 * SF,
        vx: 0,
        vy: -14,
        size: 10 * SF,
        rot: hero.footSide * 0.22,
        vr: 0,
        life: 0,
        maxLife: 0.75,
        color: footFx.color,
      });
    }
  } else {
    hero.footT = 0;
  }
  // the knob mirrors auto steering so it's clear who's driving
  if (autoDriving) moveKnob(vec.x * 34, vec.y * 34);
  else if (!joy.active) moveKnob(0, 0);

  if (hero.action) {
    var act = hero.action;
    act.t += dt;
    var skill = skillDef(act.kind);
    if (act.kind === "spin" && !act.fired && !reduced) {
      act.trailT -= dt;
      if (act.trailT <= 0) {
        // modest swirl while spinning; the slam itself carries the burst
        act.trailT = 0.045;
        var ta = timeNow * 16 + rand(-0.4, 0.4);
        var starTrail = Math.floor(timeNow / 0.045) % 2 === 0;
        addParticle({
          type: starTrail ? "star" : "dot",
          x: hero.x + Math.cos(ta) * 40 * SF,
          y: heroCenterY() + Math.sin(ta) * 26 * SF,
          vx: -Math.sin(ta) * 80,
          vy: rand(-12, 24),
          size: starTrail ? rand(7, 11) : rand(2.5, 4.5),
          rot: rand(0, 6.28),
          vr: rand(-7, 7),
          life: 0,
          maxLife: rand(0.24, 0.36),
          color:
            currentJob === "mage"
              ? starTrail
                ? pal().star
                : pal().light
              : starTrail
                ? jobDef().color
                : "#ffffff",
        });
      }
    }
    if (act.kind === "ult" && !act.fired && currentJob !== "mage" && !reduced) {
      // 필살기 시전 중 직업 색 빛가루가 주인공 주위로 솟구친다
      act.trailT -= dt;
      if (act.trailT <= 0) {
        act.trailT = 0.04;
        var ua = rand(0, Math.PI * 2);
        addParticle({
          type: Math.random() < 0.45 ? "star" : "spark",
          x: hero.x + Math.cos(ua) * rand(24, 52) * SF,
          y: hero.y - rand(0, 18) * SF,
          vx: Math.cos(ua) * 26,
          vy: rand(-190, -120),
          size: rand(6, 11) * SF,
          rot: rand(0, 6.28),
          vr: rand(-8, 8),
          life: 0,
          maxLife: rand(0.35, 0.55),
          color: Math.random() < 0.35 ? "#ffffff" : jobDef().color,
          grav: 0.08,
        });
      }
    }
    if (!act.fired && act.t >= skill.fireAt) {
      act.fired = true;
      fireSkill(act.kind, act.target);
    }
    if (act.t >= skill.dur) hero.action = null;
  }
  // 피격 경직이 풀린 프레임에 예약된 발차기 반응이 나간다
  updateKickReaction(dt);

  if (spawnPause > 0) spawnPause -= dt;
  // 황금 젤리 보너스: 모든 던전에 가끔 등장해 도망간다
  goldTimer -= dt;
  if (goldTimer <= 0) {
    goldTimer = rand(34, 52);
    if (
      !aliveMonsters().some(function (m) {
        return m.type === "gold";
      })
    ) {
      var gm2 = spawnMonster("gold");
      addFloater(
        "황금 젤리 등장!",
        gm2.x,
        gm2.y - 86 * SF,
        28,
        "#ffd23e",
        "잡으면 코인 대량!",
      );
      playSfx("waveUp");
    }
  }

  // spawning (paused briefly during the boss entrance).
  // 밀도는 balance.ts density 표를 따른다. 보스전에는 일반 젤리가 얇아진다.
  spawnTimer -= dt;
  if (spawnTimer <= 0 && spawnPause <= 0) {
    var density = densityAt(elapsed, endless);
    var cap = density.cap + (bossAlive() ? 1 : 0);
    if (aliveMonsters().length < cap) {
      spawnMonster();
      if (
        wave >= 4 &&
        !bossAlive() &&
        aliveMonsters().length < cap &&
        Math.random() < 0.4
      )
        spawnMonster();
    }
    spawnTimer = density.interval * rand(0.8, 1.2);
  } else if (spawnTimer <= 0) {
    spawnTimer = 0.25; // hold while the boss makes its entrance
  }

  // monsters
  monsters.forEach(function (m) {
    if (m.dead) return;
    if (m.spawnT < 1)
      m.spawnT = Math.min(1, m.spawnT + dt / (m.isBoss ? 0.8 : 0.35));
    if (m.hitT > 0) m.hitT -= dt;
    if (m.isBoss && m.touchCd > 0) m.touchCd -= dt;
    if (m.stun > 0) m.stun -= dt;
    if (m.pauseT > 0) m.pauseT -= dt;
    if (m.defenseHitT > 0) m.defenseHitT -= dt;
    // knockback slide
    m.x += m.kx * dt;
    m.y += m.ky * dt;
    var decay = Math.pow(0.0018, dt); // fast settle
    m.kx *= decay;
    m.ky *= decay;
    if (m.dying > 0) {
      m.dying -= dt;
      var burstAt = monDef(m).deathSeq
        ? (m.dyingTotal || 1.2) * 0.22
        : m.isBoss
          ? 0.55
          : 0.45;
      if (m.dying <= burstAt && !m.burstDone) {
        m.burstDone = true;
        jellyBurst(m.x, monCenterY(m), monDef(m).burst);
        if (m.isBoss) spinBurstFx(m.x, monCenterY(m), bossBurstPalette(m));
      }
      if (m.dying <= 0) m.dead = true;
      clampToArena(m);
      return;
    }
    if (m.isBoss) {
      updateBoss(m, dt);
    } else if (
      m.type !== "gold" &&
      heroInSmoke() &&
      m.stun <= 0 &&
      m.pauseT <= 0 &&
      !(m.type === "spit" && m.spitT > 0) &&
      !(m.type === "heel" && m.heelPhase === 2) &&
      !(m.type === "boom" && m.fuseT > 0)
    ) {
      // 연막에 숨어 있으면 못 찾아 두리번거리며 천천히 헤맨다.
      // 뱉기·돌진 준비·심지 같은 공격 준비도 새로 시작하지 않는다.
      // 이미 날아간 돌진/뱉기/심지는 그대로 끝난다(위 조건).
      if (m.heelPhase === 1) {
        m.heelPhase = 0;
        m.dashCd = Math.max(m.dashCd, 0.8);
      }
      m.dashT = 0;
      if (!(m.confuseT > 0)) {
        m.confuseT = rand(0.7, 1.4);
        m.confuseA = rand(0, Math.PI * 2);
      }
      m.confuseT -= dt;
      var wander = m.speed * 0.32;
      m.x += Math.cos(m.confuseA) * wander * dt;
      m.y += Math.sin(m.confuseA) * wander * 0.78 * dt;
      m.face = Math.cos(m.confuseA) >= 0 ? 1 : -1;
      m.hopT += dt * 2.2;
    } else if (m.type === "spit" && m.spitT > 0) {
      // puff -> spit -> return, standing still (knockback still slides it)
      var spitElapsed = SPIT_ANIM_T - m.spitT;
      m.spitT -= dt;
      m.face = hero.x >= m.x ? 1 : -1;
      if (!m.spitFired && spitElapsed + dt >= SPIT_FIRE_AT) {
        m.spitFired = true;
        fireSpitBlob(m);
      }
      if (m.spitT <= 0) {
        m.spitT = 0;
        m.spitCd = dungeonAttackCd(SPIT_COOLDOWN * rand(0.9, 1.1));
      }
    } else if (m.stun <= 0 && m.pauseT <= 0) {
      var dx = hero.x - m.x,
        dy = hero.y - m.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      m.face = dx >= 0 ? 1 : -1;
      if (m.type === "spit") {
        // keep its distance, strafe slowly, and spit on a timer
        var want = SPIT_RANGE * SF;
        if (d > want + 18) {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        } else if (d < want - 30) {
          m.x -= (dx / d) * m.speed * 0.82 * dt;
          m.y -= (dy / d) * m.speed * 0.82 * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        } else {
          m.x += (-dy / d) * m.orbitDir * m.speed * 0.34 * dt;
          m.y += (dx / d) * m.orbitDir * m.speed * 0.34 * dt;
          m.hopT += dt * 2.6;
        }
        if (m.spawnT >= 1 && d < 345 * SF) {
          m.spitCd -= dt;
          if (m.spitCd <= 0 && d > 104 * SF) {
            m.spitT = SPIT_ANIM_T;
            m.spitFired = false;
          }
        }
      } else if (m.type === "gold") {
        // 플레이어 반대쪽으로 도망, 9초 지나면 사라진다
        m.lifeT += dt;
        m.face = dx >= 0 ? -1 : 1;
        // 기본 도망 벡터
        var gfx = -(dx / d), gfy = -(dy / d);
        // 벽 접근 시 밀어냄 (아레나 경계 안쪽 90px 부터 점진 반발)
        var gMargin = 90, gwx = 0, gwy = 0;
        var gL = m.x - 36, gR = W - 36 - m.x, gT = m.y - 118, gB = H - 34 - m.y;
        if (gL < gMargin) gwx =  (gMargin - gL) / gMargin;
        if (gR < gMargin) gwx = -(gMargin - gR) / gMargin;
        if (gT < gMargin) gwy =  (gMargin - gT) / gMargin;
        if (gB < gMargin) gwy = -(gMargin - gB) / gMargin;
        var gmx = gfx + gwx * 0.75, gmy = gfy + gwy * 0.75;
        var gml = Math.sqrt(gmx * gmx + gmy * gmy) || 1;
        m.x += (gmx / gml) * m.speed * dt;
        m.y += (gmy / gml) * m.speed * dt;
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        if (m.lifeT > 9) {
          m.dead = true;
          ringFx(m.x, monCenterY(m), "rgba(255,210,62,.8)");
          addFloater(
            "황금 젤리가 도망갔어!",
            m.x,
            monCenterY(m) - 52 * SF,
            24,
            "#ffd23e",
          );
        }
      } else if (m.type === "boom") {
        // 가까이 오면 멈춰서 부풀다 폭발 (경고 링은 drawMonster)
        if (m.fuseT > 0) {
          m.fuseT += dt;
          if (m.fuseT >= Math.max(0.62, 0.85 * (dungeonDef().attackCdMul || 1)))
            explodeBoom(m);
        } else if (d < 92 * SF) {
          m.fuseT = 0.0001;
          playSfx("blip");
        } else {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
        }
      } else if (m.type === "heel") {
        // 가까이 오면 굽 찌르기 준비(멈춰서 예고) -> 플레이어 쪽으로 돌진
        m.dashCd -= dt;
        if (m.heelPhase === 1) {
          m.heelT -= dt;
          m.face = hero.x >= m.x ? 1 : -1;
          if (m.heelT <= 0) {
            m.heelPhase = 2;
            m.heelT = 0.38;
            var hd = Math.sqrt(dx * dx + dy * dy) || 1;
            m.dashDx = dx / hd;
            m.dashDy = dy / hd;
            playSfx("blip");
          }
        } else if (m.heelPhase === 2) {
          m.heelT -= dt;
          m.x += m.dashDx * m.speed * 4.4 * dt;
          m.y += m.dashDy * m.speed * 4.4 * dt;
          m.face = m.dashDx >= 0 ? 1 : -1;
          if (m.heelT <= 0) {
            m.heelPhase = 0;
            m.dashCd = dungeonAttackCd(rand(2.6, 3.8));
            m.pauseT = 0.35;
          }
        } else {
          m.x += (dx / d) * m.speed * dt;
          m.y += (dy / d) * m.speed * dt;
          m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
          if (m.dashCd <= 0 && d < 265 * SF && d > 86 * SF && m.spawnT >= 1) {
            m.heelPhase = 1;
            m.heelT = 0.45;
            addFloater("!", m.x, monCenterY(m) - 56 * SF, 30, "#ff8fab");
          }
        }
      } else if (m.type === "zombie") {
        // 비틀거리며 느리게, 가끔 짧게 돌진
        m.dashCd -= dt;
        if (m.dashT > 0) {
          m.dashT -= dt;
          m.x += (dx / d) * m.speed * 3.1 * dt;
          m.y += (dy / d) * m.speed * 3.1 * dt;
        } else {
          var wob = Math.sin(timeNow * 2.2 + m.wobbleSeed) * 0.55;
          m.x += (dx / d + (-dy / d) * wob) * m.speed * dt;
          m.y += (dy / d + (dx / d) * wob) * m.speed * dt;
          if (m.dashCd <= 0 && d < 240 * SF && d > 70 * SF) {
            m.dashT = 0.42;
            m.dashCd = dungeonAttackCd(rand(3.2, 5.2));
          }
        }
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
      } else {
        m.x += (dx / d) * m.speed * dt;
        m.y += (dy / d) * m.speed * dt;
        m.hopT += dt * (4.2 + m.speed / 22) * monDef(m).hopRate;
      }
    }
    clampToArena(m);
    // touch damage (the airborne boss only hurts on landing)
    var touchR = monDef(m).touchR * SF * bossCapScale(m);
    var airborne = m.isBoss && m.mode === "leap";
    if (
      !airborne &&
      m.mode !== "entrance" &&
      m.type !== "gold" &&
      !(m.type === "boom" && m.fuseT > 0) &&
      !(m.isBoss && m.touchCd > 0) &&
      dist(hero.x, heroCenterY(), m.x, monCenterY(m)) < touchR
    ) {
      heroTakeDamage(m);
    }
  });
  // gentle separation so jellies don't stack into one blob
  var alive = aliveMonsters();
  for (var i = 0; i < alive.length; i++) {
    for (var j = i + 1; j < alive.length; j++) {
      var a = alive[i],
        b = alive[j];
      var sx = b.x - a.x,
        sy = b.y - a.y;
      var sd = Math.sqrt(sx * sx + sy * sy);
      var sepR =
        Math.max(
          monDef(a).sepR * bossCapScale(a),
          monDef(b).sepR * bossCapScale(b),
        ) * SF;
      if (sd > 0.01 && sd < sepR) {
        var push = ((sepR - sd) / sd) * 0.5 * Math.min(1, dt * 8);
        var aw = a.isBoss
          ? 0.12
          : a.type === "tank" || a.type === "ugg"
            ? 0.35
            : 1;
        var bw2 = b.isBoss
          ? 0.12
          : b.type === "tank" || b.type === "ugg"
            ? 0.35
            : 1;
        a.x -= sx * push * aw;
        a.y -= sy * push * 0.7 * aw;
        b.x += sx * push * bw2;
        b.y += sy * push * 0.7 * bw2;
      }
    }
  }
  monsters = monsters.filter(function (m) {
    return !m.dead;
  });
  if (bossRef && bossRef.dead) {
    bossRef = null;
    updateBossBar();
  }

  // projectiles (slight homing toward the locked target)
  projectiles.forEach(function (p) {
    p.life += dt;
    if (p.target && !p.target.dead && p.target.dying <= 0) {
      var dx = p.target.x - p.x,
        dy = monCenterY(p.target) - p.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      var steer = p.kind === "star" ? 5.2 : 7.5;
      p.vx += ((dx / d) * p.speed - p.vx) * Math.min(1, steer * dt);
      p.vy += ((dy / d) * p.speed - p.vy) * Math.min(1, steer * dt);
      var vl = Math.sqrt(p.vx * p.vx + p.vy * p.vy) || 1;
      p.vx = (p.vx / vl) * p.speed;
      p.vy = (p.vy / vl) * p.speed;
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trailT -= dt;
    if (!reduced && p.trailT <= 0) {
      // sparse, small, short-lived trail so normal play stays clean
      p.trailT = p.kind === "star" ? 0.055 : 0.06;
      addParticle({
        type: p.kind === "star" ? "star" : "dot",
        x: p.x + rand(-4, 4),
        y: p.y + rand(-4, 4),
        vx: -p.vx * 0.06 + rand(-16, 16),
        vy: rand(10, 36),
        size: p.kind === "star" ? rand(5, 9) : rand(3, 5.5),
        rot: rand(0, 6.28),
        vr: rand(-6, 6),
        life: 0,
        maxLife: rand(0.2, 0.32),
        color: p.kind === "star" ? pal().star : pal().light,
      });
    }
    var hit = null;
    aliveMonsters().forEach(function (m) {
      if (hit) return;
      if (dist(p.x, p.y, m.x, monCenterY(m)) < 40 * SF + targetBonus(m))
        hit = m;
    });
    if (hit) {
      p.life = 99;
      damageMonster(hit, p.kind, p.x - p.vx * 0.05, p.y - p.vy * 0.05);
    }
  });
  projectiles = projectiles.filter(function (p) {
    return (
      p.life < 2.2 && p.x > -50 && p.x < W + 50 && p.y > -50 && p.y < H + 50
    );
  });

  updateSlippers(dt);
  updateBasicAttack(dt); // 직업 기본 공격 (AUTO일 때만 자동)
  updatePickups(dt);

  // enemy jelly blobs: straight flight, one heart on contact
  enemyProjectiles.forEach(function (p) {
    p.life += dt;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    p.trailT -= dt;
    if (!reduced && p.trailT <= 0) {
      p.trailT = 0.07;
      addParticle({
        type: "dot",
        x: p.x + rand(-3, 3),
        y: p.y + rand(2, 8),
        vx: -p.vx * 0.05,
        vy: rand(14, 34),
        size: rand(2.5, 4.5),
        rot: 0,
        vr: 0,
        life: 0,
        maxLife: rand(0.22, 0.34),
        color: "#ff9ec7",
      });
    }
    if (dist(p.x, p.y, hero.x, heroCenterY()) < 34 * SF) {
      p.life = 99;
      playSfx("spitSplat");
      jellyBurst(p.x, p.y, MONSTER_TYPES.spit.burst);
      heroTakeDamage(p.source, true); // respects invulnerability + spin i-frames
    }
  });
  enemyProjectiles = enemyProjectiles.filter(function (p) {
    return (
      p.life < 2.8 && p.x > -60 && p.x < W + 60 && p.y > -60 && p.y < H + 60
    );
  });

  if (shake > 0) shake = Math.max(0, shake - dt * 26);
  if (flashRed > 0) flashRed = Math.max(0, flashRed - dt * 2.4);
  vignette.style.opacity = flashRed.toFixed(3);
  updateHud(false);
}

function updateEffects(dt) {
  particles.forEach(function (p) {
    p.life += dt;
    if (p.life < 0) return;
    if (p.follow && hero) {
      p.x = hero.x;
      p.y = heroCenterY();
    }
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if (
      p.type === "star" ||
      p.type === "shard" ||
      p.type === "jelly" ||
      p.type === "dot" ||
      p.type === "spark" ||
      p.type === "fallstar" ||
      p.type === "comet" ||
      p.type === "crescent" ||
      p.type === "heart"
    ) {
      p.vy += 340 * (p.grav === undefined ? 1 : p.grav) * dt;
      p.vx *= Math.pow(0.12, dt);
    }
    p.rot += p.vr * dt;
  });
  particles = particles.filter(function (p) {
    return p.life < p.maxLife;
  });
  floaters.forEach(function (f) {
    f.life += dt;
  });
  floaters = floaters.filter(function (f) {
    return f.life < f.maxLife;
  });
}

// ---------- drawing ----------
function drawStarShape(x, y, r, rot) {
  ctx.beginPath();
  for (var i = 0; i < 10; i++) {
    var rad = i % 2 === 0 ? r : r * 0.48;
    var a = rot + (i / 10) * Math.PI * 2 - Math.PI / 2;
    var px = x + Math.cos(a) * rad,
      py = y + Math.sin(a) * rad;
    if (i === 0) ctx.moveTo(px, py);
    else ctx.lineTo(px, py);
  }
  ctx.closePath();
}
function drawHeartShape(x, y, r, rot) {
  // plump heart centred on (x, y); r is roughly the half-width
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(rot);
  ctx.beginPath();
  ctx.moveTo(0, r * 0.95);
  ctx.bezierCurveTo(
    -r * 1.25,
    r * 0.15,
    -r * 0.95,
    -r * 0.95,
    -r * 0.42,
    -r * 0.95,
  );
  ctx.bezierCurveTo(-r * 0.14, -r * 0.95, 0, -r * 0.62, 0, -r * 0.42);
  ctx.bezierCurveTo(0, -r * 0.62, r * 0.14, -r * 0.95, r * 0.42, -r * 0.95);
  ctx.bezierCurveTo(r * 0.95, -r * 0.95, r * 1.25, r * 0.15, 0, r * 0.95);
  ctx.closePath();
  ctx.fill();
  ctx.restore();
}
