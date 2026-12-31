// ============================================================
// src/game/boot.js
// 키보드·버튼 입력 연결, 부팅, 테스트 훅(window.__hyMiniHunt).
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
var KEYMAP = {
  KeyW: "up",
  ArrowUp: "up",
  KeyS: "down",
  ArrowDown: "down",
  KeyA: "left",
  ArrowLeft: "left",
  KeyD: "right",
  ArrowRight: "right",
};
var SKILL_KEYS = {
  Digit1: "kick",
  Digit2: "job",
  Digit3: "star",
  Digit4: "lime",
  Digit5: "spin",
  Digit6: "ult",
};
document.addEventListener("keydown", function (e) {
  // 닉네임 입력 중에는 게임 키가 끼어들지 않는다
  if (
    e.target &&
    (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")
  )
    return;
  if (e.target && e.target.closest && e.target.closest(".under-row")) return;
  if (KEYMAP[e.code]) {
    keys[KEYMAP[e.code]] = true;
    markManualControl();
    if (state === "playing") e.preventDefault();
  } else if (
    state === "levelup" &&
    (e.code === "Digit1" || e.code === "Digit2" || e.code === "Digit3")
  ) {
    if (!e.repeat) chooseUpgrade(Number(e.code.slice(-1)) - 1);
  } else if (SKILL_KEYS[e.code]) {
    if (!e.repeat) {
      markManualControl();
      castSkill(SKILL_KEYS[e.code]);
    }
  } else if (e.code === "KeyF") {
    if (!e.repeat) {
      ensureAudio();
      markManualControl();
      setAutoHunt(!autoHunt, true);
    }
  } else if (e.code === "Space" && state === "playing") {
    e.preventDefault();
  } else if (
    (e.code === "Enter" || e.code === "Space") &&
    (state === "ready" || state === "over")
  ) {
    if (e.target && e.target.tagName === "BUTTON") return; // native button activation
    e.preventDefault();
    if (
      state === "ready" &&
      !titleOverlay.classList.contains("hidden") &&
      nickPopup.classList.contains("hidden")
    )
      openNickPopup("guest", false, titleStartBtn);
    else if (state === "ready" && jobOverlay.classList.contains("hidden"))
      openJobSelect();
    else startGame();
  }
});
document.addEventListener("keyup", function (e) {
  if (KEYMAP[e.code]) keys[KEYMAP[e.code]] = false;
});
window.addEventListener("blur", function () {
  keys = {};
});

// ---------- 당겨서 새로고침 방지 ----------
// 게임 화면을 아래로 끌어도 브라우저 새로고침이 일어나지 않게 한다.
// 안쪽 목록(상점·도움말·설정 등)이 실제로 스크롤될 수 있을 때만
// 드래그를 허용하고, 목록 맨 위에서 아래로 당기거나 스크롤할 곳이
// 없을 때는 기본 동작을 막는다.
var pullStartY = null;
function scrollableAncestor(el) {
  while (el && el !== document.body) {
    if (el.scrollHeight > el.clientHeight + 1) {
      var oy = window.getComputedStyle(el).overflowY;
      if (oy === "auto" || oy === "scroll") return el;
    }
    el = el.parentElement;
  }
  return null;
}
document.addEventListener(
  "touchstart",
  function (e) {
    pullStartY = e.touches.length ? e.touches[0].clientY : null;
  },
  { passive: true },
);
document.addEventListener(
  "touchmove",
  function (e) {
    if (pullStartY == null || !e.touches.length) return;
    var dy = e.touches[0].clientY - pullStartY;
    var scroller = scrollableAncestor(e.target);
    if (!scroller) {
      e.preventDefault();
      return;
    }
    var atTop = scroller.scrollTop <= 0;
    var atBottom =
      scroller.scrollTop + scroller.clientHeight >= scroller.scrollHeight - 1;
    if ((dy > 0 && atTop) || (dy < 0 && atBottom)) e.preventDefault();
  },
  { passive: false },
);

// ---------- boot ----------
refreshTotalCoins();
renderStartRecords();
resetGame();
resize();
if (window.ResizeObserver) new ResizeObserver(resize).observe(arena);
window.addEventListener("resize", resize);
requestAnimationFrame(loop);

// simulation/test hook: lets a probe reach events/boss/result without waiting 3 minutes
window.__hyMiniHunt = {
  playSfx: function (name) {
    playSfx(name);
  },
  musicState: function () {
    return {
      mode: musicMode,
      bgmOn: bgmOn,
      sfxOn: sfxOn,
      cozyPaused: cozyTrack.paused,
      mapPaused: mapTrack.paused,
      piratePaused: pirateTrack.paused,
      zombiePaused: zombieTrack.paused,
      volcanoPaused: volcanoTrack.paused,
      pirateSrc: pirateTrack.currentSrc,
      zombieSrc: zombieTrack.currentSrc,
      volcanoSrc: volcanoTrack.currentSrc,
      pirateLoop: pirateTrack.loop,
      zombieLoop: zombieTrack.loop,
      volcanoLoop: volcanoTrack.loop,
      pirateVol: pirateTrack.volume,
      zombieVol: zombieTrack.volume,
      volcanoVol: volcanoTrack.volume,
      bossPaused: bossTrack.paused,
      bossTime: bossTrack.currentTime,
      bossVol: bossTrack.volume,
      synthOn: !!bgmTimer,
    };
  },
  clearNormalMonsters: function () {
    monsters = monsters.filter(function (m) {
      return m.isBoss;
    });
  },
  spawnBossNow: function () {
    if (
      state === "playing" &&
      !bossAlive() &&
      !(bossRef && bossRef.dying > 0)
    ) {
      return !!spawnBoss();
    }
    return false;
  },
  expNeedAt: function (lv) {
    return expNeed(lv);
  },
  records: function () {
    return Records.load();
  },
  ranking: function () {
    return Ranking.load();
  },
  checkNickname: function (n) {
    return NicknameRules.check(n);
  },
  openRanking: function () {
    openRanking();
    return !rankOverlay.classList.contains("hidden");
  },
  setTimeScale: function (n) {
    timeScale = Math.max(0.1, Math.min(12, n || 1));
    return timeScale;
  },
  setElapsed: function (sec) {
    elapsed = Math.max(
      0,
      endless ? sec || 0 : Math.min(BALANCE.stageDuration, sec || 0),
    );
    wave = waveOf(elapsed);
    while (
      eventIndex < BALANCE.events.length &&
      BALANCE.events[eventIndex].at < elapsed
    )
      eventIndex += 1;
    updateHud(true);
    return elapsed;
  },
  fireEventNow: function (index) {
    var ev = BALANCE.events[index];
    if (state !== "playing" || !ev) return false;
    fireEvent(ev);
    return true;
  },
  chooseUpgrade: function (index) {
    chooseUpgrade(index || 0);
    return state;
  },
  setJob: function (id) {
    applyJob(id, true);
    return currentJob;
  },
  setDungeon: function (id) {
    applyDungeon(id, true);
    return currentDungeon;
  },
  openDungeonSelect: function () {
    openDungeonSelect();
    return !dungeonOverlay.classList.contains("hidden");
  },
  openDex: function () {
    dexOverlay.classList.remove("hidden");
    return true;
  },
  setSlipperDesign: function (id) {
    applySlipperDesign(id);
    return currentSlipper;
  },
  openShop: function () {
    openShop("main");
    return !shopOverlay.classList.contains("hidden");
  },
  openMyPage: function () {
    openMyPage("main");
    return !myOverlay.classList.contains("hidden");
  },
  addCoins: function (n) {
    var total = loadTotalCoins() + Math.max(0, Math.floor(n) || 0);
    saveTotalCoins(total);
    refreshTotalCoins();
    if (!shopOverlay.classList.contains("hidden")) renderShop("");
    return total;
  },
  buyCosmetic: function (id) {
    var r = buyOrEquipCosmetic(id);
    if (!shopOverlay.classList.contains("hidden")) renderShop(r.msg);
    return r;
  },
  buyPermUpgrade: function (id) {
    var r = buyPermUpgrade(id);
    if (!shopOverlay.classList.contains("hidden")) renderShop(r.msg);
    return r;
  },
  shopState: function () {
    return JSON.parse(JSON.stringify(shopState));
  },
  openJobSelect: function () {
    openJobSelect();
    return !jobOverlay.classList.contains("hidden");
  },
  jobCards: function () {
    return UPGRADES.filter(function (u) {
      return u.job === currentJob;
    }).map(function (u) {
      return u.id;
    });
  },
  rollChoicesNow: function () {
    return rollChoices();
  },
  fireBasicNow: function () {
    basicCd = 0;
    return fireBasicAttack();
  },
  applyUpgradeNow: function (id) {
    applyUpgrade(id);
    return Object.assign({}, mods.job);
  },
  upgradeDisplayNow: function (id) {
    var d = upgradeDisplay(upgradeDef(id));
    return d ? { name: d.name, desc: d.desc } : null;
  },
  recommendScoreNow: function (id) {
    return recommendScore(id);
  },
  upgradePool: function () {
    return UPGRADES.map(function (u) {
      return u.id;
    });
  },
  setAutoHunt: function (on) {
    setAutoHunt(!!on, false);
    return autoHunt;
  },
  spawnMonsterType: function (type) {
    if (state !== "playing" || !MONSTER_TYPES[type]) return null;
    var m = spawnMonster(type);
    return {
      type: m.type,
      hp: m.hp,
      maxHp: m.maxHp,
      speed: m.speed,
      x: m.x,
      y: m.y,
    };
  },
  setWave: function (w) {
    wave = Math.max(1, Math.min(6, Math.floor(w) || 1));
    elapsed = (wave - 1) * 30 + 1;
    updateHud(true);
    return wave;
  },
  castSkill: function (kind) {
    castSkill(kind);
  },
  setLevel: function (n) {
    level = Math.max(1, Math.floor(n) || 1);
    exp = 0;
    transformed = level >= TRANSFORM_LEVEL;
    levelBadge.classList.toggle("transformed", transformed);
    saveGrowthFromRun();
    checkTransform(0);
    updateHud(true);
    updateSkillButtons(true);
    return level;
  },
  gainExp: function (n) {
    gainExp(n || 0);
    return level;
  },
  hurtBoss: function (amount) {
    if (!bossRef || bossRef.dying > 0) return false;
    bossRef.hp -= amount;
    if (bossRef.hp <= 0) killMonster(bossRef);
    else updateBossBar();
    return true;
  },
  clearAllMonsters: function () {
    monsters = [];
    bossRef = null;
    enemyProjectiles = [];
    updateBossBar();
  },
  clearOthersOfType: function (type) {
    var kept = false;
    monsters = monsters.filter(function (m) {
      if (!kept && m.type === type && !m.isBoss) {
        kept = true;
        return true;
      }
      return false;
    });
    bossRef = null;
    updateBossBar();
  },
  setHeroPos: function (x, y) {
    hero.x = x;
    hero.y = y;
    clampToArena(hero);
  },
  healHero: function () {
    hero.hp = heroMaxHp();
    hero.invuln = 0;
    updateHud(true);
  },
  hurtHero: function (hearts) {
    hero.invuln = 0;
    hero.action = null;
    for (var i = 0; i < (hearts || 1); i++) {
      hero.invuln = 0;
      heroTakeDamage({
        isBoss: false,
        type: "normal",
        kx: 0,
        ky: 0,
        pauseT: 0,
      });
    }
    return hero.hp;
  },
  snapshot: function () {
    return {
      state: state,
      character: currentChar,
      job: currentJob,
      dungeon: currentDungeon,
      dungeonName: dungeonDef().name,
      dungeonHpMul: dungeonDef().hpMul,
      dungeonBossHp: dungeonDef().bossHp,
      dungeonSpeedMul: dungeonDef().speedMul,
      dungeonAttackCdMul: dungeonDef().attackCdMul,
      unlockedDungeons: progressState.unlocked.slice(),
      clearedDungeons: Object.assign({}, progressState.cleared),
      pendingUnlock: progressState.pendingUnlock,
      growth: cloneJson(growthState),
      jobName: jobDef().name,
      jobWeapon: jobDef().weapon,
      slipperDesign: currentSlipper,
      slipperDesignName: equippedShoeName(),
      jobLight: jobDef().color,
      basicCd: basicCd,
      basicProjectiles: basicProjectiles.length,
      basicProjectileList: basicProjectiles.map(function (p) {
        return {
          kind: p.kind,
          design: p.design,
          x: p.x,
          y: p.y,
          traveled: p.traveled || 0,
          maxDist: p.maxDist || 0,
          delay: p.delay || 0,
          swirl: p.swirl || 0,
          swirlR: p.swirlR || 0,
        };
      }),
      pendingBlasts: pendingBlasts.length,
      jobMods: Object.assign({}, mods.job),
      mods: JSON.parse(JSON.stringify(mods)),
      archerRangeMul: archerRangeMul(),
      archerBarrageCount: barrageCount(),
      archerSwirl: mods.job.swirl || 0,
      elapsed: elapsed,
      wave: wave,
      level: level,
      exp: exp,
      bgmOn: bgmOn,
      sfxOn: sfxOn,
      audioState: audioCtx ? audioCtx.state : "none",
      bgmPlaying: !!bgmTimer,
      bgmTheme: bgmBoss ? "boss" : currentDungeon,
      bgmBoss: bgmBoss,
      musicMode: musicMode,
      musicUnlocked: musicUnlocked,
      cozyPlaying: !cozyTrack.paused,
      mapPlaying: !mapTrack.paused,
      piratePlaying: !pirateTrack.paused,
      zombiePlaying: !zombieTrack.paused,
      volcanoPlaying: !volcanoTrack.paused,
      bossPlaying: !bossTrack.paused,
      cozyVolume: cozyTrack.volume,
      mapVolume: mapTrack.volume,
      kills: kills,
      heroHp: hero ? hero.hp : 0,
      transformed: transformed,
      transformT: transformT,
      ultWingT: ultWingT,
      wingDur: wingDur,
      wingsVisible: ultWingT < wingDur,
      damageMul: transformed ? TRANSFORM_DMG_MUL : 1,
      ultStyle: ultStyle().kind,
      ultName: ultStyle().name,
      ultCooldown: cooldowns.ult,
      ultHitsPending: ultHits.length,
      particles: particles.length,
      ultTint: ultTint,
      shake: shake,
      heroX: hero ? hero.x : 0,
      heroY: hero ? hero.y : 0,
      autoHunt: autoHunt,
      idleControlT: Math.round(idleControlT * 100) / 100,
      kickReactionPending: !!kickReaction,
      heroFace: hero ? hero.face : 1,
      heroMoving: hero ? hero.moving : false,
      heroAction: hero && hero.action ? hero.action.kind : null,
      heroWhirl:
        hero && hero.whirl
          ? {
              t: hero.whirl.t,
              dur: hero.whirl.dur,
              face: hero.whirl.face,
              dir: hero.whirl.dir,
              lean: hero.whirlLean || 0,
            }
          : null,
      archerPose: archerPose(),
      warriorPose: warriorPose(),
      magePose: magePose(),
      bomberPose: bomberPose(),
      bomberHand: hero
        ? {
            emptyT: hero.bomberEmptyT || 0,
            popT: hero.bomberPopT || 0,
            visible: bomberHandScale() > 0,
            scale: bomberHandScale(),
            heldWidth: Math.round(48 * SF),
          }
        : null,
      carryWeapon:
        archerPose() || warriorPose() || magePose() || bomberPose()
          ? null
          : carryWeaponPose(),
      jobSkill: jobDef().skillName,
      jobSkillLabel: jobDef().skillLabel,
      jobSkillCard: jobDef().cardName,
      spinSkill: jobDef().spinName,
      ultSkill: jobDef().ultName,
      starSkill: jobDef().starName,
      defenseSkill: defenseName(),
      defenseLabel: jobDef().defenseLabel,
      defenseButtonLabel: limeSkillLabel ? limeSkillLabel.textContent : null,
      defenseButtonAria: skillBtns.lime
        ? skillBtns.lime.getAttribute("aria-label")
        : null,
      defensePower: defensePower(),
      defenseCdMul: mods.defenseCdMul || 1,
      defenseCooldown: effectiveCooldown("lime"),
      defenseCard: (function () {
        var d = upgradeDisplay(upgradeDef("limeUp"));
        return { name: d.name, desc: d.desc, job: d.job || null };
      })(),
      heroDefense:
        hero && hero.defense
          ? {
              job: hero.defense.job,
              t: hero.defense.t,
              dur: hero.defense.dur,
              dx: hero.defense.dx,
              dy: hero.defense.dy,
              x: hero.defense.x != null ? hero.defense.x : null,
              y: hero.defense.y != null ? hero.defense.y : null,
              radius: hero.defense.radius,
              design: hero.defense.design,
              burst: hero.defense.burst != null ? hero.defense.burst : null,
              throwDur:
                hero.defense.throwDur != null ? hero.defense.throwDur : null,
              heroInSmoke: heroInSmoke(),
            }
          : null,
      heroInvuln: hero ? hero.invuln : 0,
      starButtonLabel: starSkillLabel ? starSkillLabel.textContent : null,
      starButtonAria: skillBtns.star
        ? skillBtns.star.getAttribute("aria-label")
        : null,
      spinButtonLabel: spinSkillLabel ? spinSkillLabel.textContent : null,
      ultButtonLabel: ultSkillLabel ? ultSkillLabel.textContent : null,
      scheduledFx: scheduledFx.length,
      particleTypes: particles.reduce(function (acc, p) {
        acc[p.type] = (acc[p.type] || 0) + 1;
        return acc;
      }, {}),
      cooldowns: {
        kick: cooldowns.kick,
        job: cooldowns.job,
        star: cooldowns.star,
        lime: cooldowns.lime,
        spin: cooldowns.spin,
        ult: cooldowns.ult,
      },
      projectiles: projectiles.length,
      slippers: slippers.map(function (p) {
        return {
          phase: p.phase,
          color: p.color,
          design: p.design,
          x: p.x,
          y: p.y,
          hasTarget: !!p.target,
        };
      }),
      enemyProjectiles: enemyProjectiles.map(function (p) {
        return {
          x: p.x,
          y: p.y,
          vx: p.vx,
          vy: p.vy,
          life: p.life,
          queen: !!p.queen,
        };
      }),
      monsters: monsters.length,
      remain: Math.max(0, BALANCE.stageDuration - elapsed),
      bossSpawned: bossSpawned,
      eventIndex: eventIndex,
      pendingChoices: pendingChoices,
      currentChoices: currentChoices.slice(),
      upgrades: Object.assign({}, upgrades),
      runCoins: Math.floor(runCoins),
      runCoinsBanked: runCoinsBanked,
      totalCoins: loadTotalCoins(),
      shop: JSON.parse(JSON.stringify(shopState)),
      permDmgMul: permDmgMul(),
      permSpeedMul: permSpeedMul(),
      permHpBonus: permHpBonus(),
      permMagnetBonus: permMagnetBonus(),
      shopOpen: !shopOverlay.classList.contains("hidden"),
      myPageOpen: !myOverlay.classList.contains("hidden"),
      combo: combo,
      maxCombo: maxCombo,
      pickups: pickups.length,
      heroMaxHp: heroMaxHp(),
      shield: mods.shield,
      critChance: mods.critChance,
      endless: endless,
      cleared: endless,
      clearCounted: clearCounted,
      bossCount: bossCount,
      nextBossAt: isFinite(nextBossAt) ? nextBossAt : null,
      endReason: endReason,
      expNeed: expNeed(level),
      monsterHpNow: Math.round(
        monsterHpAt(elapsed, level) * (dungeonDef().hpMul || 1),
      ),
      monsterSpeedNow:
        Math.round(
          monsterSpeedAt(elapsed, level) * (dungeonDef().speedMul || 1) * 10,
        ) / 10,
      bossHpNext: bossHpAt(elapsed, level),
      bossSpeedNext: Math.round(bossSpeedAt(elapsed, level) * 10) / 10,
      density: densityAt(elapsed, endless),
      records: Records.load(),
      newRecords: lastRecordResult ? lastRecordResult.newRecords : null,
      magnetRadius: magnetRadius(),
      timeScale: timeScale,
      endClear: endClear,
      nextBossKind: nextBossKind,
      monsterList: monsters.map(function (m) {
        return {
          type: m.type || "normal",
          x: m.x,
          y: m.y,
          hp: m.hp,
          maxHp: m.maxHp,
          speed: m.speed,
          isBoss: !!m.isBoss,
          bossKind: m.bossKind || null,
          mode: m.mode || null,
          dying: m.dying,
          heelPhase: m.heelPhase || 0,
          defenseHitT: m.defenseHitT || 0,
          pauseT: m.pauseT || 0,
          confused: !m.isBoss && m.type !== "gold" && heroInSmoke(),
          spitCd: m.spitCd || 0,
          spitT: m.spitT || 0,
          distToHero: hero ? dist(hero.x, hero.y, m.x, m.y) : 0,
        };
      }),
      boss: bossRef
        ? {
            kind: bossRef.bossKind,
            name: monDef(bossRef).name,
            hp: bossRef.hp,
            maxHp: bossRef.maxHp,
            mode: bossRef.mode,
            x: bossRef.x,
            y: bossRef.y,
            dying: bossRef.dying,
            landX: bossRef.landX,
            landY: bossRef.landY,
            patternKind: bossRef.patternKind || null,
            airH: bossRef.airH || 0,
            throwCd: bossRef.throwCd,
            summonCd: bossRef.summonCd,
            distToHero: hero ? dist(hero.x, hero.y, bossRef.x, bossRef.y) : 0,
          }
        : null,
    };
  },
};
