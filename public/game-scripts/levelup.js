// ============================================================
// src/game/levelup.js
// 레벨업 카드(UPGRADES), 3택, 추천 뱃지, 상한 처리.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
function upgradeDisplay(def) {
  if (!def) return def;
  var jd = jobDef();
  if (def.id === "jobUp") {
    return {
      id: def.id,
      name: jd.cardName,
      icon: jd.cardIcon,
      color: jd.cardColor,
      desc: jd.skillName + " 피해 +25%",
      weight: def.weight,
    };
  }
  if (def.id === "starUp") {
    // 궁수는 이 카드가 일제 사격 발수도 늘린다 (최대 5발, 그 뒤엔 피해만)
    var curN = barrageCount();
    var starDesc =
      currentJob !== "archer"
        ? jd.starName + " 피해 +25%"
        : curN >= ARCHER_BARRAGE_CAP
          ? "일제 사격 최대 " + ARCHER_BARRAGE_CAP + "발! 피해 +20%"
          : "일제 사격 화살 +1발 (현재 " + curN + "발 → " + (curN + 1) + "발)";
    return {
      id: def.id,
      name: jd.starName + " 강화",
      icon: jd.starIcon,
      color: jd.cardColor,
      desc: starDesc,
      weight: def.weight,
    };
  }
  if (def.id === "limeUp") {
    // 방어 카드는 직업 전용처럼 보여준다: 전사 돌진 거리 / 궁수
    // 회전 시간 / 마법사 순간이동 거리 / 폭탄술사 연막 시간.
    // 상한 뒤에는 전환 효과(방어 쿨타임 감소 → 피해)를 적는다.
    var dc = defenseCard();
    return {
      id: def.id,
      name: dc.name,
      icon: jd.defenseIcon,
      color: jd.cardColor,
      desc: cappedUpgradeDesc("limeUp") || dc.desc,
      weight: def.weight,
      job: currentJob,
    };
  }
  if (def.id === "spinUp") {
    return {
      id: def.id,
      name: jd.spinName + " 강화",
      icon: jd.spinIcon,
      color: jd.cardColor,
      desc: jd.spinName + " 피해 +30%",
      weight: def.weight,
    };
  }
  if (def.id === "kingBigger" && mods.job.sizeMul >= WARRIOR_SIZE_CAP) {
    // 범위가 상한에 닿은 뒤에는 피해만 오른다고 카드에 그대로 적는다
    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      desc: "휘두르기 범위 최대! 피해 +10%",
      weight: def.weight,
      job: def.job,
    };
  }
  if (def.id === "arrowPierce" && archerRangeMul() >= ARCHER_RANGE_CAP) {
    // 거리가 상한에 닿은 뒤에는 피해로 전환된다고 카드에 그대로 적는다
    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      desc: "화살 거리 최대! 피해 +25%",
      weight: def.weight,
      job: def.job,
    };
  }
  if (def.id === "starWider" && mods.job.sizeMul >= MAGE_SIZE_CAP) {
    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      desc: "별비 범위 최대! 피해 +12%",
      weight: def.weight,
      job: def.job,
    };
  }
  var cappedDesc = cappedUpgradeDesc(def.id);
  if (cappedDesc) {
    // 상한에 닿은 뒤에는 전환 효과를 설명에 그대로 적는다
    return {
      id: def.id,
      name: def.name,
      icon: def.icon,
      color: def.color,
      desc: cappedDesc,
      weight: def.weight,
      job: def.job,
    };
  }
  if (def.id === "ultUp") {
    return {
      id: def.id,
      name: currentJob === "mage" ? "필살기 강화" : jd.ultName + " 강화",
      icon: jd.ultIcon,
      color: jd.cardColor,
      desc: (currentJob === "mage" ? "필살기" : jd.ultName) + " 피해 +30%",
      weight: def.weight,
    };
  }
  return def;
}
function rollChoices() {
  var pool = UPGRADES.filter(function (u) {
    if (u.job && u.job !== currentJob) return false; // 직업 전용은 고른 직업만
    if (u.needsTransform && !transformed) return false;
    if (u.id === "healNow" && hero.hp >= heroMaxHp()) return false;
    if (u.id === "magnetNow" && pickups.length < 3) return false;
    if (u.id === "bombNow" && aliveMonsters().length < 2) return false;
    return true;
  });
  var picks = [];
  while (picks.length < 3 && pool.length) {
    var totalW = 0;
    pool.forEach(function (u) {
      var w = u.weight;
      if (u.id === "healNow" && hero.hp <= TOUCH_DAMAGE * 2) w *= 2.4; // 아플 땐 회복이 자주
      totalW += w;
    });
    var roll = Math.random() * totalW;
    var idx = 0;
    for (var i = 0; i < pool.length; i++) {
      var w2 = pool[i].weight;
      if (pool[i].id === "healNow" && hero.hp <= TOUCH_DAMAGE * 2) w2 *= 2.4;
      roll -= w2;
      if (roll <= 0) {
        idx = i;
        break;
      }
    }
    picks.push(pool[idx].id);
    pool.splice(idx, 1);
  }
  return picks;
}
function applyUpgrade(id) {
  upgrades[id] = (upgrades[id] || 0) + 1;
  if (id === "jobUp") mods.skillMul.job *= 1.25;
  else if (id === "kickUp") mods.skillMul.kick *= 1.25;
  else if (id === "starUp") {
    mods.skillMul.star *= 1.25;
    // 궁수 일제 사격은 이 카드로 발수가 는다 (3발 시작, 최대 5발)
    if (currentJob === "archer") {
      if (barrageCount() >= ARCHER_BARRAGE_CAP) {
        // 최대 발수 이후: 피해 +20%로 전환
        mods.job.dmgMul *= 1.20;
      } else {
        mods.job.barrageExtra = Math.min(
          ARCHER_BARRAGE_CAP - ARCHER_BARRAGE_BASE,
          (mods.job.barrageExtra || 0) + 1,
        );
      }
    }
  } else if (id === "limeUp") {
    // 거리·시간이 상한(1.75배)에 닿으면 방어 쿨타임 -6%로,
    // 그것도 최소(0.75배)면 피해 +8%로 전환된다.
    if ((mods.skillMul.lime || 1) < DEFENSE_POWER_CAP) {
      mods.skillMul.lime = Math.min(
        DEFENSE_POWER_CAP,
        Math.round(((mods.skillMul.lime || 1) + DEFENSE_STEP) * 100) / 100,
      );
    } else if ((mods.defenseCdMul || 1) > DEFENSE_CD_MUL_FLOOR) {
      mods.defenseCdMul = Math.max(
        DEFENSE_CD_MUL_FLOOR,
        Math.round((mods.defenseCdMul || 1) * 0.94 * 1000) / 1000,
      );
    } else mods.dmgMul *= 1.08;
  } else if (id === "spinUp") mods.skillMul.spin *= 1.3;
  else if (id === "ultUp") mods.skillMul.ult *= 1.3;
  else if (id === "atkUp") mods.dmgMul *= 1.12;
  // 횟수·개수·범위 카드는 상한에서 멈추고, 그 뒤에는 피해 등으로 전환
  else if (id === "speedUp") {
    if (mods.speedMul >= SPEED_MUL_CAP) mods.dmgMul *= 1.06;
    else mods.speedMul = Math.min(SPEED_MUL_CAP, mods.speedMul * 1.1);
  } else if (id === "maxHpUp") {
    if (mods.maxHpBonus >= MAX_HP_BONUS_CAP * TOUCH_DAMAGE) {
      hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE * 2);
      mods.dmgMul *= 1.06;
    } else {
      mods.maxHpBonus += TOUCH_DAMAGE;
      hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE);
      renderHeartSlots(Math.round(heroMaxHp() / TOUCH_DAMAGE));
    }
  } else if (id === "magnetUp") {
    if (mods.magnetBonus >= MAGNET_BONUS_CAP) mods.dmgMul *= 1.06;
    else mods.magnetBonus = Math.min(MAGNET_BONUS_CAP, mods.magnetBonus + 45);
  } else if (id === "cdUp") {
    if (mods.cdMul <= CD_MUL_FLOOR) mods.dmgMul *= 1.08;
    else mods.cdMul = Math.max(CD_MUL_FLOOR, mods.cdMul * 0.92);
  } else if (id === "critUp") {
    if (mods.critChance >= CRIT_CHANCE_CAP) mods.critDmgMul *= 1.15;
    else mods.critChance = Math.min(CRIT_CHANCE_CAP, mods.critChance + 0.1);
  } else if (id === "expUp") {
    if (mods.expMul >= EXP_MUL_CAP) mods.dmgMul *= 1.08;
    else mods.expMul = Math.min(EXP_MUL_CAP, mods.expMul * 1.15);
  } else if (id === "coinUp") {
    if (mods.coinMul >= COIN_MUL_CAP) mods.dmgMul *= 1.08;
    else mods.coinMul = Math.min(COIN_MUL_CAP, mods.coinMul * 1.25);
  } else if (id === "shieldUp") {
    if (mods.shield >= SHIELD_CAP) {
      hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE);
      mods.dmgMul *= 1.06;
    } else mods.shield += 1;
  } else if (id === "toughUp") {
    if (mods.invulnBonus >= INVULN_BONUS_CAP) mods.dmgMul *= 1.08;
    else mods.invulnBonus = Math.min(INVULN_BONUS_CAP, mods.invulnBonus + 0.4);
  } else if (id === "healNow") {
    hero.hp = Math.min(heroMaxHp(), hero.hp + TOUCH_DAMAGE * 2);
    addFloater("+2 ♥", hero.x, hero.y - 110 * SF, 30, "#ff8fab");
  } else if (id === "magnetNow") {
    pickups.forEach(function (pk) {
      var dx = hero.x - pk.x,
        dy = heroCenterY() - pk.y;
      var d = Math.sqrt(dx * dx + dy * dy) || 1;
      pk.vx = (dx / d) * 540;
      pk.vy = (dy / d) * 540;
    });
    ringFx(hero.x, hero.y - 6, pal().lightRing);
  } else if (id === "kingBigger") {
    // 범위는 상한(WARRIOR_SIZE_CAP)에서 멈추고 피해만 계속 쌓인다
    mods.job.sizeMul = Math.min(WARRIOR_SIZE_CAP, mods.job.sizeMul * 1.2);
    mods.job.dmgMul *= 1.1;
  } else if (id === "kingFaster") {
    if (mods.job.cdMul <= JOB_CD_MUL_FLOOR) mods.job.dmgMul *= 1.12;
    else mods.job.cdMul = Math.max(JOB_CD_MUL_FLOOR, mods.job.cdMul * 0.84);
  } else if (id === "kingShock") {
    mods.job.dmgMul *= 1.18;
    mods.job.knockMul = Math.min(WARRIOR_KNOCK_CAP, mods.job.knockMul * 1.6);
  } else if (id === "arrowSplit") {
    // 화살 개수는 늘지 않는다. 소용돌이 단계가 오르고, 상한 뒤엔 피해 전환
    if ((mods.job.swirl || 0) >= ARCHER_SWIRL_CAP) mods.job.dmgMul *= 1.18;
    else mods.job.swirl = (mods.job.swirl || 0) + 1;
  } else if (id === "arrowPierce") {
    // 거리는 상한(ARCHER_RANGE_CAP)에서 멈추고, 그 뒤엔 피해 +25%로 전환
    if (archerRangeMul() >= ARCHER_RANGE_CAP) mods.job.dmgMul *= 1.25;
    else {
      mods.job.rangeMul = Math.min(
        ARCHER_RANGE_CAP,
        (mods.job.rangeMul || 1) * 1.16,
      );
      mods.job.dmgMul *= 1.1;
    }
  } else if (id === "arrowWind") {
    // 쿨타임·이동속도 각각 상한에 닿은 부분만 피해로 전환된다
    if (mods.job.cdMul <= JOB_CD_MUL_FLOOR) mods.job.dmgMul *= 1.08;
    else mods.job.cdMul = Math.max(JOB_CD_MUL_FLOOR, mods.job.cdMul * 0.86);
    if (mods.speedMul >= SPEED_MUL_CAP) mods.dmgMul *= 1.04;
    else mods.speedMul = Math.min(SPEED_MUL_CAP, mods.speedMul * 1.06);
  } else if (id === "starWider") {
    // 범위는 상한(MAGE_SIZE_CAP)에서 멈추고, 그 뒤엔 피해만 쌓인다
    if (mods.job.sizeMul >= MAGE_SIZE_CAP) mods.job.dmgMul *= 1.12;
    else mods.job.sizeMul = Math.min(MAGE_SIZE_CAP, mods.job.sizeMul * 1.16);
  } else if (id === "starTwin") {
    if (mods.job.extra >= MAGE_TWIN_CAP) mods.job.dmgMul *= 1.15;
    else mods.job.extra += 1;
  } else if (id === "starFaster") {
    if (mods.job.cdMul <= JOB_CD_MUL_FLOOR) mods.job.dmgMul *= 1.12;
    else mods.job.cdMul = Math.max(JOB_CD_MUL_FLOOR, mods.job.cdMul * 0.82);
  } else if (id === "bombChain") {
    if (mods.job.extra >= BOMBER_CHAIN_CAP) mods.job.dmgMul *= 1.15;
    else mods.job.extra += 1;
  } else if (id === "bombBigger") {
    if (mods.job.sizeMul >= BOMBER_SIZE_CAP) mods.job.dmgMul *= 1.18;
    else {
      mods.job.sizeMul = Math.min(BOMBER_SIZE_CAP, mods.job.sizeMul * 1.22);
      mods.job.dmgMul *= 1.1;
    }
  } else if (id === "bombFaster") {
    if (mods.job.cdMul <= JOB_CD_MUL_FLOOR) mods.job.dmgMul *= 1.12;
    else mods.job.cdMul = Math.max(JOB_CD_MUL_FLOOR, mods.job.cdMul * 0.84);
  }
  // bombNow는 게임 재개 직후 chooseUpgrade에서 터뜨린다
  saveGrowthFromRun(); // 카드 능력치는 바로 저장돼 다음 판에도 이어진다
}
// 추천 뱃지: 3장 중 지금 상황에서 가장 좋은 1장만 고른다.
// 규칙은 단순하게 — 체력이 낮으면(하트 2개 이하) 회복 계열 먼저,
// 그다음 직업 전용 카드, 그다음 공격·직업 강화 계열 순이다.
function recommendScore(id) {
  var def = upgradeDef(id);
  if (!def) return -1;
  var hearts = hero.hp / TOUCH_DAMAGE;
  var hpRatio = hero.hp / Math.max(1, heroMaxHp());
  if (hearts <= 2 || hpRatio <= 0.35) {
    if (id === "healNow") return 100;
    if (id === "maxHpUp") return 96;
    if (id === "shieldUp") return 92;
    if (id === "limeUp") {
      return (mods.skillMul.lime || 1) < DEFENSE_POWER_CAP ? 90 : 66;
    }
  }
  if (def.job) {
    var s = 80 + (def.weight || 0);
    // 추가 타격이 늘어나는 전용 카드는 체감이 커서 한 단계 위로.
    // 소용돌이 화살은 첫 장에서 공격 방식이 바뀌어 가장 높게 보고,
    // 겹칠수록 범위만 조금씩 넓어져 순위를 단계적으로 낮춘다.
    if (id === "starTwin" || id === "bombChain") s += 4;
    if (id === "arrowSplit") {
      var swirlLv = mods.job.swirl || 0;
      s += swirlLv === 0 ? 4 : swirlLv < ARCHER_SWIRL_CAP ? 1 : -6;
    }
    // 상한에 닿아 전환 효과만 남은 전용 카드는 순위를 낮춘다.
    // 넉백만 상한인 왕슬리퍼 충격파·한쪽만 상한인 바람 걸음은 조금만.
    var cappedPenalty = 0;
    if (id === "kingShock" && mods.job.knockMul >= WARRIOR_KNOCK_CAP) {
      cappedPenalty = 3;
    } else if (id === "arrowWind" && cappedUpgradeDesc(id)) {
      cappedPenalty =
        mods.job.cdMul <= JOB_CD_MUL_FLOOR && mods.speedMul >= SPEED_MUL_CAP
          ? 6
          : 3;
    } else if (id !== "arrowSplit" && cappedUpgradeDesc(id)) {
      cappedPenalty = id === "starTwin" || id === "bombChain" ? 10 : 6;
    }
    s -= cappedPenalty;
    // 범위·거리가 상한에 닿은 뒤에는 피해만 오르니 순위를 낮춘다
    if (id === "kingBigger" && mods.job.sizeMul >= WARRIOR_SIZE_CAP) s -= 6;
    if (id === "starWider" && mods.job.sizeMul >= MAGE_SIZE_CAP) s -= 6;
    if (id === "arrowPierce" && archerRangeMul() >= ARCHER_RANGE_CAP) s -= 6;
    return s;
  }
  // 방어 카드(거리·시간)는 직업 전용 카드 아래, 공격 강화 위로
  // 추천한다. 상한 뒤 쿨타임 전환은 중간, 피해 전환만 남으면 낮춘다.
  if (id === "limeUp") {
    if ((mods.skillMul.lime || 1) < DEFENSE_POWER_CAP) return 84;
    return (mods.defenseCdMul || 1) > DEFENSE_CD_MUL_FLOOR ? 66 : 58;
  }
  // 궁수 일제 사격 발수가 늘어나는 동안은 전용 카드 바로 아래로 추천한다
  if (
    id === "starUp" &&
    currentJob === "archer" &&
    barrageCount() < ARCHER_BARRAGE_CAP
  )
    return 90;
  // 상한에 닿아 전환 효과만 남은 공통 카드는 순위를 낮춘다
  if (cappedUpgradeDesc(id)) return 58;
  switch (id) {
    case "jobUp":
      return 78;
    case "atkUp":
      return 76;
    case "ultUp":
      return 74;
    case "bombNow":
      return bossAlive() || aliveMonsters().length >= 10 ? 72 : 52;
    case "healNow":
      return hearts <= 3 ? 72 : 40;
    case "critUp":
      return 70;
    case "cdUp":
      return 68;
    case "kickUp":
    case "starUp":
      return 66;
    case "spinUp":
      return 64;
    case "maxHpUp":
      return 60;
    case "magnetNow":
      return pickups.length >= 12 ? 58 : 44;
    case "shieldUp":
      return 56;
    case "speedUp":
      return 54;
    case "expUp":
      return 50;
    case "magnetUp":
      return 46;
    case "toughUp":
      return 42;
    case "coinUp":
      return 38;
    default:
      return 30;
  }
}
function recommendedChoice(choices) {
  var best = -1,
    bestScore = -Infinity;
  choices.forEach(function (id, i) {
    var s = recommendScore(id);
    if (s > bestScore) {
      bestScore = s;
      best = i;
    }
  });
  return best;
}
function openLevelChoice() {
  state = "levelup";
  currentChoices = rollChoices();
  var recommended = recommendedChoice(currentChoices);
  levelUpLevelEl.textContent = "Lv." + level;
  levelHintEl.textContent =
    pendingChoices > 1
      ? "선택이 " + pendingChoices + "번 쌓였어. 하나씩 골라봐!"
      : "같은 카드를 또 고르면 계속 쌓여.";
  upgradeCardsEl.innerHTML = "";
  currentChoices.forEach(function (id, i) {
    var def = upgradeDisplay(upgradeDef(id));
    var owned = upgrades[id] || 0;
    var btn = document.createElement("button");
    btn.type = "button";
    var isRecommended = i === recommended;
    btn.className =
      "upgrade-card" +
      (def.job ? " job-card-up" : "") +
      (isRecommended ? " recommended" : "");
    if (def.job) btn.style.setProperty("--job", JOB_DEFS[def.job].color);
    btn.setAttribute("data-upgrade", id);
    btn.setAttribute(
      "aria-label",
      (isRecommended ? "추천, " : "") +
        (def.job ? JOB_DEFS[def.job].name + " 전용, " : "") +
        def.name +
        ", " +
        def.desc +
        (owned ? ", 보유 " + owned + "개" : ", 새 카드"),
    );
    btn.innerHTML =
      (def.job
        ? '<span class="upgrade-job">' + JOB_DEFS[def.job].name + " 전용</span>"
        : "") +
      (isRecommended ? '<span class="upgrade-recommend">★ 추천</span>' : "") +
      '<span class="upgrade-icon" style="background:' +
      def.color +
      '" aria-hidden="true">' +
      def.icon +
      "</span>" +
      '<span class="upgrade-name">' +
      def.name +
      "</span>" +
      '<span class="upgrade-desc">' +
      def.desc +
      "</span>" +
      '<span class="upgrade-owned' +
      (owned ? "" : " new") +
      '">' +
      (owned ? "보유 ×" + owned + " → ×" + (owned + 1) : "NEW") +
      "</span>";
    btn.addEventListener("click", function () {
      chooseUpgrade(i);
    });
    upgradeCardsEl.appendChild(btn);
  });
  levelOverlay.classList.remove("hidden");
  playSfx("levelUp");
  levelUpFx(hero.x, heroCenterY());
  updateHud(true);
}
function chooseUpgrade(index) {
  if (state !== "levelup" || !currentChoices[index]) return;
  var id = currentChoices[index];
  applyUpgrade(id);
  playSfx("upgradePick");
  pendingChoices = Math.max(0, pendingChoices - 1);
  currentChoices = [];
  saveGrowthFromRun();
  if (pendingChoices > 0) {
    openLevelChoice(); // 쌓인 선택이 있으면 다음 카드로
    return;
  }
  levelOverlay.classList.add("hidden");
  state = "playing";
  startBgm();
  if (id === "bombNow") jellyBomb();
  checkTransform(0); // Lv.5면 조용히 해금만, 표시는 다른 레벨과 똑같이
  addFloater(
    "Lv." + level + "!",
    hero.x,
    hero.y - 122 * SF,
    34,
    pal().light,
    upgradeDisplay(upgradeDef(id)).name,
  );
  hero.invuln = Math.max(hero.invuln, 0.6); // 재개 직후 억울한 피격 방지
  updateHud(true);
  updateSkillButtons(true);
}
function gainExp(amount) {
  if (state !== "playing" && state !== "levelup") return;
  exp += amount;
  var leveled = false;
  while (exp >= expNeed(level)) {
    exp -= expNeed(level);
    level += 1;
    pendingChoices += 1;
    leveled = true;
  }
  saveGrowthFromRun(); // 레벨·경험치·쌓인 선택 횟수까지 바로 저장
  if (leveled && state === "playing" && !runEnded) openLevelChoice();
  updateHud(true);
}

// ---------- 30초 이벤트 ----------
function fireEvent(ev) {
  playSfx("eventWarn");
  // 신발장에서는 이벤트도 슬리퍼 몬스터만 (기본 젤리 없음)
  var shoe = currentDungeon === "shoe";
  if (shoe && ev.kind === "rush")
    showBanner("쪼리 러시!", "쪼리 몬스터가 한쪽에서 몰려와!", false);
  else if (shoe && (ev.kind === "ring" || ev.kind === "ringRush"))
    showBanner(ev.title, "슬리퍼들이 빙 둘러쌌어. 한쪽을 뚫어!", false);
  else showBanner(ev.title, ev.sub, false);
  // 무한 구간에서는 이벤트 인원이 분마다 조금씩 늘어난다 (최대 +6)
  var eventBonus = endless
    ? Math.min(
        6,
        Math.floor(Math.max(0, elapsed - BALANCE.stageDuration) / 120),
      )
    : 0;
  if (ev.kind === "rush") {
    // 한쪽 변에서 빠른 젤리 줄이 몰려온다
    var side = Math.floor(Math.random() * 4);
    var rushN = BALANCE.rushCount + eventBonus;
    for (var i = 0; i < rushN; i++) {
      var t = (i + 0.5) / rushN;
      var x, y;
      if (side === 0) {
        x = 50 + t * (W - 100);
        y = 128;
      } else if (side === 1) {
        x = 50 + t * (W - 100);
        y = H - 48;
      } else if (side === 2) {
        x = 46;
        y = 150 + t * (H - 230);
      } else {
        x = W - 46;
        y = 150 + t * (H - 230);
      }
      var rm = createMonster(
        shoe
          ? i % 3 === 2
            ? "slipper"
            : "flip"
          : i % 3 === 2
            ? "normal"
            : "fast",
        x,
        y,
      );
      rm.pauseT = 0.5; // 등장 직후 짧은 유예
    }
  } else if (ev.kind === "ring" || ev.kind === "ringRush") {
    // 이미 아레나가 붐비면 링 인원을 줄여 이벤트가 겹쳐 죽지 않게 한다
    var baseCount =
      (ev.kind === "ring" ? BALANCE.ringCount : BALANCE.ringRushCount) +
      eventBonus;
    var count = Math.max(6, baseCount - Math.floor(aliveMonsters().length / 2));
    var radius = Math.min(W, H) * 0.42;
    for (var k = 0; k < count; k++) {
      var a = (k / count) * Math.PI * 2 + rand(-0.08, 0.08);
      var rx = Math.max(44, Math.min(W - 44, hero.x + Math.cos(a) * radius));
      var ry = Math.max(
        128,
        Math.min(H - 44, hero.y + Math.sin(a) * radius * 0.82),
      );
      var type = shoe
        ? ev.kind === "ringRush" && k % 4 === 3
          ? "ugg"
          : k % 3 === 2
            ? "flip"
            : "slipper"
        : ev.kind === "ringRush" && k % 4 === 3
          ? "tank"
          : k % 3 === 2
            ? "fast"
            : "normal";
      var gm = createMonster(type, rx, ry);
      gm.pauseT = 0.7; // 링이 닫히기 전 빠져나갈 유예
    }
  } else if (ev.kind === "drop") {
    // 하트 · 코인 주머니 · 폭탄이 아레나에 떨어진다
    dropPickup("heart", W * rand(0.25, 0.75), H * rand(0.32, 0.55), 1);
    dropPickup("coin", W * rand(0.2, 0.8), H * rand(0.35, 0.6), 10);
    dropPickup("bomb", W * rand(0.25, 0.75), H * rand(0.4, 0.65), 1);
    ringFx(W / 2, H * 0.45, "rgba(255,210,62,.95)");
  }
}

// ---------- combat ----------
function damageMonster(m, kind, fromX, fromY, dmgScale) {
  if (m.dead || m.dying > 0) return;
  var skill =
    kind === "bomb"
      ? { dmgMin: BALANCE.bombDamage, dmgMax: BALANCE.bombDamage, knock: 520 }
      : kind === "basic"
        ? jobBalance().basic
        : kind === "job"
          ? jobBalance().skill
          : SKILLS[kind];
  var crit = kind !== "bomb" && Math.random() < mods.critChance;
  var dmg = Math.round(
    rand(skill.dmgMin, skill.dmgMax) *
      (1 + (level - 1) * BALANCE.levelDamageStep) *
      (transformed ? TRANSFORM_DMG_MUL : 1) *
      mods.dmgMul *
      permDmgMul() *
      (mods.skillMul[kind] || 1) *
      (kind === "basic" ? mods.job.dmgMul : 1) *
      (dmgScale || 1) *
      (crit ? 1.8 * (mods.critDmgMul || 1) : 1),
  );
  m.hp -= dmg;
  m.hitT = 0.42;
  var def = monDef(m);
  if (m.isBoss) m.stun = Math.max(m.stun, 0.1);
  else
    m.stun = Math.max(
      m.stun,
      (kind === "spin" ? 0.65 : kind === "kick" ? 0.5 : 0.34) * def.stunMul,
    );
  // hitting a spitter mid-puff interrupts the spit (before the blob leaves)
  if (m.type === "spit" && m.spitT > 0 && !m.spitFired) {
    m.spitT = 0;
    m.spitCd = Math.max(m.spitCd, 1.3);
  }
  // same for the queen mid-puff: the spread is cancelled, briefly delayed
  if (m.bossKind === "queen" && m.mode === "throw" && !m.throwFired) {
    m.mode = "chase";
    m.modeT = 0;
    m.throwCd = Math.max(m.throwCd, 1.6);
  }
  var dx = m.x - fromX,
    dy = monCenterY(m) - fromY;
  var len = Math.sqrt(dx * dx + dy * dy) || 1;
  var knockScale = def.knockMul; // boss and tank barely budge, fast jelly flies
  var knockPow = skill.knock * (kind === "basic" ? mods.job.knockMul : 1);
  m.kx += (dx / len) * knockPow * knockScale;
  m.ky += (dy / len) * knockPow * 0.7 * knockScale;
  if (m.isBoss) updateBossBar();
  m.face = hero.x >= m.x ? 1 : -1;
  hitFx(kind, m.x, monCenterY(m));
  // 기본 공격 소리는 직업별 발동/폭발 소리가 대신한다 (겹쳐 시끄럽지 않게)
  if (m.hp > 0 && kind !== "bomb" && kind !== "basic")
    playSfx(kind === "spin" ? "spinHit" : kind + "Hit");
  addFloater(
    crit ? dmg + "!" : String(dmg),
    m.x + rand(-8, 8),
    monCenterY(m) - 34 * SF,
    crit ? 40 : 30,
    crit ? "#ffd23e" : skillColor(kind),
  );
  if (!reduced)
    shake = Math.max(
      shake,
      kind === "ult"
        ? currentJob === "mage"
          ? 7
          : 9
        : kind === "spin"
          ? currentJob === "mage"
            ? 8
            : 10
          : kind === "kick"
            ? 5
            : kind === "job"
              ? 4.5
              : kind === "basic"
                ? 2.5
                : 3,
    );
  if (
    !reduced &&
    currentJob !== "mage" &&
    (kind === "spin" || kind === "ult") &&
    (m.isBoss || m.type === "tank" || m.type === "ugg") &&
    hitStop <= 0
  ) {
    hitStop = Math.max(hitStop, 0.04); // 큰 적을 때릴 때 묵직하게 멈칫
  }
  if (m.hp <= 0) killMonster(m);
}
