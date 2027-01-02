// ============================================================
// src/ui/screens.js
// 결과·인트로·닉네임·로그인·도움말·랭킹·상점·마이페이지 화면.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
function showResult() {
  saveGrowthFromRun();
  state = "over";
  var earned = Math.floor(runCoins);
  // 코인은 벌 때마다 이미 적립됐고, 여기서는 남은 몫만 마저 적립한다.
  // 결과 화면을 다시 열어도 bankRunCoins가 중복 적립을 막는다.
  var total = bankRunCoins();

  var isClear = (endReason === "clear");
  var isEndless = endless; // 무한 도전 중에 죽은 경우

  // 키커/타이틀/리드
  if (isClear && !isEndless) {
    document.getElementById("resultKicker").textContent = "DUNGEON CLEAR";
    document.getElementById("resultTitle").innerHTML =
      dungeonDef().name + ' <span class="hl">클리어!</span>';
    document.getElementById("resultLede").textContent =
      "보스를 처치했어! 클리어 보너스 +" + BALANCE.clearCoinBonus + " 코인 포함.";
  } else if (isEndless) {
    document.getElementById("resultKicker").textContent = "무한 도전 종료";
    document.getElementById("resultTitle").innerHTML =
      '무한 도전 <span class="hl">Lv.' + level + "</span>까지!";
    document.getElementById("resultLede").textContent =
      "무한 도전에서 " + fmtTime(elapsed) + " 버텼어!";
  } else {
    document.getElementById("resultKicker").textContent = "GAME OVER";
    document.getElementById("resultTitle").innerHTML = '아쉽게 <span class="hl">패배</span>';
    document.getElementById("resultLede").textContent =
      endReason === "time"
        ? "시간 안에 보스를 못 잡았어. 강화 카드를 공격 쪽으로 골라봐."
        : endReason === "return"
          ? "귀환했어. 다음엔 꼭 클리어해봐!"
          : currentDungeon === "shoe"
            ? "슬리퍼들한테 둘러싸였어. 강화 카드를 다르게 골라봐."
            : "젤리한테 둘러싸였어. 강화 카드를 다르게 골라봐.";
  }

  document.getElementById("resultTime").textContent = fmtTime(elapsed);
  document.getElementById("resultKills").textContent = String(kills);
  document.getElementById("resultLevel").textContent = "Lv." + level;
  document.getElementById("resultCoins").textContent = String(earned);
  document.getElementById("resultTotalCoins").textContent = String(total);
  document.getElementById("resultJob").textContent =
    dungeonDef().name + " · " + jobDef().name + " · " + jobDef().weapon + " · " + equippedShoeName();
  document.getElementById("resultJobDot").style.background = jobDef().color;
  renderResultRecords(commitRunRecords(), isClear && !isEndless);
  refreshTotalCoins();
  renderStartRecords();

  // 버튼 표시 제어
  var nextDunBtn = document.getElementById("resultNextDunBtn");
  var endlessBtn = document.getElementById("resultEndlessBtn");
  var retryBtn = document.getElementById("resultRetryBtn");

  // 다음 던전 버튼: 클리어했고 다음 던전이 있을 때만
  if (nextDunBtn) {
    var nextId = nextDungeonId(currentDungeon);
    var showNext = isClear && !isEndless && nextId && isDungeonUnlocked(nextId);
    nextDunBtn.classList.toggle("hidden", !showNext);
    if (showNext && nextId) {
      nextDunBtn.textContent = DUNGEONS[nextId].name + " 도전하기";
      nextDunBtn.setAttribute("data-next-dungeon", nextId);
    }
  }
  // 무한 도전 버튼: 클리어했고 무한 구간 아닐 때만
  if (endlessBtn) {
    endlessBtn.classList.toggle("hidden", !isClear || isEndless);
  }
  // 다시 하기 버튼: 항상 보임
  if (retryBtn) {
    retryBtn.classList.toggle("hidden", false);
  }

  overOverlay.classList.remove("hidden");
}
function openJobSelect() {
  ensureAudio();
  playSfx("blip");
  startOverlay.classList.add("hidden");
  dungeonOverlay.classList.add("hidden");
  overOverlay.classList.add("hidden");
  jobOverlay.classList.remove("hidden");
}
function openDungeonSelect() {
  ensureAudio();
  playSfx("blip");
  startOverlay.classList.add("hidden");
  overOverlay.classList.add("hidden");
  jobOverlay.classList.add("hidden");
  dungeonOverlay.classList.remove("hidden");
  renderDungeonCards();
  // 보스를 잡아 새로 열린 던전이 있으면 여기서 자물쇠가 풀리는 연출을 보여준다
  var pending = progressState.pendingUnlock;
  if (pending && isDungeonUnlocked(pending)) {
    renderDungeonCards(pending);
    playSfx("levelUp", 0.15);
    if (dungeonUnlockTimer) clearTimeout(dungeonUnlockTimer);
    dungeonUnlockTimer = setTimeout(
      function () {
        dungeonUnlockTimer = null;
        markPendingUnlockSeen(pending);
        applyDungeon(pending, true); // 새로 열린 던전을 바로 골라준다
        var msg = document.getElementById("dungeonLockMsg");
        if (msg)
          msg.textContent =
            DUNGEONS[pending].name + " 던전이 열렸어! 바로 시작할 수 있어.";
      },
      reduced ? 120 : 1500,
    );
  }
}
// 타이틀 화면에서 '게스트로 시작하기'를 누르면 캐릭터 고르는 메인으로.
// 타이틀은 처음 들어올 때만 보이고, 게임 뒤 메인으로 돌아올 때는
// 캐릭터 선택 화면이 바로 나온다.
function enterMainFromTitle() {
  ensureAudio();
  playSfx("blip");
  titleOverlay.classList.add("hidden");
  startOverlay.classList.remove("hidden");
}
// 닉네임은 인트로에 입력란을 두지 않고, 게스트/로그인 버튼을 누르면
// 뜨는 팝업에서 정한 뒤 들어간다 (랭킹 화면에는 입력란이 없다).
// 게스트는 규칙 검사와 중복 확인을 통과해야 하고, 로그인은 규칙
// 검사만 하고 기기에 저장해 둔다. 중복 확인은 로그인 뒤 기록이
// 합쳐질 때 이뤄져서, 내 계정 이름을 새 기기에서 다시 적어도
// 막히지 않는다.
var titleStartBtn = document.getElementById("titleStartBtn");
var titleLoginBtn = document.getElementById("titleLoginBtn");
var loginOverlay = document.getElementById("loginOverlay");
var loginNotice = document.getElementById("loginNotice");
var nickPopup = document.getElementById("nickPopup");
var nickInput = document.getElementById("nickPopupInput");
var nickConfirmBtn = document.getElementById("nickPopupConfirmBtn");
var nickCancelBtn = document.getElementById("nickPopupCancelBtn");
var nickMode = "guest"; // "guest" | "login"
var nickReturnToLogin = false; // 로그인 화면에서 열었으면 취소 시 그리로
var nickReturnFocus = null;
var nickBusy = false;
function setNickMsg(text, kind) {
  var msg = document.getElementById("nickPopupMsg");
  msg.textContent = text || "";
  msg.className = "nick-popup-msg" + (kind ? " " + kind : "");
  nickInput.classList.toggle("invalid", kind === "error");
}
function openNickPopup(mode, returnToLogin, returnFocus) {
  ensureAudio();
  playSfx("blip");
  nickMode = mode;
  nickReturnToLogin = !!returnToLogin;
  nickReturnFocus = returnFocus || null;
  document.getElementById("nickPopupSub").textContent =
    mode === "login"
      ? "랭킹에 올라갈 이름이야. 로그인하면 계정에 고정돼."
      : mode === "change"
      ? "7일에 한 번 변경할 수 있어. 중복된 닉네임은 쓸 수 없어."
      : "랭킹에 올라갈 이름이야. 정하면 바로 들어갈 수 있어.";
  nickConfirmBtn.textContent =
    mode === "login" ? "로그인하러 가기"
    : mode === "change" ? "변경하기"
    : "시작하기";
  // 저장된 닉네임을 채워준다. 규칙이 생기기 전 이름(ㄴㅇㅇㄷ 등)은
  // 다시 정하게 안내한다.
  var ranking = Ranking.load();
  nickInput.value = ranking.nickname || "";
  if (ranking.nickname && !validNicknameOf(ranking))
    setNickMsg(
      "지금 닉네임은 규칙에 안 맞아서 랭킹에 올릴 수 없어. 새 닉네임으로 바꿔줘.",
      "error",
    );
  else setNickMsg("");
  nickPopup.classList.remove("hidden");
  nickInput.focus();
  var len = nickInput.value.length;
  try {
    nickInput.setSelectionRange(len, len);
  } catch (e) {}
}
function closeNickPopup() {
  nickPopup.classList.add("hidden");
}
function cancelNickPopup() {
  if (nickBusy) return;
  playSfx("blip");
  closeNickPopup();
  if (nickReturnToLogin) {
    loginOverlay.classList.remove("hidden");
    loginOverlay.scrollTop = 0;
  }
  if (nickReturnFocus) nickReturnFocus.focus();
}
function proceedAfterNickname() {
  closeNickPopup();
  if (nickMode === "login") {
    loginNotice.textContent = "";
    loginOverlay.classList.remove("hidden");
    loginOverlay.scrollTop = 0;
  } else if (nickMode === "change") {
    renderSettingsAccount();
    settingsOverlay.classList.remove("hidden");
    settingsOverlay.scrollTop = 0;
  } else {
    loginOverlay.classList.add("hidden");
    enterMainFromTitle();
  }
}
function setNickBusy(busy) {
  nickBusy = busy;
  nickConfirmBtn.disabled = busy;
  nickCancelBtn.disabled = busy;
  nickInput.disabled = busy;
  nickConfirmBtn.textContent = busy
    ? "확인 중…"
    : nickMode === "login" ? "로그인하러 가기"
    : nickMode === "change" ? "변경하기"
    : "시작하기";
}
function confirmNickname() {
  if (nickBusy) return;
  ensureAudio();
  var raw = nickInput.value.trim();
  if (!raw) {
    setNickMsg("닉네임을 먼저 적어줘. 랭킹에 올라갈 이름이야.", "error");
    nickInput.focus();
    return;
  }
  var checked = NicknameRules.check(raw);
  if (!checked.ok) {
    setNickMsg(checked.msg, "error");
    nickInput.focus();
    return;
  }
  if (checked.name === validNicknameOf(Ranking.load())) {
    setNickMsg("");
    proceedAfterNickname();
    return;
  }
  if (nickMode === "login") {
    Ranking.setNickname(checked.name);
    setNickMsg("");
    proceedAfterNickname();
    return;
  }
  setNickBusy(true);
  CloudSync.registerNickname(checked.name).then(function (res) {
    setNickBusy(false);
    if (res.ok) {
      Ranking.setNickname(checked.name);
      if (nickMode === "change") localStorage.setItem(NICK_CHANGE_KEY, String(Date.now()));
      setNickMsg("");
      CloudSync.push();
      proceedAfterNickname();
      return;
    }
    if (res.code === "duplicate")
      setNickMsg(
        "이미 다른 헌터가 쓰는 닉네임이야. 다른 이름으로 해봐.",
        "error",
      );
    else if (res.code === "invalid")
      setNickMsg(
        res.msg || "그 닉네임은 쓸 수 없어. 다른 이름으로 해봐.",
        "error",
      );
    else
      setNickMsg(
        "닉네임을 등록하지 못했어. 인터넷 연결을 확인하고 다시 눌러봐.",
        "error",
      );
    nickInput.focus();
  });
}
titleStartBtn.addEventListener("click", function () {
  openNickPopup("guest", false, titleStartBtn);
});
document.getElementById("titlePlayBtn").addEventListener("click", function () {
  titleOverlay.classList.add("hidden");
  startOverlay.classList.remove("hidden");
  startOverlay.scrollTop = 0;
});
titleLoginBtn.addEventListener("click", function () {
  openNickPopup("login", false, titleLoginBtn);
});
nickConfirmBtn.addEventListener("click", confirmNickname);
nickCancelBtn.addEventListener("click", cancelNickPopup);
document.getElementById("logoutCancelBtn").addEventListener("click", function () {
  document.getElementById("logoutPopup").classList.add("hidden");
});
document.getElementById("logoutConfirmBtn").addEventListener("click", function () {
  document.getElementById("logoutPopup").classList.add("hidden");
  CloudSync.signOut().then(function () {
    renderSettingsAccount();
    renderStartRecords();
  });
});
nickInput.addEventListener("input", function () {
  setNickMsg("");
});
nickInput.addEventListener("keydown", function (e) {
  if (e.key === "Enter") {
    e.preventDefault();
    confirmNickname();
  } else if (e.key === "Escape") {
    e.preventDefault();
    cancelNickPopup();
  }
});
nickPopup.addEventListener("keydown", function (e) {
  if (e.key === "Escape") {
    e.preventDefault();
    cancelNickPopup();
  }
});
nickPopup.addEventListener("click", function (e) {
  if (e.target === nickPopup) cancelNickPopup(); // 바깥쪽을 누르면 취소
});
document.getElementById("loginBackBtn").addEventListener("click", function () {
  playSfx("blip");
  loginOverlay.classList.add("hidden");
});
function tryLogin(provider, label) {
  playSfx("blip");
  loginNotice.textContent = label + " 로그인으로 이동 중이야…";
  CloudSync.signIn(provider).then(function (result) {
    if (result === "unconfigured") {
      loginNotice.textContent =
        label +
        " 로그인은 아직 준비 중이야. 게스트로 놀아도 랭킹 등록은 할 수 있어!";
    } else if (result === "error") {
      loginNotice.textContent =
        label + " 로그인을 시작하지 못했어. 잠시 뒤 다시 눌러봐.";
    }
  });
}
document.getElementById("loginKakaoBtn").addEventListener("click", function () {
  tryLogin("kakao", "카카오");
});
document
  .getElementById("loginGoogleBtn")
  .addEventListener("click", function () {
    tryLogin("google", "구글");
  });
document.getElementById("loginGuestBtn").addEventListener("click", function () {
  loginOverlay.classList.add("hidden");
  openNickPopup("guest", true, document.getElementById("loginGuestBtn"));
});
// 캐릭터 고르는 화면 왼쪽 위 버튼: 게임 인트로(타이틀)로 돌아간다
document.getElementById("startBackBtn").addEventListener("click", function () {
  playSfx("blip");
  startOverlay.classList.add("hidden");
  titleOverlay.classList.remove("hidden");
});
document
  .getElementById("startBtn")
  .addEventListener("click", openDungeonSelect);
document
  .getElementById("dungeonNextBtn")
  .addEventListener("click", openJobSelect);
document
  .getElementById("dungeonBackBtn")
  .addEventListener("click", function () {
    playSfx("blip");
    dungeonOverlay.classList.add("hidden");
    renderStartRecords();
    startOverlay.classList.remove("hidden");
  });
document.getElementById("dexBtn").addEventListener("click", function () {
  ensureAudio();
  playSfx("blip");
  dexOverlay.classList.remove("hidden");
  dexOverlay.scrollTop = 0;
});
document.getElementById("dexBackBtn").addEventListener("click", function () {
  playSfx("blip");
  dexOverlay.classList.add("hidden");
});
// 도감 탭: 몬스터 / 스킬 / 카드 전환
var dexTabs = [
  {
    tab: document.getElementById("dexTabMonster"),
    pane: document.getElementById("dexPaneMonster"),
  },
  {
    tab: document.getElementById("dexTabSkill"),
    pane: document.getElementById("dexPaneSkill"),
  },
  {
    tab: document.getElementById("dexTabCard"),
    pane: document.getElementById("dexPaneCard"),
  },
];
dexTabs.forEach(function (entry) {
  entry.tab.addEventListener("click", function () {
    playSfx("blip");
    dexTabs.forEach(function (other) {
      var on = other === entry;
      other.tab.setAttribute("aria-selected", on ? "true" : "false");
      other.pane.hidden = !on;
    });
    dexOverlay.scrollTop = 0;
  });
});
var helpOverlay = document.getElementById("helpOverlay");
function openHelp() {
  ensureAudio();
  playSfx("blip");
  helpOverlay.classList.remove("hidden");
  helpOverlay.scrollTop = 0;
}
document.getElementById("helpBtn").addEventListener("click", openHelp);
document.getElementById("mainHelpBtn").addEventListener("click", openHelp);
document.getElementById("helpBackBtn").addEventListener("click", function () {
  playSfx("blip");
  helpOverlay.classList.add("hidden");
});
var settingsOverlay = document.getElementById("settingsOverlay");
var termsOverlay = document.getElementById("termsOverlay");
var privacyOverlay = document.getElementById("privacyOverlay");
var contactOverlay = document.getElementById("contactOverlay");
var dataOverlay = document.getElementById("dataOverlay");
var NICK_CHANGE_KEY = "SH_NICK_CHANGED_AT";
var NICK_CHANGE_DAYS = 7;

function nickChangeCooldownLeft() {
  var last = Number(localStorage.getItem(NICK_CHANGE_KEY) || 0);
  if (!last) return 0;
  var diff = Date.now() - last;
  var days = NICK_CHANGE_DAYS * 24 * 60 * 60 * 1000;
  return Math.max(0, Math.ceil((days - diff) / (24 * 60 * 60 * 1000)));
}

function renderSettingsAccount() {
  var el = document.getElementById("settingsAccountInfo");
  if (!el) return;
  var email = CloudSync.getEmail();
  var provider = CloudSync.getProvider();
  var providerLabel = provider === "google" ? "Google" : provider === "kakao" ? "Kakao" : "";

  if (CloudSync.isLoggedIn()) {
    var logoHtml = loginProviderBadge();
    el.innerHTML =
      '<div class="sa-row">'
      + '<div class="sa-left">'
      + logoHtml
      + '<div class="sa-info">'
      + '<span class="sa-email">' + (email || "연동된 계정") + '</span>'
      + '<span class="sa-status">' + providerLabel + '로 연동완료</span>'
      + '</div>'
      + '</div>'
      + '<button type="button" class="sa-logout-btn" id="settingsLogoutBtn">로그아웃</button>'
      + '</div>';
    document.getElementById("settingsLogoutBtn").addEventListener("click", function () {
      document.getElementById("logoutPopup").classList.remove("hidden");
    });
  } else if (CloudSync.isGuest()) {
    el.innerHTML =
      '<div class="sa-row">'
      + '<div class="sa-info">'
      + '<span class="sa-email">게스트로 플레이중</span>'
      + '<span class="sa-status">로그인하면 기록을 계정에 보관할 수 있어</span>'
      + '</div>'
      + '</div>';
  } else {
    el.innerHTML =
      '<div class="sa-row">'
      + '<span class="sa-status">로그인 정보 없음</span>'
      + '</div>';
  }
}

document.getElementById("settingsBtn").addEventListener("click", function () {
  ensureAudio();
  playSfx("blip");
  updateSoundBtn();
  renderSettingsAccount();
  settingsOverlay.classList.remove("hidden");
  settingsOverlay.scrollTop = 0;
});
document
  .getElementById("settingsBackBtn")
  .addEventListener("click", function () {
    playSfx("blip");
    settingsOverlay.classList.add("hidden");
  });
document.getElementById("setBgmBtn").addEventListener("click", toggleBgm);
document.getElementById("setSfxBtn").addEventListener("click", toggleSfx);
document.getElementById("changeNickBtn").addEventListener("click", function () {
  var left = nickChangeCooldownLeft();
  if (left > 0) {
    alert("닉네임은 7일에 한 번 변경할 수 있어.\n변경 가능일까지 " + left + "일 남았어.");
    return;
  }
  settingsOverlay.classList.add("hidden");
  openNickPopup("change", false, document.getElementById("changeNickBtn"));
});
document.getElementById("termsBtn").addEventListener("click", function () {
  playSfx("blip");
  termsOverlay.classList.remove("hidden");
  termsOverlay.scrollTop = 0;
});
document.getElementById("termsBackBtn").addEventListener("click", function () {
  playSfx("blip");
  termsOverlay.classList.add("hidden");
});
document.getElementById("privacyBtn").addEventListener("click", function () {
  playSfx("blip");
  privacyOverlay.classList.remove("hidden");
  privacyOverlay.scrollTop = 0;
});
document
  .getElementById("privacyBackBtn")
  .addEventListener("click", function () {
    playSfx("blip");
    privacyOverlay.classList.add("hidden");
  });
document.getElementById("contactBtn").addEventListener("click", function () {
  playSfx("blip");
  contactOverlay.classList.remove("hidden");
  contactOverlay.scrollTop = 0;
});
document
  .getElementById("contactBackBtn")
  .addEventListener("click", function () {
    playSfx("blip");
    contactOverlay.classList.add("hidden");
  });
document.getElementById("dataBtn").addEventListener("click", function () {
  playSfx("blip");
  dataOverlay.classList.remove("hidden");
  dataOverlay.scrollTop = 0;
});
document.getElementById("dataBackBtn").addEventListener("click", function () {
  playSfx("blip");
  dataOverlay.classList.add("hidden");
});

// ---------- 랭킹 화면 ----------
var rankOverlay = document.getElementById("rankOverlay");
var RANK_SLOTS = 10; // 빈 순위는 10위까지 빈자리 틀로 채운다
var serverRankEntries = null; // 서버 목록 (연결 전/실패 시 null)
var myServerRank = null; // 상위 100명 밖일 때 내 순위
function escHtml(s) {
  return String(s).replace(/[&<>"']/g, function (c) {
    return {
      "&": "&amp;",
      "<": "&lt;",
      ">": "&gt;",
      '"': "&quot;",
      "'": "&#39;",
    }[c];
  });
}
function fmtScore(n) {
  return String(Math.max(0, Math.floor(n) || 0)).replace(
    /\B(?=(\d{3})+(?!\d))/g,
    ",",
  );
}
// entries: [{ nickname, score, level, kills, timeSec, bossKills,
//             dungeon, job, character, isMe, rankLabel? }] 점수 내림차순.
function renderRankingList(entries) {
  var list = document.getElementById("rankList");
  var total = Math.max(RANK_SLOTS, entries.length);
  var html = "";
  for (var i = 0; i < total; i++) {
    var rank = i + 1;
    var e = entries[i];
    var badgeCls = rank <= 3 && !(e && e.rankLabel) ? " r" + rank : "";
    if (!e) {
      html +=
        '<li class="rank-row empty">' +
        '<span class="rank-badge' +
        badgeCls +
        '">' +
        rank +
        "</span>" +
        '<span class="rank-avatar empty" aria-hidden="true">?</span>' +
        '<span class="rank-main"><span class="rank-name">빈자리</span></span>' +
        '<span class="rank-score"><span class="score-num">—</span></span>' +
        "</li>";
      continue;
    }
    var where = [e.dungeon, e.job].filter(Boolean).join(" · ");
    var charId = CHARACTERS[e.character] ? e.character : "brown";
    html +=
      '<li class="rank-row' +
      (e.isMe ? " me" : "") +
      '">' +
      '<span class="rank-badge' +
      badgeCls +
      '">' +
      escHtml(e.rankLabel || rank) +
      "</span>" +
      '<span class="rank-avatar" data-char="' +
      charId +
      '">' +
      '<img src="assets/rank-face-' +
      charId +
      '.webp" alt="" /></span>' +
      '<span class="rank-main">' +
      '<span class="rank-name"><span class="nick">' +
      escHtml(e.nickname || "나") +
      "</span>" +
      (e.isMe ? '<span class="rank-me-badge">나</span>' : "") +
      (e.legacy ? '<span class="rank-legacy-badge">이전 기록</span>' : "") +
      "</span>" +
      '<span class="rank-meta"><b>Lv.' +
      e.level +
      "</b> · 처치 <b>" +
      fmtScore(e.kills) +
      "</b> · 생존 <b>" +
      fmtTime(e.timeSec) +
      "</b> · 보스 <b>" +
      e.bossKills +
      "회</b>" +
      (where ? " · " + escHtml(where) : "") +
      (e.legacy ? " · 항목별 최고기록 합산" : "") +
      "</span></span>" +
      '<span class="rank-score"><span class="score-num">' +
      fmtScore(e.score) +
      "점</span>" +
      '<span class="score-cap">종합 점수</span></span>' +
      "</li>";
  }
  list.innerHTML = html;
  document
    .getElementById("rankEmptyMsg")
    .classList.toggle("hidden", entries.length > 0);
}
function myLocalEntry(ranking) {
  if (!ranking.best) return null;
  var e = ranking.best;
  return {
    nickname: validNicknameOf(ranking) || "나",
    score: e.score,
    level: e.level,
    kills: e.kills,
    timeSec: e.timeSec,
    bossKills: e.bossKills,
    dungeon: e.dungeon,
    job: e.job,
    character: e.character || currentChar,
    legacy: !!e.legacy,
    isMe: true,
  };
}
// 서버 목록에 내 기록을 합친다. 서버에 내 행이 이미 있으면 그 행을
// 쓰되, 방금 세운 최고 기록이 더 높으면 그걸로 보여준다. 아직 서버에
// 없으면(미등록·오프라인) 점수 위치에 끼워서 보여준다.
function mergedRankingEntries(ranking) {
  var mine = myLocalEntry(ranking);
  if (!serverRankEntries) return mine ? [mine] : [];
  var entries = serverRankEntries.slice();
  var myIdx = -1;
  entries.forEach(function (e, i) {
    if (e.isMe) myIdx = i;
  });
  if (myIdx >= 0) {
    if (mine && mine.score > entries[myIdx].score) {
      entries[myIdx] = mine;
      entries.sort(function (a, b) {
        return b.score - a.score;
      });
    } else if (mine) {
      entries[myIdx].nickname = mine.nickname; // 닉네임 바꾼 직후 반영
    }
    return entries;
  }
  if (!mine) return entries;
  var pos = entries.length;
  for (var i = 0; i < entries.length; i++) {
    if (mine.score > entries[i].score) {
      pos = i;
      break;
    }
  }
  if (pos < entries.length || entries.length < 100) {
    entries.splice(pos, 0, mine);
  } else {
    mine.rankLabel = myServerRank ? String(myServerRank) : "—";
    entries.push(mine);
  }
  return entries;
}
// 닉네임 입력은 시작 버튼 팝업에서만 한다. 여기서는 내 이름과 상태만 보여준다.
function renderRanking() {
  var ranking = Ranking.load();
  var registered = validNicknameOf(ranking);
  document.getElementById("rankMyNickName").textContent =
    registered || "아직 없어";
  var status = document.getElementById("rankNickStatus");
  if (!registered) {
    status.textContent = ranking.nickname
      ? "지금 닉네임은 규칙에 안 맞아서 랭킹에 올릴 수 없어. 인트로에서 시작 버튼을 눌러 새 닉네임으로 바꿔줘."
      : "인트로에서 시작 버튼을 눌러 닉네임을 정하면 이 기록이 랭킹에 올라가.";
  } else if (!CloudSync.configured()) {
    status.textContent =
      "서버 연결 전이라 지금은 이 기기에만 저장돼. 연결되면 게스트도 이 닉네임으로 바로 등록돼.";
  } else if (CloudSync.isLoggedIn()) {
    status.textContent =
      "로그인 계정에 닉네임이 고정돼 있어. 다른 기기에서도 같은 이름으로 올라가.";
  } else {
    status.textContent =
      "게스트로 등록된 닉네임이야. 로그인하면 다른 기기에서도 이 이름을 그대로 쓸 수 있어.";
  }
  renderRankingList(mergedRankingEntries(ranking));
}
function refreshServerRanking() {
  if (!CloudSync.configured()) return;
  CloudSync.fetchRanking().then(function (entries) {
    if (!entries) return;
    serverRankEntries = entries;
    var mine = myLocalEntry(Ranking.load());
    var inList = entries.some(function (e) {
      return e.isMe;
    });
    if (
      mine &&
      !inList &&
      entries.length >= 100 &&
      mine.score <= entries[entries.length - 1].score
    ) {
      CloudSync.fetchMyRank(mine.score).then(function (rank) {
        myServerRank = rank;
        if (!rankOverlay.classList.contains("hidden")) renderRanking();
      });
    }
    if (!rankOverlay.classList.contains("hidden")) renderRanking();
  });
}
function openRanking() {
  ensureAudio();
  playSfx("blip");
  var ranking = Ranking.load();
  renderRanking();
  rankOverlay.classList.remove("hidden");
  document.getElementById("rankScroll").scrollTop = 0;
  // 등록된 닉네임이 있으면 최신 최고 기록을 먼저 올리고 목록을 받는다
  if (CloudSync.configured() && validNicknameOf(ranking))
    CloudSync.push().then(refreshServerRanking);
  else refreshServerRanking();
}
document.getElementById("rankBtn").addEventListener("click", openRanking);
document.getElementById("rankBackBtn").addEventListener("click", function () {
  playSfx("blip");
  rankOverlay.classList.add("hidden");
  renderStartRecords();
});
// 서버에 올리다 중복이 걸리면(로그인 뒤 합쳐진 경우 등) 닉네임을
// 정하는 팝업으로 안내한다.
document.addEventListener("ranking-duplicate", function () {
  var text =
    "이미 다른 헌터가 쓰는 닉네임이라 서버에 올리지 못했어. 인트로에서 시작 버튼을 눌러 닉네임을 바꿔줘.";
  if (!rankOverlay.classList.contains("hidden"))
    document.getElementById("rankNickStatus").textContent = text;
  if (!nickPopup.classList.contains("hidden")) setNickMsg(text, "error");
});

// ---------- 코인 상점 + 마이페이지 ----------
var shopOverlay = document.getElementById("shopOverlay");
var myOverlay = document.getElementById("myOverlay");
var CHAR_NAMES = {
  brown: "갈색 단발",
  silver: "은발 포니테일",
  boy: "남색 머리",
  blonde: "금발 롱헤어",
};
function shapeSvg(shape, color, cls) {
  var inner;
  if (shape === "heart") {
    inner =
      '<path d="M24 42 C10 31 5 23 5 15.5 C5 8.5 10 4 16 4 C20 4 23 6.5 24 9.5 C25 6.5 28 4 32 4 C38 4 43 8.5 43 15.5 C43 23 38 31 24 42 Z" fill="' +
      color +
      '" stroke="#1b1b18" stroke-width="3" stroke-linejoin="round"/>';
  } else if (shape === "crown") {
    inner =
      '<path d="M6 36 L9 14 L18 24 L24 9 L30 24 L39 14 L42 36 Z" fill="' +
      color +
      '" stroke="#1b1b18" stroke-width="3" stroke-linejoin="round"/><circle cx="24" cy="29" r="4" fill="#ff4d6d" stroke="#1b1b18" stroke-width="2"/>';
  } else if (shape === "jelly") {
    inner =
      '<path d="M8 38 Q6 12 24 8 Q42 12 40 38 Q33 32 24 38 Q15 32 8 38 Z" fill="' +
      color +
      '" stroke="#1b1b18" stroke-width="3" stroke-linejoin="round"/><circle cx="18" cy="24" r="2.6" fill="#1b1b18"/><circle cx="30" cy="24" r="2.6" fill="#1b1b18"/><circle cx="15" cy="16" r="3.4" fill="rgba(255,255,255,.85)"/>';
  } else {
    inner =
      '<path d="M24 3 L29.5 17.5 L45 18.5 L33 28.5 L37 43.5 L24 35 L11 43.5 L15 28.5 L3 18.5 L18.5 17.5 Z" fill="' +
      color +
      '" stroke="#1b1b18" stroke-width="3" stroke-linejoin="round"/>';
  }
  return (
    '<svg class="' +
    (cls || "") +
    '" viewBox="0 0 48 48" aria-hidden="true">' +
    inner +
    "</svg>"
  );
}
function pipsHtml(stage, max) {
  var out = '<span class="upg-pips" aria-hidden="true">';
  for (var i = 0; i < max; i++)
    out += '<i class="' + (i < stage ? "on" : "") + '"></i>';
  return out + "</span>";
}
// 장착 미리보기: 장착한 신발 그림(기본 슬리퍼 포함) + 지비츠 그림
function equippedPreviewHtml() {
  var shoe = equippedCosmetic("shoe");
  var jibbit = equippedCosmetic("jibbit");
  var base = shoe
    ? shoe.icon || shoe.img
    : "assets/slipper-design/icon-basic.webp";
  return (
    '<img src="' +
    base +
    '" alt="" />' +
    (jibbit ? '<img class="jibbit-ov" src="' + jibbit.img + '" alt="" />' : "")
  );
}
function equippedShoeName() {
  var shoe = equippedCosmetic("shoe");
  return shoe ? shoe.name : "기본 슬리퍼";
}
function equippedName(slot) {
  var c = equippedCosmetic(slot);
  return c ? c.name : "없음";
}
function spendCoins(price) {
  var balance = loadTotalCoins();
  if (balance < price) return false;
  saveTotalCoins(balance - price);
  refreshTotalCoins();
  return true;
}
function afterShopChange() {
  saveShopState();
  refreshTotalCoins();
  if (state === "ready") resetGame(); // 체력 강화 하트 수 등 미리 반영
}
// 꾸미기 구매/장착/해제. 결과 메시지를 돌려준다 (상점 화면 + 테스트 훅 공용).
function buyOrEquipCosmetic(id) {
  var def = cosmeticById(id);
  if (!def) return { ok: false, msg: "없는 상품이야." };
  if (!shopState.owned[id]) {
    if (!spendCoins(def.price)) {
      return {
        ok: false,
        msg:
          "코인이 부족해! " +
          def.name +
          "은(는) " +
          def.price +
          "코인이 필요해.",
      };
    }
    shopState.owned[id] = true;
    shopState.equipped[def.slot] = id; // 사면 바로 장착
    if (def.slot === "shoe") syncCurrentSlipper();
    afterShopChange();
    playSfx("coinPickup");
    playSfx("selectJob", 0.08);
    return { ok: true, msg: def.name + " 구매하고 장착했어!" };
  }
  if (shopState.equipped[def.slot] === id) {
    if (def.slot === "shoe") {
      if (id === BASIC_SHOE_ID) {
        return {
          ok: true,
          msg: "기본 슬리퍼는 처음부터 장착된 기본 신발이야!",
        };
      }
      shopState.equipped.shoe = BASIC_SHOE_ID;
      syncCurrentSlipper();
      afterShopChange();
      playSfx("blip");
      return {
        ok: true,
        msg: def.name + " 장착을 해제하고 기본 슬리퍼로 돌아갔어.",
      };
    }
    shopState.equipped[def.slot] = null;
    afterShopChange();
    playSfx("blip");
    return { ok: true, msg: def.name + " 장착을 해제했어." };
  }
  shopState.equipped[def.slot] = id;
  if (def.slot === "shoe") syncCurrentSlipper();
  afterShopChange();
  playSfx("selectJob");
  return { ok: true, msg: def.name + " 장착했어!" };
}
function buyPermUpgrade(id) {
  var def = permUpgradeById(id);
  if (!def) return { ok: false, msg: "없는 강화야." };
  var price = permUpgradePrice(def);
  if (price === null)
    return { ok: false, msg: def.name + "은(는) 이미 최대 단계야!" };
  if (!spendCoins(price)) {
    return {
      ok: false,
      msg:
        "코인이 부족해! " +
        def.name +
        " 다음 단계는 " +
        price +
        "코인이 필요해.",
    };
  }
  shopState.upgrades[id] = permStage(id) + 1;
  afterShopChange();
  playSfx("coinPickup");
  playSfx("levelUp", 0.08);
  return {
    ok: true,
    msg:
      def.name +
      " " +
      permStage(id) +
      "단계! 이제 " +
      def.effect(permStage(id)) +
      " 적용돼.",
  };
}
function cosmeticCardHtml(def, balance) {
  var owned = !!shopState.owned[def.id];
  var equipped = shopState.equipped[def.slot] === def.id;
  var afford = balance >= def.price;
  var preview;
  if (def.slot === "footprint") {
    preview =
      shapeSvg(def.shape, def.color, "pv-foot a") +
      shapeSvg(def.shape, def.color, "pv-foot b");
  } else {
    preview =
      "<img" +
      (def.slot === "jibbit" ? ' class="pv-jibbit-item"' : "") +
      ' src="' +
      (def.icon || def.img) +
      '" alt="" />';
  }
  var btn;
  if (equipped && def.free) {
    btn =
      '<button type="button" class="shop-buy equipped" data-cosmetic="' +
      def.id +
      '" aria-label="' +
      def.name +
      ' 장착 중, 기본 신발">장착 중 ✓ · 기본 신발</button>';
  } else if (equipped) {
    btn =
      '<button type="button" class="shop-buy equipped" data-cosmetic="' +
      def.id +
      '" aria-label="' +
      def.name +
      ' 장착 중, 눌러서 해제">장착 중 ✓ · 해제하기</button>';
  } else if (owned) {
    btn =
      '<button type="button" class="shop-buy owned" data-cosmetic="' +
      def.id +
      '" aria-label="' +
      def.name +
      ' 장착하기">장착하기</button>';
  } else if (afford) {
    btn =
      '<button type="button" class="shop-buy" data-cosmetic="' +
      def.id +
      '" aria-label="' +
      def.name +
      " " +
      def.price +
      '코인에 구매하기">' +
      def.price +
      "코인 · 구매하기</button>";
  } else {
    btn =
      '<button type="button" class="shop-buy" data-cosmetic="' +
      def.id +
      '" disabled' +
      ' aria-label="' +
      def.name +
      " 코인 부족, " +
      def.price +
      '코인 필요">코인 부족 · ' +
      def.price +
      "코인</button>";
  }
  return (
    '<div class="shop-card' +
    (equipped ? " equipped" : "") +
    '">' +
    '<div class="shop-preview">' +
    preview +
    "</div>" +
    '<span class="shop-name">' +
    def.name +
    "</span>" +
    '<span class="shop-desc">' +
    def.desc +
    "</span>" +
    btn +
    "</div>"
  );
}
function renderShop(msg) {
  var balance = loadTotalCoins();
  document.getElementById("shopCoins").textContent = String(balance);
  if (msg !== undefined) document.getElementById("shopMsg").textContent = msg;
  document.getElementById("shopEquipStrip").innerHTML =
    '<span class="equip-preview">' +
    equippedPreviewHtml() +
    '</span><span class="equip-text">지금 장착 · <b>' +
    equippedShoeName() +
    "</b><br />지비츠 <b>" +
    equippedName("jibbit") +
    "</b> · 발자국 <b>" +
    equippedName("footprint") +
    "</b></span>";
  document.getElementById("shopUpgrades").innerHTML = PERM_UPGRADES.map(
    function (def) {
      var stage = permStage(def.id);
      var price = permUpgradePrice(def);
      var btn;
      if (price === null) {
        btn =
          '<button type="button" class="shop-buy upg-buy equipped" disabled>최대 단계!</button>';
      } else if (balance >= price) {
        btn =
          '<button type="button" class="shop-buy upg-buy" data-upgrade="' +
          def.id +
          '" aria-label="' +
          def.name +
          " " +
          (stage + 1) +
          "단계 " +
          price +
          '코인에 구매하기">' +
          price +
          "코인<br />강화하기</button>";
      } else {
        btn =
          '<button type="button" class="shop-buy upg-buy" data-upgrade="' +
          def.id +
          '" disabled' +
          ' aria-label="' +
          def.name +
          " 코인 부족, " +
          price +
          '코인 필요">코인 부족<br />' +
          price +
          "코인</button>";
      }
      return (
        '<div class="upg-row"><span class="upg-icon" style="background:' +
        def.color +
        '">' +
        def.icon +
        '</span><span class="upg-main"><span class="upg-name">' +
        def.name +
        '<span class="upg-stage">' +
        stage +
        " / " +
        def.max +
        "단계</span></span>" +
        '<span class="upg-effect">지금 ' +
        def.effect(stage) +
        (price === null ? "" : " · 다음 단계 " + def.per) +
        "</span>" +
        pipsHtml(stage, def.max) +
        "</span>" +
        btn +
        "</div>"
      );
    },
  ).join("");
  var grids = {
    jibbit: "shopJibbit",
    basic: "shopBasicShoes",
    clog: "shopClogs",
    fancy: "shopFancyShoes",
    footprint: "shopFootprints",
  };
  Object.keys(grids).forEach(function (group) {
    document.getElementById(grids[group]).innerHTML = COSMETICS.filter(
      function (c) {
        return c.group === group;
      },
    )
      .map(function (c) {
        return cosmeticCardHtml(c, balance);
      })
      .join("");
  });
}
function loginProviderBadge() {
  if (CloudSync.isLoggedIn()) {
    var provider = CloudSync.getProvider();
    if (provider === "google") {
      return '<span class="login-badge login-badge-google" title="구글 로그인">'
        + '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9 3.2l6.7-6.7C35.8 2.4 30.3 0 24 0 14.7 0 6.7 5.5 2.7 13.6l7.8 6C12.4 13.3 17.8 9.5 24 9.5z"/><path fill="#4285F4" d="M46.5 24.5c0-1.6-.1-3.1-.4-4.5H24v8.5h12.7c-.6 3-2.3 5.5-4.8 7.2l7.5 5.8C43.6 37.4 46.5 31.4 46.5 24.5z"/><path fill="#FBBC05" d="M10.5 28.4c-.6-1.7-.9-3.5-.9-5.4s.3-3.7.9-5.4l-7.8-6C1 14.6 0 19.2 0 24s1 9.4 2.7 13.4l7.8-6z"/><path fill="#34A853" d="M24 48c6.3 0 11.6-2.1 15.5-5.7l-7.5-5.8c-2.1 1.4-4.8 2.3-8 2.3-6.2 0-11.5-3.8-13.4-9.4l-7.8 6C6.7 42.5 14.7 48 24 48z"/></svg>'
        + '</span>';
    } else if (provider === "kakao") {
      return '<span class="login-badge login-badge-kakao" title="카카오 로그인">'
        + '<svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true"><rect width="48" height="48" rx="24" fill="#FEE500"/><path fill="#3C1E1E" d="M24 10c-8.8 0-16 5.6-16 12.5 0 4.5 2.9 8.4 7.3 10.7l-1.9 6.9 8-5.1c.8.1 1.7.2 2.6.2 8.8 0 16-5.6 16-12.5S32.8 10 24 10z"/></svg>'
        + '</span>';
    }
    return '';
  } else if (CloudSync.isGuest()) {
    return '<span class="login-badge login-badge-guest">· 게스트로 플레이중</span>';
  }
  return '';
}
function renderMyPage() {
  growthState = loadGrowth();
  progressState = loadProgress();
  var nick = CloudSync.getNickname() || CHAR_NAMES[currentChar];
  document.getElementById("myProfile").innerHTML =
    '<img class="sprite my-char-img" src="' +
    CHARACTERS[currentChar].dir +
    '/wave-1.webp" alt="" />' +
    '<div class="my-who"><span class="my-char-name">' +
    nick + " " + loginProviderBadge() +
    "</span>" +
    '<span class="my-job"><span class="job-dot" style="background:' +
    jobDef().color +
    '"></span>' +
    jobDef().name +
    " · " +
    jobDef().weapon +
    " · Lv." +
    growthState.level +
    "</span>" +
    '<div class="my-equip"><span class="my-slip"><span class="slip-wrap">' +
    equippedPreviewHtml() +
    "</span>장착 신발 <b>" +
    equippedShoeName() +
    "</b></span>" +
    "<span>지비츠 <b>" +
    equippedName("jibbit") +
    "</b></span>" +
    "<span>발자국 효과 <b>" +
    equippedName("footprint") +
    "</b></span>" +
    "</div></div>";
  var r = Records.load();
  var expLeft = Math.max(
    0,
    Math.ceil(expNeed(growthState.level) - growthState.exp),
  );
  var unlockedNames = progressState.unlocked
    .map(function (id) {
      return DUNGEONS[id].name;
    })
    .join(" · ");
  document.getElementById("myStats").innerHTML =
    '<div class="my-stat coin" style="grid-column:1/-1"><div class="num"><span class="coin-dot" aria-hidden="true"></span>' +
    loadTotalCoins() +
    '</div><div class="cap">보유 코인</div></div>' +
    '<div class="my-stat"><div class="num">Lv.' +
    growthState.level +
    '</div><div class="cap">현재 레벨 · 다음 판에도 이어짐</div></div>' +
    '<div class="my-stat"><div class="num">' +
    expLeft +
    '</div><div class="cap">다음 레벨까지 EXP</div></div>' +
    '<div class="my-stat" style="grid-column:1/-1"><div class="num">' +
    progressState.unlocked.length +
    " / " +
    DUNGEON_ORDER.length +
    "</div>" +
    '<div class="cap">열린 던전 · ' +
    unlockedNames +
    "</div></div>" +
    '<div class="my-stat"><div class="num">Lv.' +
    Math.max(r.bestLevel, growthState.level) +
    '</div><div class="cap">최고 레벨</div></div>' +
    '<div class="my-stat"><div class="num">' +
    r.bestKills +
    '</div><div class="cap">최다 처치</div></div>' +
    '<div class="my-stat"><div class="num">' +
    fmtTime(r.bestTimeSec) +
    '</div><div class="cap">최장 생존</div></div>' +
    '<div class="my-stat"><div class="num">' +
    r.clears +
    '회</div><div class="cap">클리어 횟수</div></div>';
  // 기본 슬리퍼는 처음부터 가진 기본값이라 수집 현황에서 뺀다
  var ownedList = COSMETICS.filter(function (c) {
    return shopState.owned[c.id] && !c.free;
  });
  var collectTotal = COSMETICS.filter(function (c) {
    return !c.free;
  }).length;
  document.getElementById("myCollectCount").textContent =
    "(" + ownedList.length + " / " + collectTotal + ")";
  document.getElementById("myCollect").innerHTML = ownedList.length
    ? ownedList
        .map(function (c) {
          var eq = shopState.equipped[c.slot] === c.id;
          return (
            '<button type="button" class="collect-chip" data-my-cosmetic="' +
            c.id +
            '" aria-pressed="' +
            (eq ? "true" : "false") +
            '" aria-label="' +
            c.name +
            (eq ? " 장착 중, 눌러서 해제" : " 착용하기") +
            '">' +
            (c.img
              ? '<img src="' + (c.icon || c.img) + '" alt="" />'
              : shapeSvg(c.shape, c.color, "")) +
            c.name +
            (eq ? '<span class="eq">장착 중</span>' : "") +
            "</button>"
          );
        })
        .join("")
    : '<span class="my-empty">아직 산 꾸미기가 없어. 코인 상점에서 골라봐!</span>';
  document.getElementById("myUpgrades").innerHTML = PERM_UPGRADES.map(
    function (def) {
      var stage = permStage(def.id);
      return (
        '<div class="my-upg-row"><span class="upg-icon" style="background:' +
        def.color +
        '">' +
        def.icon +
        '</span><span class="upg-main"><span class="upg-name">' +
        def.name +
        '<span class="upg-stage">' +
        stage +
        " / " +
        def.max +
        "단계</span></span>" +
        '<span class="upg-effect">' +
        def.effect(stage) +
        " 적용 중</span>" +
        pipsHtml(stage, def.max) +
        "</span></div>"
      );
    },
  ).join("");
}
var shopReturn = "main",
  myReturn = "main";
function openShop(from) {
  ensureAudio();
  playSfx("blip");
  shopReturn = from || "main";
  myOverlay.classList.add("hidden");
  renderShop("");
  shopOverlay.classList.remove("hidden");
  document.getElementById("shopScroll").scrollTop = 0;
}
function openMyPage(from) {
  ensureAudio();
  playSfx("blip");
  myReturn = from || "main";
  shopOverlay.classList.add("hidden");
  renderMyPage();
  myOverlay.classList.remove("hidden");
  myOverlay.scrollTop = 0;
}
document.getElementById("shopBtn").addEventListener("click", function () {
  openShop("main");
});
document.getElementById("myBtn").addEventListener("click", function () {
  openMyPage("main");
});
document.getElementById("shopMyBtn").addEventListener("click", function () {
  openMyPage("shop");
});
document.getElementById("myShopBtn").addEventListener("click", function () {
  openShop("my");
});
document.getElementById("shopBackBtn").addEventListener("click", function () {
  playSfx("blip");
  shopOverlay.classList.add("hidden");
  if (shopReturn === "my") {
    renderMyPage();
    myOverlay.classList.remove("hidden");
  } else {
    refreshTotalCoins();
    renderStartRecords();
  }
});
document.getElementById("myBackBtn").addEventListener("click", function () {
  playSfx("blip");
  myOverlay.classList.add("hidden");
  if (myReturn === "shop") {
    renderShop("");
    shopOverlay.classList.remove("hidden");
  } else {
    refreshTotalCoins();
    renderStartRecords();
  }
});
shopOverlay.addEventListener("click", function (e) {
  var cosBtn = e.target.closest ? e.target.closest("[data-cosmetic]") : null;
  var upgBtn = e.target.closest ? e.target.closest("[data-upgrade]") : null;
  if (cosBtn && !cosBtn.disabled) {
    renderShop(buyOrEquipCosmetic(cosBtn.getAttribute("data-cosmetic")).msg);
  } else if (upgBtn && !upgBtn.disabled) {
    renderShop(buyPermUpgrade(upgBtn.getAttribute("data-upgrade")).msg);
  }
});
// 마이페이지 수집 현황 칩: 누르면 바로 착용, 다시 누르면 해제.
// 상점과 같은 buyOrEquipCosmetic을 써서 장착 상태·저장이 그대로 연동된다.
document.getElementById("myCollect").addEventListener("click", function (e) {
  var chip = e.target.closest ? e.target.closest("[data-my-cosmetic]") : null;
  if (!chip) return;
  var collectEl = document.getElementById("myCollect");
  var scrollLeft = collectEl.scrollLeft;
  var id = chip.getAttribute("data-my-cosmetic");
  buyOrEquipCosmetic(id);
  renderMyPage();
  collectEl.scrollLeft = scrollLeft;
  if (e.detail === 0) {
    // 키보드로 눌렀으면 같은 칩에 포커스 유지
    var next = collectEl.querySelector('[data-my-cosmetic="' + id + '"]');
    if (next) next.focus({ preventScroll: true });
  }
});
window.addEventListener("keydown", function (e) {
  if (e.key !== "Escape") return;
  if (!shopOverlay.classList.contains("hidden"))
    document.getElementById("shopBackBtn").click();
  else if (!myOverlay.classList.contains("hidden"))
    document.getElementById("myBackBtn").click();
  else if (!rankOverlay.classList.contains("hidden"))
    document.getElementById("rankBackBtn").click();
  else if (!termsOverlay.classList.contains("hidden"))
    document.getElementById("termsBackBtn").click();
  else if (!privacyOverlay.classList.contains("hidden"))
    document.getElementById("privacyBackBtn").click();
  else if (!contactOverlay.classList.contains("hidden"))
    document.getElementById("contactBackBtn").click();
  else if (!dataOverlay.classList.contains("hidden"))
    document.getElementById("dataBackBtn").click();
  else if (!helpOverlay.classList.contains("hidden"))
    document.getElementById("helpBackBtn").click();
  else if (!settingsOverlay.classList.contains("hidden"))
    document.getElementById("settingsBackBtn").click();
});
// 일시정지: HUD 버튼 -> 계속하기 / 다시 시작 / 메인으로
function pauseGame() {
  if (state !== "playing") return;
  state = "paused";
  document.getElementById("pauseLede").textContent =
    dungeonDef().name + "에서 잠깐 쉬는 중. 준비되면 계속하자!";
  stopBgm();
  playSfx("blip");
  pauseOverlay.classList.remove("hidden");
}
function resumeGame() {
  if (state !== "paused") return;
  state = "playing";
  pauseOverlay.classList.add("hidden");
  playSfx("blip");
  startBgm();
}
pauseBtn.addEventListener("click", pauseGame);
document.getElementById("pauseResumeBtn").addEventListener("click", resumeGame);
document
  .getElementById("pauseRestartBtn")
  .addEventListener("click", function () {
    pauseOverlay.classList.add("hidden");
    startGame();
  });
document.getElementById("pauseMainBtn").addEventListener("click", function () {
  // 귀환: 코인·기록 저장하고 결과 화면으로
  pauseOverlay.classList.add("hidden");
  endReason = "return";
  endRun("return");
});
window.addEventListener("keydown", function (e) {
  if (e.key === "Escape" || e.key === "p" || e.key === "P") {
    if (state === "playing") pauseGame();
    else if (state === "paused") resumeGame();
  }
});
// 던전 선택 (차례로 해금, 선택 기억)
var dungeonCards = Array.prototype.slice.call(
  document.querySelectorAll(".dungeon-card"),
);
var dungeonUnlockTimer = null;
function renderDungeonCards(unlockingId) {
  progressState = loadProgress();
  if (!isDungeonUnlocked(currentDungeon))
    currentDungeon = highestUnlockedDungeon();
  dungeonCards.forEach(function (card) {
    var id = card.getAttribute("data-dungeon");
    if (!card.getAttribute("data-base-label")) {
      card.setAttribute(
        "data-base-label",
        card.getAttribute("aria-label") || DUNGEONS[id].name,
      );
    }
    var unlocked = isDungeonUnlocked(id);
    var unlocking = id === unlockingId && unlocked;
    var on = id === currentDungeon && unlocked && !unlocking;
    card.classList.toggle("locked", !unlocked);
    card.classList.toggle("unlocking", unlocking);
    card.classList.toggle("selected", on);
    card.setAttribute("aria-checked", on ? "true" : "false");
    card.setAttribute("aria-disabled", unlocked ? "false" : "true");
    var lockText = card.querySelector(".lock-text");
    if (lockText) lockText.textContent = unlocking ? "열렸다!" : "잠김";
    if (!unlocked) {
      var prev = previousDungeonId(id);
      card.setAttribute(
        "aria-label",
        DUNGEONS[id].name +
          ", 잠김. " +
          (prev
            ? DUNGEONS[prev].name + " 보스를 잡으면 열려요"
            : "아직 열리지 않았어요"),
      );
    } else if (unlocking) {
      card.setAttribute("aria-label", DUNGEONS[id].name + ", 방금 열렸어요");
    } else {
      card.setAttribute("aria-label", card.getAttribute("data-base-label"));
    }
  });
  var msg = document.getElementById("dungeonLockMsg");
  if (msg && unlockingId) {
    msg.textContent =
      DUNGEONS[unlockingId].name + " 던전 자물쇠가 풀리고 있어!";
  }
}
function applyDungeon(id, save) {
  if (!DUNGEONS[id] || !isDungeonUnlocked(id)) id = highestUnlockedDungeon();
  currentDungeon = id;
  // 어디서든 지금 고른 던전이 보이게 버튼 글자에 이름을 붙인다
  document.getElementById("dungeonNextBtn").textContent =
    DUNGEONS[id].name + " · 직업 고르기";
  document.getElementById("startBtn").textContent =
    "던전 고르기 · " + DUNGEONS[id].name;
  document.getElementById("jobBackBtn").textContent =
    "던전 다시 고르기 · " + DUNGEONS[id].name;
  renderDungeonCards();
  if (save) {
    try {
      window.localStorage.setItem(DUNGEON_STORAGE_KEY, id);
    } catch (err) {
      /* ignore */
    }
  }
}
dungeonCards.forEach(function (card) {
  card.addEventListener("click", function () {
    var id = card.getAttribute("data-dungeon");
    if (!isDungeonUnlocked(id)) {
      var prev = previousDungeonId(id);
      var msg = document.getElementById("dungeonLockMsg");
      if (msg) {
        msg.textContent = prev
          ? DUNGEONS[prev].name +
            " 보스를 잡으면 " +
            DUNGEONS[id].name +
            "이 열려!"
          : "아직 열리지 않은 던전이야.";
      }
      card.classList.remove("locked-shake");
      void card.offsetWidth; // 흔들림 애니메이션 재시작
      card.classList.add("locked-shake");
      playSfx("blip");
      return;
    }
    var lockMsg = document.getElementById("dungeonLockMsg");
    if (lockMsg) lockMsg.textContent = "";
    applyDungeon(id, true);
    playSfx("selectBrown");
  });
});
applyDungeon(currentDungeon, false);
document.getElementById("jobStartBtn").addEventListener("click", startGame);
document
  .getElementById("jobBackBtn")
  .addEventListener("click", openDungeonSelect);
document.getElementById("restartBtn").addEventListener("click", startGame);
// 결과 화면 버튼 핸들러
(function() {
  var retryBtn = document.getElementById("resultRetryBtn");
  if (retryBtn) retryBtn.addEventListener("click", startGame);

  var endlessBtn = document.getElementById("resultEndlessBtn");
  if (endlessBtn) {
    endlessBtn.addEventListener("click", function() {
      endless = true;
      overOverlay.classList.add("hidden");
      state = "playing";
      nextBossAt = elapsed + BALANCE.endlessBossEvery;
      nextEndlessEventAt = elapsed + BALANCE.endlessEventEvery;
      endlessEventCycle = 0;
      startBgm();
    });
  }

  var nextDunBtn = document.getElementById("resultNextDunBtn");
  if (nextDunBtn) {
    nextDunBtn.addEventListener("click", function() {
      var nextId = this.getAttribute("data-next-dungeon");
      if (nextId && isDungeonUnlocked(nextId)) {
        overOverlay.classList.add("hidden");
        applyDungeon(nextId, true);
        openJobSelect();
      }
    });
  }
})();
function goToMain() {
  // stop the run cleanly and return to character select.
  // 도중에 나가도 그 판 기록은 최고기록에 반영한다 (클리어는 이미 셈).
  // 일시정지에서 메인으로 가는 경우(state "paused")도 포함한다.
  if (
    state === "playing" ||
    state === "paused" ||
    state === "levelup" ||
    state === "ending"
  ) {
    commitRunRecords();
  }
  bankRunCoins(); // 자동사냥 중 메인으로 나가도 번 코인은 보유 코인에 남는다
  saveGrowthFromRun();
  playSfx("blip");
  stopBgm();
  state = "ready";
  resetGame();
  overOverlay.classList.add("hidden");
  levelOverlay.classList.add("hidden");
  jobOverlay.classList.add("hidden");
  dexOverlay.classList.add("hidden");
  if (typeof shopOverlay !== "undefined" && shopOverlay)
    shopOverlay.classList.add("hidden");
  if (typeof myOverlay !== "undefined" && myOverlay)
    myOverlay.classList.add("hidden");
  if (typeof rankOverlay !== "undefined" && rankOverlay)
    rankOverlay.classList.add("hidden");
  dungeonOverlay.classList.add("hidden");
  pauseOverlay.classList.add("hidden");
  pauseBtn.classList.add("hidden");
  refreshTotalCoins();
  renderStartRecords();
  startOverlay.classList.remove("hidden");
}
document.getElementById("changeCharBtn").addEventListener("click", goToMain);

// ---------- character select ----------
var charCards = Array.prototype.slice.call(
  document.querySelectorAll(".char-card"),
);
var limeSkillLabel = document.getElementById("limeSkillLabel");
// 4번 방어 버튼 이름·접근성: 직업마다 다르고, 마법사는 캐릭터
// 빛 색(라임빛·민트빛·초록빛·복숭아빛 순간이동)이 앞에 붙는다.
function updateDefenseButton() {
  if (limeSkillLabel) limeSkillLabel.textContent = jobDef().defenseLabel;
  if (skillBtns.lime) {
    skillBtns.lime.setAttribute(
      "aria-label",
      jobDef().name + " 방어 스킬 " + defenseName() + " 쓰기",
    );
  }
}
function applyCharacter(id, save) {
  if (!CHARACTERS[id]) id = "brown";
  currentChar = id;
  document.body.classList.toggle("char-silver", id === "silver");
  document.body.classList.toggle("char-boy", id === "boy");
  document.body.classList.toggle("char-blonde", id === "blonde");
  charCards.forEach(function (card) {
    var on = card.getAttribute("data-char") === id;
    card.classList.toggle("selected", on);
    card.setAttribute("aria-checked", on ? "true" : "false");
    // only the selected card waves: still every other card at once
    var img = card.querySelector(".char-wave");
    if (img && !on)
      img.src = img.getAttribute("data-wave-dir") + "/wave-1.webp";
  });
  if (typeof cardWaveTick !== "undefined") cardWaveTick = 0;
  updateDefenseButton(); // 마법사 순간이동 빛 색 이름 갱신
  if (save) {
    try {
      window.localStorage.setItem(CHAR_STORAGE_KEY, id);
    } catch (err) {
      /* ignore */
    }
  }
}
charCards.forEach(function (card) {
  card.addEventListener("click", function () {
    applyCharacter(card.getAttribute("data-char"), true);
    var cid = card.getAttribute("data-char");
    playSfx(
      cid === "silver"
        ? "selectSilver"
        : cid === "boy"
          ? "selectBoy"
          : cid === "blonde"
            ? "selectBlonde"
            : "selectBrown",
    );
  });
});
applyCharacter(currentChar, false);

// ---------- job select ----------
var jobCards = Array.prototype.slice.call(
  document.querySelectorAll(".job-card"),
);
var jobSkillLabel = document.getElementById("jobSkillLabel");
var starSkillLabel = document.getElementById("starSkillLabel");
var spinSkillLabel = document.getElementById("spinSkillLabel");
var ultSkillLabel = document.getElementById("ultSkillLabel");
function applyJob(id, save) {
  if (!JOB_DEFS[id]) id = "warrior";
  if (id !== currentJob) {
    saveGrowthFromRun(currentJob); // 이전 직업 전용 성장을 먼저 저장
    currentJob = id;
    loadJobGrowth(id); // 새 직업 전용 성장을 불러온다
    saveGrowthFromRun(id);
  } else {
    currentJob = id;
  }
  if (hero) {
    hero.bomberEmptyT = 0;
    hero.bomberPopT = 0;
    hero.defense = null;
  }
  document.body.classList.toggle("job-warrior", id === "warrior");
  document.body.classList.toggle("job-archer", id === "archer");
  document.body.classList.toggle("job-mage", id === "mage");
  document.body.classList.toggle("job-bomber", id === "bomber");
  // 2번 버튼 이름·아이콘(아이콘은 body.job-* CSS)이 직업마다 바뀐다
  if (jobSkillLabel) jobSkillLabel.textContent = JOB_DEFS[id].skillLabel;
  if (skillBtns.job) {
    skillBtns.job.setAttribute(
      "aria-label",
      JOB_DEFS[id].name + " 직업 스킬 " + JOB_DEFS[id].skillName + " 쓰기",
    );
  }
  // 별 마법(3번) 버튼도 직업 이름으로 바뀐다 (마법사는 별 마법 그대로)
  if (starSkillLabel) starSkillLabel.innerHTML = JOB_DEFS[id].starLabel;
  if (skillBtns.star) {
    skillBtns.star.setAttribute(
      "aria-label",
      id === "mage"
        ? "별 마법 쓰기"
        : JOB_DEFS[id].name + " " + JOB_DEFS[id].starName + " 쓰기",
    );
  }
  // 방어 스킬(4번) 버튼도 직업 이름·아이콘으로 바뀐다
  updateDefenseButton();
  // 땅찍기(5번)·필살기(6번) 버튼도 직업 이름으로 바뀐다
  // (마법사는 회전 땅찍기/필살기 그대로)
  if (spinSkillLabel) spinSkillLabel.innerHTML = JOB_DEFS[id].spinLabel;
  if (ultSkillLabel) ultSkillLabel.innerHTML = JOB_DEFS[id].ultLabel;
  if (skillBtns.spin) {
    skillBtns.spin.setAttribute(
      "aria-label",
      id === "mage"
        ? "회전 땅찍기 광역 마법 쓰기"
        : JOB_DEFS[id].name + " " + JOB_DEFS[id].spinName + " 쓰기",
    );
  }
  if (typeof updateSkillButtons === "function") updateSkillButtons(true);
  jobCards.forEach(function (card) {
    var on = card.getAttribute("data-job") === id;
    card.classList.toggle("selected", on);
    card.setAttribute("aria-checked", on ? "true" : "false");
  });
  if (save) {
    try {
      window.localStorage.setItem(JOB_STORAGE_KEY, id);
    } catch (err) {
      /* ignore */
    }
  }
  if (state === "ready") {
    resetGame();
  } // 하트 수 등 직업 능력치 미리 반영
}
jobCards.forEach(function (card) {
  card.addEventListener("click", function () {
    applyJob(card.getAttribute("data-job"), true);
    playSfx("selectJob");
  });
});
applyJob(currentJob, false);

// 신발 선택은 코인 상점 장착으로 합쳐졌다 (직업 화면 선택 행 없음).
// 테스트 훅용: 디자인 이름으로 해당 상점 신발을 보유·장착한다.
function applySlipperDesign(id) {
  var shoeId = id === "basic" ? BASIC_SHOE_ID : LEGACY_DESIGN_SHOES[id];
  if (!shoeId) shoeId = BASIC_SHOE_ID;
  shopState.owned[shoeId] = true;
  shopState.equipped.shoe = shoeId;
  syncCurrentSlipper();
  saveShopState();
}
// 손 흔들기 (wave) loop on the selected select card only, while the
// start overlay is up — the other three stay still on wave-1. The
// remembered character is already selected on load, so it waves first;
// choosing another card stills the previous one (applyCharacter resets
// its frame, and this loop only ever advances the selected card).
var cardWaveImgs = Array.prototype.slice.call(
  document.querySelectorAll(".char-wave"),
);
var cardWaveTick = 0;
if (!reduced) {
  setInterval(function () {
    if (startOverlay.classList.contains("hidden")) return;
    cardWaveTick += 1;
    cardWaveImgs.forEach(function (img) {
      var card = img.closest(".char-card");
      var dir = img.getAttribute("data-wave-dir");
      if (card && card.classList.contains("selected")) {
        img.src = dir + "/wave-" + ((cardWaveTick % 2) + 1) + ".webp";
      } else if (img.getAttribute("src") !== dir + "/wave-1.webp") {
        img.src = dir + "/wave-1.webp";
      }
    });
  }, 380);
}

// ---------- input: joystick ----------
function moveKnob(dx, dy) {
  joyKnob.style.transform = "translate(" + dx + "px," + dy + "px)";
}
function joyFromEvent(e) {
  var rect = joystickEl.getBoundingClientRect();
  var cx = rect.left + rect.width / 2,
    cy = rect.top + rect.height / 2;
  var dx = e.clientX - cx,
    dy = e.clientY - cy;
  var d = Math.sqrt(dx * dx + dy * dy);
  var maxR = rect.width / 2 - 14;
  if (d > maxR) {
    dx = (dx / d) * maxR;
    dy = (dy / d) * maxR;
    d = maxR;
  }
  moveKnob(dx, dy);
  if (d < 7) {
    joy.x = 0;
    joy.y = 0;
  } else {
    var mag = Math.min(1, d / maxR);
    joy.x = (dx / d) * mag;
    joy.y = (dy / d) * mag;
  }
}
joystickEl.addEventListener("pointerdown", function (e) {
  e.preventDefault();
  markManualControl();
  joy.active = true;
  joy.id = e.pointerId;
  joystickEl.classList.add("active");
  try {
    joystickEl.setPointerCapture(e.pointerId);
  } catch (err) {
    /* older browsers */
  }
  joyFromEvent(e);
});
joystickEl.addEventListener("pointermove", function (e) {
  if (!joy.active || e.pointerId !== joy.id) return;
  e.preventDefault();
  joyFromEvent(e);
});
function joyEnd(e) {
  if (e.pointerId !== joy.id) return;
  joy.active = false;
  joy.id = null;
  joy.x = 0;
  joy.y = 0;
  joystickEl.classList.remove("active");
  moveKnob(0, 0);
}
joystickEl.addEventListener("pointerup", joyEnd);
joystickEl.addEventListener("pointercancel", joyEnd);

// ---------- input: skill buttons ----------
Object.keys(skillBtns).forEach(function (kind) {
  var btn = skillBtns[kind];
  var suppressClickUntil = 0;
  btn.addEventListener("pointerdown", function (e) {
    e.preventDefault();
    suppressClickUntil = Date.now() + 500;
    markManualControl();
    castSkill(kind);
  });
  btn.addEventListener("click", function () {
    if (Date.now() < suppressClickUntil) return;
    markManualControl();
    castSkill(kind); // keyboard activation
  });
});

// ---------- input: keyboard ----------
