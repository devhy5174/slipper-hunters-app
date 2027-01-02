// ============================================================
// src/game/state.js
// 캔버스 크기, 게임 상태, 코인·기록·랭킹·성장·던전 해금 저장.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
// ---------- canvas sizing ----------
var W = 390,
  H = 700,
  SF = 1;
function resize() {
  var rect = arena.getBoundingClientRect();
  W = Math.max(280, rect.width);
  H = Math.max(420, rect.height);
  var dpr = Math.min(2, window.devicePixelRatio || 1);
  canvas.width = Math.round(W * dpr);
  canvas.height = Math.round(H * dpr);
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  SF = Math.max(0.85, Math.min(1.12, Math.min(W / 430, H / 660)));
  if (hero && state === "ready") {
    hero.x = W / 2;
    hero.y = H * 0.55;
  }
  clampToArena(hero);
  monsters.forEach(clampToArena);
}
function clampToArena(e) {
  if (!e) return;
  if (e.isBoss) {
    var mx = Math.min(W * 0.3, 84);
    var minY = Math.min(H * 0.3, 188);
    e.x = Math.max(mx, Math.min(W - mx, e.x));
    e.y = Math.max(minY, Math.min(H - 40, e.y));
  } else {
    var mx = e === hero ? 46 : e.type === "tank" || e.type === "ugg" ? 50 : 36;
    e.x = Math.max(mx, Math.min(W - mx, e.x));
    e.y = Math.max(118, Math.min(H - 34, e.y));
  }
}

// background stars (normalized positions, stable across resizes)
var bgStars = [];
(function () {
  var seed = 1234567;
  function rnd() {
    seed = (seed * 1103515245 + 12345) % 2147483648;
    return seed / 2147483648;
  }
  for (var i = 0; i < 46; i++) {
    bgStars.push({
      x: rnd(),
      y: rnd(),
      r: 0.8 + rnd() * 1.6,
      lime: rnd() < 0.16,
      tw: rnd() * 6.28,
    });
  }
})();

// ---------- game state ----------
var state = "ready"; // ready | playing | levelup | ending | over
var hero = null;
var monsters = [];
var projectiles = [];
var slippers = []; // 발차기 slipper boomerangs (out -> hit -> return -> bounce)
var basicProjectiles = []; // 직업 기본 공격 투사체 (궁수 화살 / 폭탄술사 폭탄)
var pendingBlasts = []; // 예정된 폭발·낙하 (마법사 별비 / 폭탄 연쇄)
var basicCd = 0; // 직업 기본 공격 쿨타임 남은 시간
var archerSwirlDir = 1; // 소용돌이 화살 회전 방향 (쏠 때마다 번갈아)
var enemyProjectiles = [];
var particles = [];
var floaters = [];
var pickups = []; // 경험치 구슬 · 코인 · 하트 · 폭탄 (자석으로 끌려온다)
var elapsed = 0,
  kills = 0,
  level = 1,
  exp = 0,
  wave = 1;
var spawnTimer = 0,
  shake = 0,
  flashRed = 0,
  timeNow = 0;
var bossRef = null,
  spawnPause = 0,
  bannerTimeout = null;
var bossSpawned = false; // 이번 판 보스가 이미 나왔는가 (판마다 한 번, 2:20)
var nextBossKind = "king"; // 판마다 젤리왕 -> 젤리 여왕 번갈아
var eventIndex = 0; // 다음에 터질 30초 이벤트 번호
var pendingChoices = 0; // 레벨업으로 쌓인 3택 선택 횟수
var currentChoices = []; // 지금 카드에 떠 있는 선택지 id 3개
var upgrades = {}; // 선택지별 보유 개수 { id: count }
var mods = null; // 이번 판 강화 합산 (resetMods에서 초기화)
var runCoins = 0; // 이번 판 획득 코인 (코인 배율 적용 전후 소수 누적)
var runCoinsBanked = 0; // 이번 판 코인 중 이미 보유 코인에 적립한 몫
var combo = 0,
  comboTimer = 0,
  maxCombo = 0;
// 발차기 피격 반응: 컨트롤 없이 가만히 있던 시간이 이만큼 쌓인 뒤에
// 맞으면, AUTO와 별개로 발차기 한 번만 자동으로 반응한다.
var KICK_REACTION_IDLE = 0.8; // 반응이 켜지는 무입력 시간(초)
var idleControlT = 0; // 이동·스킬 입력 없이 가만히 있던 시간
var kickReaction = null; // 피격 반응 대기 { target, t: 남은 대기 시간 }
var hitStop = 0; // 히트스톱 남은 시간(실시간 기준)
var endingT = 0,
  runEnded = false,
  endClear = false;
var endless = false; // 클리어 후 무한 성장 구간인가
var clearCounted = false; // 이번 판 클리어를 기록에 이미 셌는가
var bossCount = 0; // 이번 판 등장한 보스 수 (왕/여왕 번갈아)
var runBossKills = 0; // 이번 판 처치한 보스 수 (랭킹 보너스용)
var nextBossAt = Infinity; // 무한 구간 다음 보스 등장 시각(초)
var goldTimer = 26; // 황금 젤리 보너스 등장 타이머
var nextEndlessEventAt = Infinity,
  endlessEventCycle = 0;
var endReason = null; // "hp" | "time"
var recordsBefore = null; // 판 시작 시점 최고기록 (신기록 판정 기준)
var recordsCommitted = false,
  lastRecordResult = null;
var timeScale = 1; // 테스트 훅 전용 시간 가속 (기본 1)
var COIN_STORAGE_KEY = "hy-slipper-hunters-coins";
var RUN_STORAGE_KEY = "hy-slipper-hunters-runs";
function loadTotalCoins() {
  try {
    return Math.max(
      0,
      parseInt(window.localStorage.getItem(COIN_STORAGE_KEY), 10) || 0,
    );
  } catch (err) {
    return 0;
  }
}
function saveTotalCoins(n) {
  try {
    window.localStorage.setItem(COIN_STORAGE_KEY, String(n));
  } catch (err) {
    /* ignore */
  }
  if (typeof CloudSync !== "undefined" && CloudSync) CloudSync.schedule();
}
// 이번 판 코인은 벌 때마다 바로 보유 코인에 적립한다. 자동사냥으로
// 안 죽은 채 메인으로 나가거나 앱을 닫아도 번 코인이 사라지지 않는다.
// 아직 적립 안 된 몫만 더하므로 몇 번 불러도 중복 적립되지 않는다.
function bankRunCoins() {
  var earned = Math.floor(runCoins);
  var delta = earned - runCoinsBanked;
  if (delta > 0) {
    saveTotalCoins(loadTotalCoins() + delta);
    runCoinsBanked = earned;
  }
  return loadTotalCoins();
}

// ---------- 최고기록 ----------
// 기록은 이 모듈 한곳에서만 읽고 쓴다. 저장 형태는
// { version, bestLevel, bestKills, bestTimeSec, clears, updatedAt }
// 하나로 모아뒀다. 나중에 서버 랭킹을 붙일 때는 이 객체를 그대로
// 서버로 보내고, load/save만 서버 응답으로 바꾸면 된다.
var Records = (function () {
  var KEY = "hy-slipper-hunters-records-v1";
  function empty() {
    return {
      version: 1,
      bestLevel: 0,
      bestKills: 0,
      bestTimeSec: 0,
      clears: 0,
      updatedAt: null,
    };
  }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return empty();
      var d = JSON.parse(raw),
        r = empty();
      ["bestLevel", "bestKills", "bestTimeSec", "clears"].forEach(function (k) {
        r[k] = Math.max(0, Math.floor(Number(d && d[k]) || 0));
      });
      r.updatedAt = d && typeof d.updatedAt === "string" ? d.updatedAt : null;
      return r;
    } catch (err) {
      return empty();
    }
  }
  function save(r) {
    r.updatedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(KEY, JSON.stringify(r));
    } catch (err) {
      /* ignore */
    }
    return r;
  }
  // 클리어는 보스를 잡은 순간 바로 센다 (무한 구간에서 메인으로 나가도 유지)
  function addClear() {
    var r = load();
    r.clears += 1;
    return save(r);
  }
  // 한 판 결과를 최고기록에 반영하고, 판 시작 전 기록과 비교해 신기록 여부를 돌려준다
  function commitRun(run, before) {
    var r = load();
    var flags = {
      level: run.level > before.bestLevel,
      kills: run.kills > before.bestKills,
      time: run.timeSec > before.bestTimeSec,
    };
    r.bestLevel = Math.max(r.bestLevel, run.level);
    r.bestKills = Math.max(r.bestKills, run.kills);
    r.bestTimeSec = Math.max(r.bestTimeSec, run.timeSec);
    save(r);
    return { records: r, newRecords: flags };
  }
  return { load: load, addClear: addClear, commitRun: commitRun, KEY: KEY };
})();
// ---------- 랭킹 ----------
// 종합 점수 = 처치 1마리 10점 + 생존 1초 5점 + 보스 처치 1회 500점.
// 게스트도 처음 들어갈 때 닉네임을 정하면 랭킹에 올라간다. 서버(Supabase)가
// 연결되면 등록하는 순간 익명 계정이 만들어져 그 계정으로 행이
// 올라가고, 로그인하면 그 계정에 연결돼 닉네임·기록이 이어진다.
// 저장 형태: { version, nickname, best: { score, level, kills,
//   timeSec, bossKills, dungeon, job, character, updatedAt }, updatedAt }
var RANK_SCORE = { kill: 10, second: 5, boss: 500 };
function rankScoreOf(run) {
  return (
    run.kills * RANK_SCORE.kill +
    run.timeSec * RANK_SCORE.second +
    run.bossKills * RANK_SCORE.boss
  );
}
// ---------- 닉네임 규칙 ----------
// 게스트도 랭킹 등록이 되니까, 업체들이 기본으로 막는 것들을 여기서
// 먼저 거르고 서버(Supabase unique·check 제약)에서도 한 번 더 막는다.
// - 자모만(ㄴㅇㅇㄷ), 숫자·기호만, 같은 글자 반복, 키보드 막치기
// - 욕설·비속어(공백·기호·숫자를 끼워 넣은 변형 포함)
// - 운영자 사칭, 광고, 전화번호 같은 긴 숫자
// - 중복은 서버에서 확인한다(대소문자·공백 차이만 있는 이름도 중복)
var NicknameRules = (function () {
  var BANNED = [
    "시발",
    "씨발",
    "씹할",
    "시팔",
    "씨팔",
    "병신",
    "븅신",
    "지랄",
    "좆",
    "좃",
    "존나",
    "썅",
    "개새끼",
    "개세끼",
    "씹새끼",
    "새끼",
    "씹",
    "미친놈",
    "미친년",
    "미친새끼",
    "미친개",
    "또라이",
    "등신",
    "개놈",
    "개년",
    "개자식",
    "쌍놈",
    "쌍년",
    "호로새끼",
    "후레자식",
    "엠창",
    "니미",
    "애미",
    "느금마",
    "니엄마",
    "아가리",
    "염병",
    "걸레",
    "창녀",
    "섹스",
    "자지",
    "보지",
    "꼬추",
    "야동",
    "포르노",
    "음란",
    "야한",
    "강간",
    "자살",
    "마약",
    "대마초",
    "필로폰",
    "카지노",
    "토토사이트",
    "배팅",
    "한남충",
    "김치녀",
    "맘충",
    "틀딱",
    "급식충",
    "fuck",
    "fck",
    "shit",
    "bitch",
    "btch",
    "asshole",
    "bastard",
    "pussy",
    "whore",
    "slut",
    "sexy",
    "nigger",
    "nigga",
    "faggot",
    "retard",
    "porn",
    "hentai",
    "sibal",
    "ssibal",
    "byungsin",
    "byungshin",
    "jiral",
    "jonna",
    "saekki",
  ];
  // 짧은 영단어는 다른 단어 속에 우연히 들어갈 수 있어 통째로만 막는다
  var BANNED_TOKEN = [
    "ass",
    "sex",
    "dick",
    "cock",
    "cum",
    "anal",
    "rape",
    "sht",
  ];
  var IMPERSONATE = [
    "운영자",
    "관리자",
    "고객센터",
    "개발자",
    "공식",
    "admin",
    "administrator",
    "official",
    "hystudio",
    "슬리퍼헌터스",
    "slipperhunters",
    "http",
    "www",
  ];
  var RESERVED_EXACT = [
    "gm",
    "system",
    "master",
    "root",
    "guest",
    "게스트",
    "null",
    "undefined",
    "test",
    "테스트",
  ];
  var KEYBOARD_MASH = ["asdf", "qwerty", "zxcv"];
  function normOf(name) {
    // 중복 판정용: 서버 nickname_norm과 같은 규칙
    return String(name || "")
      .toLowerCase()
      .replace(/\s+/g, "");
  }
  function squashed(name) {
    // 욕설 검사용: 공백·기호·숫자를 빼고 본다
    return String(name || "")
      .toLowerCase()
      .replace(/[^가-힣a-z]/g, "");
  }
  function fail(msg) {
    return { ok: false, msg: msg };
  }
  function check(raw) {
    var name = String(raw || "")
      .trim()
      .replace(/\s+/g, " ");
    if (!name) return fail("닉네임을 입력해줘.");
    if (name.length < 2 || name.length > 12)
      return fail("닉네임은 2~12자로 만들어줘.");
    if (/[ㄱ-ㅎㅏ-ㅣ]/.test(name))
      return fail(
        "자음·모음만으로는 닉네임을 만들 수 없어. 완성된 글자로 적어줘.",
      );
    if (!/^[가-힣a-zA-Z0-9 _-]+$/.test(name))
      return fail("한글·영문·숫자·공백·_·-만 쓸 수 있어.");
    if (!/[가-힣a-zA-Z]/.test(name))
      return fail("숫자나 기호만으로는 닉네임을 만들 수 없어.");
    if (/\d{7,}/.test(name.replace(/[\s_-]/g, "")))
      return fail("전화번호 같은 긴 숫자는 닉네임에 넣을 수 없어.");
    var compact = name.replace(/\s/g, "");
    if (/([^0-9])\1{3,}/.test(compact) || /^(.{1,2})\1{2,}$/.test(compact))
      return fail("같은 글자를 너무 반복한 닉네임은 쓸 수 없어.");
    var norm = normOf(name),
      sq = squashed(name),
      i;
    for (i = 0; i < KEYBOARD_MASH.length; i++)
      if (sq.indexOf(KEYBOARD_MASH[i]) >= 0)
        return fail(
          "막 친 것 같은 닉네임은 쓸 수 없어. 제대로 된 이름으로 해봐.",
        );
    for (i = 0; i < RESERVED_EXACT.length; i++)
      if (norm === RESERVED_EXACT[i])
        return fail("그 닉네임은 쓸 수 없어. 다른 이름으로 해봐.");
    for (i = 0; i < IMPERSONATE.length; i++)
      if (sq.indexOf(IMPERSONATE[i]) >= 0 || norm.indexOf(IMPERSONATE[i]) >= 0)
        return fail(
          "운영자·공식 계정으로 보일 수 있거나 광고 같은 닉네임은 쓸 수 없어.",
        );
    for (i = 0; i < BANNED.length; i++)
      if (sq.indexOf(BANNED[i]) >= 0)
        return fail("욕설·비속어가 들어간 닉네임은 쓸 수 없어.");
    var tokens = name.toLowerCase().split(/[^a-z]+/);
    for (i = 0; i < tokens.length; i++)
      if (BANNED_TOKEN.indexOf(tokens[i]) >= 0)
        return fail("욕설·비속어가 들어간 닉네임은 쓸 수 없어.");
    return { ok: true, name: name, norm: norm };
  }
  return { check: check, normOf: normOf };
})();
// 저장된 닉네임이 지금 규칙에 맞을 때만 등록된 이름으로 인정한다
// (규칙이 생기기 전에 적어둔 ㄴㅇㅇㄷ 같은 이름은 다시 등록해야 한다)
function validNicknameOf(ranking) {
  var r = NicknameRules.check(ranking && ranking.nickname);
  return r.ok ? r.name : "";
}
var Ranking = (function () {
  var KEY = "hy-slipper-hunters-ranking-v1";
  function empty() {
    return { version: 1, nickname: "", best: null, updatedAt: null };
  }
  function cleanEntry(d) {
    if (!d || typeof d !== "object") return null;
    var e = {
      level: Math.max(0, Math.floor(Number(d.level) || 0)),
      kills: Math.max(0, Math.floor(Number(d.kills) || 0)),
      timeSec: Math.max(0, Math.floor(Number(d.timeSec) || 0)),
      bossKills: Math.max(0, Math.floor(Number(d.bossKills) || 0)),
      dungeon: typeof d.dungeon === "string" ? d.dungeon : "",
      job: typeof d.job === "string" ? d.job : "",
      character: CHARACTERS[d.character] ? d.character : "",
      legacy: d.legacy === true, // 랭킹 도입 전 최고기록 합산 표시용
      updatedAt: typeof d.updatedAt === "string" ? d.updatedAt : null,
    };
    e.score = rankScoreOf(e); // 점수는 항상 항목에서 다시 계산한다
    return e.score > 0 ? e : null;
  }
  function load() {
    try {
      var raw = window.localStorage.getItem(KEY);
      if (!raw) return empty();
      var d = JSON.parse(raw),
        r = empty();
      r.nickname =
        typeof (d && d.nickname) === "string" ? d.nickname.slice(0, 12) : "";
      r.best = cleanEntry(d && d.best);
      r.updatedAt = d && typeof d.updatedAt === "string" ? d.updatedAt : null;
      return r;
    } catch (err) {
      return empty();
    }
  }
  function save(r) {
    r.updatedAt = new Date().toISOString();
    try {
      window.localStorage.setItem(KEY, JSON.stringify(r));
    } catch (err) {
      /* ignore */
    }
    return r;
  }
  // 랭킹이 생기기 전 최고기록은 실제 한 판이 아니므로, 항목별
  // 최고값을 합친 '이전 기록'으로 구분해 표시한다. 보스 처치 횟수는
  // 따로 저장한 적이 없어 클리어했으면 최소 1회만 인정한다.
  // 다음 판을 마치면 점수와 상관없이 그 판 기록으로 교체된다.
  function seedFromRecords(r) {
    if (r.best) return r;
    var rec = Records.load();
    if (!rec.bestLevel && !rec.bestKills && !rec.bestTimeSec) return r;
    r.best = cleanEntry({
      level: rec.bestLevel,
      kills: rec.bestKills,
      timeSec: rec.bestTimeSec,
      bossKills: rec.clears > 0 ? 1 : 0,
      dungeon: "",
      job: "",
      character: currentChar,
      legacy: true,
      updatedAt: rec.updatedAt,
    });
    if (r.best) save(r);
    return r;
  }
  function loadSeeded() {
    return seedFromRecords(load());
  }
  function setNickname(name) {
    var r = loadSeeded();
    r.nickname = String(name || "").slice(0, 12);
    return save(r);
  }
  // 한 판 결과를 반영한다. 기존 최고보다 점수가 높을 때만 교체한다.
  function commitRun(run) {
    var r = loadSeeded();
    var entry = cleanEntry({
      level: run.level,
      kills: run.kills,
      timeSec: run.timeSec,
      bossKills: run.bossKills,
      dungeon: run.dungeon,
      job: run.job,
      character: run.character,
      updatedAt: new Date().toISOString(),
    });
    if (entry && (!r.best || r.best.legacy || entry.score > r.best.score)) {
      r.best = entry;
      save(r);
      return { ranking: r, isNewBest: true };
    }
    return { ranking: r, isNewBest: false };
  }
  return {
    load: loadSeeded,
    setNickname: setNickname,
    commitRun: commitRun,
    KEY: KEY,
  };
})();
function commitRunRecords() {
  if (!recordsBefore || recordsCommitted) return lastRecordResult;
  recordsCommitted = true;
  var run = {
    level: level,
    kills: kills,
    timeSec: Math.floor(elapsed),
    bossKills: runBossKills,
    character: currentChar,
    dungeon: dungeonDef().name,
    job: jobDef().name,
  };
  lastRecordResult = Records.commitRun(run, recordsBefore);
  Ranking.commitRun(run); // 랭킹 최고 한 판도 같은 시점에 확정한다
  if (typeof CloudSync !== "undefined" && CloudSync) CloudSync.schedule();
  return lastRecordResult;
}
function renderStartRecords() {
  var loggedIn = CloudSync.isLoggedIn();
  var startBtn = document.getElementById("titleStartBtn");
  var loginBtn = document.getElementById("titleLoginBtn");
  var playBtn  = document.getElementById("titlePlayBtn");
  if (loggedIn) {
    if (startBtn) startBtn.classList.add("hidden");
    if (loginBtn) loginBtn.classList.add("hidden");
    if (playBtn)  playBtn.classList.remove("hidden");
    // 로그인 감지되면 타이틀 화면 숨기고 캐릭터 선택 화면으로 자동 이동
    var titleOv = document.getElementById("titleOverlay");
    var startOv = document.getElementById("startOverlay");
    if (titleOv && startOv && !titleOv.classList.contains("hidden") && startOv.classList.contains("hidden")) {
      titleOv.classList.add("hidden");
      startOv.classList.remove("hidden");
      startOv.scrollTop = 0;
    }
  } else {
    if (startBtn) startBtn.classList.remove("hidden");
    if (loginBtn) loginBtn.classList.remove("hidden");
    if (playBtn)  playBtn.classList.add("hidden");
  }
  var el = document.getElementById("startRecords");
  if (!el) return;
  var r = Records.load();
  if (!r.bestLevel && !r.bestKills && !r.clears) {
    el.innerHTML =
      '<span class="records-title">최고기록</span><span>아직 기록이 없어 · 첫 도전!</span>';
    return;
  }
  el.innerHTML =
    '<span class="records-title">최고기록</span>' +
    "<span>최고 <b>Lv." +
    r.bestLevel +
    "</b></span>" +
    "<span>처치 <b>" +
    r.bestKills +
    "</b></span>" +
    "<span>생존 <b>" +
    fmtTime(r.bestTimeSec) +
    "</b></span>" +
    "<span>클리어 <b>" +
    r.clears +
    "회</b></span>";
}
function renderResultRecords(result, cleared) {
  if (!result) return;
  var r = result.records,
    flags = result.newRecords;
  document.getElementById("recBestLevel").textContent = "Lv." + r.bestLevel;
  document.getElementById("recBestKills").textContent = String(r.bestKills);
  document.getElementById("recBestTime").textContent = fmtTime(r.bestTimeSec);
  document.getElementById("recClears").textContent = r.clears + "회";
  document
    .getElementById("recBestLevelNew")
    .classList.toggle("show", !!flags.level);
  document
    .getElementById("recBestKillsNew")
    .classList.toggle("show", !!flags.kills);
  document
    .getElementById("recBestTimeNew")
    .classList.toggle("show", !!flags.time);
  document.getElementById("recClearsNew").classList.toggle("show", !!cleared);
  var anyNew = flags.level || flags.kills || flags.time;
  var banner = document.getElementById("newRecordBanner");
  var firstEver =
    recordsBefore && !recordsBefore.bestLevel && !recordsBefore.bestKills;
  banner.textContent = firstEver ? "첫 기록!" : "신기록!";
  banner.classList.toggle("show", !!anyNew);
}
function resetMods() {
  mods = {
    dmgMul: 1,
    skillMul: { kick: 1, job: 1, star: 1, lime: 1, spin: 1, ult: 1 },
    speedMul: 1,
    maxHpBonus: 0,
    magnetBonus: 0,
    cdMul: 1,
    defenseCdMul: 1, // 방어 카드 상한 뒤 전환: 방어 쿨타임 배율
    critChance: 0,
    critDmgMul: 1,
    expMul: 1,
    coinMul: 1,
    invulnBonus: 0,
    shield: 0,
    // 직업 기본 공격 강화 (전용 카드로 쌓인다)
    job: {
      dmgMul: 1,
      cdMul: 1,
      sizeMul: 1,
      knockMul: 1,
      extra: 0,
      rangeMul: 1,
      barrageExtra: 0,
      swirl: 0,
    },
    // rangeMul·barrageExtra·swirl은 궁수 전용
  };
}
resetMods();
// 전사 휘두르기 범위 상한: '왕슬리퍼 더 크게' 카드가 겹칠수록 범위만
// 무한히 커지면(Lv.30쯤 1.2배씩 쌓여 화면 폭을 넘는다) 피해 범위가
// 화면을 다 덮어 버린다. 범위는 1.7배(기본 132 -> 약 224)에서 멈추고,
// 그 뒤 카드는 피해 +10%만 쌓인다. 손에 든 왕슬리퍼도 범위만큼 같이
// 커진다(drawWarriorSlipper).
var WARRIOR_SIZE_CAP = 1.7;
function warriorSizeMul() {
  return Math.min(mods.job.sizeMul, WARRIOR_SIZE_CAP);
}
// 마법사 별비 범위 상한: 별비는 범위 안 젤리를 전부 때리는 광역이라
// '별비 범위 확대'가 겹칠수록(+24%씩 복리) 몇 장만으로 화면을 다 덮는다.
// 한 장당 +16%로 줄이고 범위는 1.7배(기본 반경 122 -> 약 207)에서
// 멈춘다. 상한 뒤 카드는 범위 대신 기본 공격 피해 +12%가 쌓인다.
var MAGE_SIZE_CAP = 1.7;
// 궁수 화살 거리 상한: 처음부터 화면 끝까지 날아가면 거리 감각이
// 없어서 기본 사거리를 340으로 줄이고, '화살 더 멀리' 카드(+16%)로
// 길어지게 했다. 1.7배(기본 578 / 스킬 646, 예전 시작 거리 수준)에서
// 멈추고, 상한 뒤 카드는 기본 공격 피해 +25%로 전환된다.
var ARCHER_RANGE_CAP = 1.7;
function archerRangeMul() {
  return Math.min(mods.job.rangeMul || 1, ARCHER_RANGE_CAP);
}
// 궁수 일제 사격 발수: 3발로 시작해 '일제 사격 강화' 카드마다
// +1발, 최대 5발에서 멈춘다. 상한 뒤 카드는 피해만 오른다.
var ARCHER_BARRAGE_BASE = 3;
var ARCHER_BARRAGE_CAP = 5;  // 일제 사격: 3발 시작, 최대 5발
function barrageCount() {
  return Math.min(
    ARCHER_BARRAGE_CAP,
    ARCHER_BARRAGE_BASE + (mods.job.barrageExtra || 0),
  );
}
// ----- 업그레이드 카드 상한 -----
// 횟수·개수·범위·속도가 계속 늘어나는 카드는 여기서 멈추고, 상한에
// 닿은 뒤에는 피해 등 다른 효과로 전환된다. 카드 설명(upgradeDisplay)과
// 추천 순위(recommendScore)도 상한 상태를 반영한다.
// 피해 % 카드(jobUp·atkUp·스킬 강화 등)는 무한 성장의 축이라 상한 없음.
// 상점 영구 강화(PERM_UPGRADES)는 원래 단계 상한(max)이 있다.
var SPEED_MUL_CAP = 1.6; // 이동속도 카드 합산 배율 상한
var MAX_HP_BONUS_CAP = 8; // 하트 추가 최대 +8개
var MAGNET_BONUS_CAP = 225; // 자석 범위 추가 최대 +225 (+45 x 5장)
var CD_MUL_FLOOR = 0.45; // 스킬 쿨타임 배율 하한 (기존 값 유지)
var CRIT_CHANCE_CAP = 0.6; // 치명타 확률 상한 (기존 값 유지)
var EXP_MUL_CAP = 2; // 경험치 획득 배율 상한
var COIN_MUL_CAP = 3; // 코인 획득 배율 상한
var INVULN_BONUS_CAP = 1.6; // 피격 무적 추가 최대 +1.6초 (+0.4 x 4장)
var SHIELD_CAP = 3; // 보호막 최대 3겹
var JOB_CD_MUL_FLOOR = 0.45; // 직업 기본 공격 쿨타임 배율 하한
var WARRIOR_KNOCK_CAP = 2.6; // 왕슬리퍼 넉백 배율 상한
var ARCHER_SWIRL_CAP = 4; // 소용돌이 화살 최대 4단계
var MAGE_TWIN_CAP = 2; // 쌍별 낙하 추가 지점 최대 2곳
var BOMBER_CHAIN_CAP = 3; // 연쇄 폭발 최대 3회
var BOMBER_SIZE_CAP = 1.9; // 폭탄 폭발 범위 배율 상한
// 방어 카드(limeUp): 직업마다 늘어나는 게 다르다. 전사 돌진 거리 /
// 궁수 회전 시간 / 마법사 순간이동 거리 / 폭탄술사 연막 시간.
// 한 장 +15%씩 최대 1.75배(5장)에서 멈추고, 그 뒤에는 방어 쿨타임
// -6%(최소 0.75배), 그것도 최소면 피해 +8%로 전환된다.
var DEFENSE_POWER_CAP = 1.75; // 방어 카드 배율 상한 (거리·시간)
var DEFENSE_STEP = 0.15; // 방어 카드 한 장당 +15%
var DEFENSE_CD_MUL_FLOOR = 0.75; // 상한 뒤 전환: 방어 쿨타임 배율 하한

// ---------- 성장 이어짐 ----------
// 레벨·경험치·레벨업 카드 능력치는 판이 끝나도 사라지지 않는다.
// 공통 능력치는 하나로, 직업 전용 능력치(mods.job)는 직업별로 따로
// 저장해서 직업을 바꿨다가 돌아와도 그 직업의 성장이 유지된다.
var GROWTH_STORAGE_KEY = "hy-slipper-hunters-growth-v1";
function defaultJobMods() {
  return {
    dmgMul: 1,
    cdMul: 1,
    sizeMul: 1,
    knockMul: 1,
    extra: 0,
    rangeMul: 1,
    barrageExtra: 0,
    swirl: 0,
  };
}
function cloneJson(v) {
  return JSON.parse(JSON.stringify(v));
}
function cleanNum(v, min, max, fallback) {
  var n = Number(v);
  if (!isFinite(n)) return fallback;
  return Math.max(min, Math.min(max, n));
}
function cleanJobMods(raw) {
  var d = defaultJobMods(),
    r = raw && typeof raw === "object" ? raw : {};
  d.dmgMul = cleanNum(r.dmgMul, 1, 1000000, 1);
  d.cdMul = cleanNum(r.cdMul, JOB_CD_MUL_FLOOR, 1, 1);
  d.sizeMul = cleanNum(r.sizeMul, 1, BOMBER_SIZE_CAP, 1);
  d.knockMul = cleanNum(r.knockMul, 1, WARRIOR_KNOCK_CAP, 1);
  d.extra = Math.floor(cleanNum(r.extra, 0, BOMBER_CHAIN_CAP, 0));
  d.rangeMul = cleanNum(r.rangeMul, 1, ARCHER_RANGE_CAP, 1);
  d.barrageExtra = Math.floor(
    cleanNum(r.barrageExtra, 0, ARCHER_BARRAGE_CAP - ARCHER_BARRAGE_BASE, 0),
  );
  d.swirl = Math.floor(cleanNum(r.swirl, 0, ARCHER_SWIRL_CAP, 0));
  return d;
}
function cleanCommonMods(raw) {
  var r = raw && typeof raw === "object" ? raw : {};
  var skill = r.skillMul && typeof r.skillMul === "object" ? r.skillMul : {};
  return {
    dmgMul: cleanNum(r.dmgMul, 1, 1000000, 1),
    skillMul: {
      kick: cleanNum(skill.kick, 1, 1000000, 1),
      job: cleanNum(skill.job, 1, 1000000, 1),
      star: cleanNum(skill.star, 1, 1000000, 1),
      lime: cleanNum(skill.lime, 1, DEFENSE_POWER_CAP, 1),
      spin: cleanNum(skill.spin, 1, 1000000, 1),
      ult: cleanNum(skill.ult, 1, 1000000, 1),
    },
    speedMul: cleanNum(r.speedMul, 1, SPEED_MUL_CAP, 1),
    maxHpBonus:
      Math.round(
        cleanNum(r.maxHpBonus, 0, MAX_HP_BONUS_CAP * TOUCH_DAMAGE, 0) /
          TOUCH_DAMAGE,
      ) * TOUCH_DAMAGE,
    magnetBonus: cleanNum(r.magnetBonus, 0, MAGNET_BONUS_CAP, 0),
    cdMul: cleanNum(r.cdMul, CD_MUL_FLOOR, 1, 1),
    defenseCdMul: cleanNum(r.defenseCdMul, DEFENSE_CD_MUL_FLOOR, 1, 1),
    critChance: cleanNum(r.critChance, 0, CRIT_CHANCE_CAP, 0),
    critDmgMul: cleanNum(r.critDmgMul, 1, 1000000, 1),
    expMul: cleanNum(r.expMul, 1, EXP_MUL_CAP, 1),
    coinMul: cleanNum(r.coinMul, 1, COIN_MUL_CAP, 1),
    invulnBonus: cleanNum(r.invulnBonus, 0, INVULN_BONUS_CAP, 0),
    shield: Math.floor(cleanNum(r.shield, 0, SHIELD_CAP, 0)),
  };
}
function emptyGrowth() {
  return {
    version: 1,
    level: 1,
    exp: 0,
    pendingChoices: 0,
    upgrades: {},
    mods: cleanCommonMods(null),
    jobMods: {
      warrior: defaultJobMods(),
      archer: defaultJobMods(),
      mage: defaultJobMods(),
      bomber: defaultJobMods(),
    },
    updatedAt: null,
  };
}
function loadGrowth() {
  var g = emptyGrowth();
  try {
    var raw = window.localStorage.getItem(GROWTH_STORAGE_KEY);
    if (!raw) return g;
    var d = JSON.parse(raw);
    if (!d || typeof d !== "object") return g;
    g.level = Math.floor(cleanNum(d.level, 1, 9999, 1));
    g.exp = cleanNum(d.exp, 0, 1000000000, 0);
    g.pendingChoices = Math.floor(cleanNum(d.pendingChoices, 0, 999, 0));
    if (d.upgrades && typeof d.upgrades === "object") {
      Object.keys(d.upgrades).forEach(function (id) {
        if (!/^[A-Za-z][A-Za-z0-9]*$/.test(id)) return;
        var n = Math.floor(cleanNum(d.upgrades[id], 0, 9999, 0));
        if (n > 0) g.upgrades[id] = n;
      });
    }
    g.mods = cleanCommonMods(d.mods);
    if (d.jobMods && typeof d.jobMods === "object") {
      Object.keys(g.jobMods).forEach(function (job) {
        g.jobMods[job] = cleanJobMods(d.jobMods[job]);
      });
    }
    g.updatedAt = typeof d.updatedAt === "string" ? d.updatedAt : null;
    while (g.level < 9999 && g.exp >= expNeed(g.level)) {
      g.exp -= expNeed(g.level);
      g.level += 1;
      g.pendingChoices = Math.min(999, g.pendingChoices + 1);
    }
    return g;
  } catch (err) {
    return g;
  }
}
var growthState = loadGrowth();
function saveGrowth() {
  growthState.updatedAt = new Date().toISOString();
  try {
    window.localStorage.setItem(
      GROWTH_STORAGE_KEY,
      JSON.stringify(growthState),
    );
  } catch (err) {
    /* ignore */
  }
  if (typeof CloudSync !== "undefined" && CloudSync) CloudSync.schedule();
  return growthState;
}
function saveGrowthFromRun(jobId) {
  if (!mods) return growthState;
  growthState.level = Math.max(1, Math.floor(level) || 1);
  growthState.exp = Math.max(0, exp || 0);
  growthState.pendingChoices = Math.max(0, Math.floor(pendingChoices) || 0);
  growthState.upgrades = cloneJson(upgrades || {});
  growthState.mods = cleanCommonMods(mods);
  growthState.jobMods[jobId || currentJob] = cleanJobMods(mods.job);
  return saveGrowth();
}
function applyGrowthToRun() {
  growthState = loadGrowth();
  level = growthState.level;
  exp = growthState.exp;
  pendingChoices = growthState.pendingChoices;
  upgrades = cloneJson(growthState.upgrades);
  mods = cleanCommonMods(growthState.mods);
  mods.job = cleanJobMods(growthState.jobMods[currentJob]);
  return growthState;
}
function loadJobGrowth(jobId) {
  if (!mods || !growthState.jobMods[jobId]) return;
  mods.job = cleanJobMods(growthState.jobMods[jobId]);
}

// ---------- 던전 해금 ----------
// 라임 들판부터 차례로 열고, 앞 던전 보스를 잡으면 다음이 열린다.
// 잠금이 생기기 전 기록이 있는 사용자는 이미 가 본 던전을 잃지 않게
// 선택해 둔 던전·클리어 기록·랭킹 보스 기록으로 해금 상태를 이어받는다.
var PROGRESS_STORAGE_KEY = "hy-slipper-hunters-progress-v1";
function emptyProgress() {
  return {
    version: 1,
    unlocked: ["field"],
    cleared: {},
    pendingUnlock: null,
    updatedAt: null,
  };
}
function saveProgress(state) {
  state.updatedAt = new Date().toISOString();
  try {
    window.localStorage.setItem(PROGRESS_STORAGE_KEY, JSON.stringify(state));
  } catch (err) {
    /* ignore */
  }
  if (typeof CloudSync !== "undefined" && CloudSync) CloudSync.schedule();
  return state;
}
function loadProgress() {
  var state = emptyProgress(),
    hadSave = false;
  try {
    var raw = window.localStorage.getItem(PROGRESS_STORAGE_KEY);
    if (raw) {
      hadSave = true;
      var d = JSON.parse(raw);
      if (d && typeof d === "object") {
        if (Array.isArray(d.unlocked)) {
          d.unlocked.forEach(function (id) {
            if (DUNGEONS[id] && state.unlocked.indexOf(id) < 0)
              state.unlocked.push(id);
          });
        }
        if (d.cleared && typeof d.cleared === "object") {
          DUNGEON_ORDER.forEach(function (id) {
            if (d.cleared[id]) state.cleared[id] = true;
          });
        }
        if (DUNGEONS[d.pendingUnlock]) state.pendingUnlock = d.pendingUnlock;
        state.updatedAt = typeof d.updatedAt === "string" ? d.updatedAt : null;
      }
    }
  } catch (err) {
    /* storage unavailable: field only */
  }
  function unlockThrough(index, markPreviousCleared) {
    for (var i = 0; i <= index && i < DUNGEON_ORDER.length; i++) {
      var id = DUNGEON_ORDER[i];
      if (state.unlocked.indexOf(id) < 0) state.unlocked.push(id);
      if (markPreviousCleared && i < index) state.cleared[id] = true;
    }
  }
  if (!hadSave) {
    unlockThrough(DUNGEON_ORDER.indexOf(currentDungeon), true);
    try {
      if (Records.load().clears > 0) {
        state.cleared.field = true;
        unlockThrough(1, false);
      }
      var best = Ranking.load().best;
      if (best && best.bossKills > 0 && best.dungeon) {
        DUNGEON_ORDER.forEach(function (id, i) {
          if (DUNGEONS[id].name === best.dungeon) {
            state.cleared[id] = true;
            unlockThrough(Math.min(DUNGEON_ORDER.length - 1, i + 1), true);
          }
        });
      }
    } catch (err) {
      /* 기록을 못 읽으면 선택 던전까지만 유지 */
    }
  }
  // 순서 무결성: 뒤 던전이 열려 있으면 앞 던전도 열려 있어야 하고,
  // 클리어한 던전의 다음 던전은 열려 있어야 한다.
  var highest = 0;
  state.unlocked.forEach(function (id) {
    highest = Math.max(highest, DUNGEON_ORDER.indexOf(id));
  });
  unlockThrough(highest, false);
  DUNGEON_ORDER.forEach(function (id, i) {
    if (state.cleared[id])
      unlockThrough(Math.min(DUNGEON_ORDER.length - 1, i + 1), false);
  });
  state.unlocked.sort(function (a, b) {
    return DUNGEON_ORDER.indexOf(a) - DUNGEON_ORDER.indexOf(b);
  });
  if (state.pendingUnlock && state.unlocked.indexOf(state.pendingUnlock) < 0) {
    state.pendingUnlock = null;
  }
  return saveProgress(state);
}
var progressState = loadProgress();
function isDungeonUnlocked(id) {
  return progressState.unlocked.indexOf(id) >= 0;
}
function highestUnlockedDungeon() {
  return progressState.unlocked[progressState.unlocked.length - 1] || "field";
}
function nextDungeonId(id) {
  var i = DUNGEON_ORDER.indexOf(id);
  return i >= 0 && i < DUNGEON_ORDER.length - 1 ? DUNGEON_ORDER[i + 1] : null;
}
function previousDungeonId(id) {
  var i = DUNGEON_ORDER.indexOf(id);
  return i > 0 ? DUNGEON_ORDER[i - 1] : null;
}
function unlockNextDungeon(clearedId) {
  if (!DUNGEONS[clearedId]) return null;
  progressState.cleared[clearedId] = true;
  var next = nextDungeonId(clearedId),
    newly = null;
  if (next && !isDungeonUnlocked(next)) {
    progressState.unlocked.push(next);
    progressState.unlocked.sort(function (a, b) {
      return DUNGEON_ORDER.indexOf(a) - DUNGEON_ORDER.indexOf(b);
    });
    progressState.pendingUnlock = next;
    newly = next;
  }
  saveProgress(progressState);
  return newly;
}
function markPendingUnlockSeen(id) {
  if (progressState.pendingUnlock === id) {
    progressState.pendingUnlock = null;
    saveProgress(progressState);
  }
}
// 화살이 날아가는 최대 거리(px): 영웅 중심에서 사거리만큼만 가고
// 그 지점에서 사라진다. 생성 오프셋(34~36*SF)도 이 거리 안에 포함해
// 투사체별 이동 거리(traveled) 누적으로 재므로, 사거리 끝을 넘지
// 않는다. '화살 더 멀리' 카드로 archerRangeMul()이 오르면 소멸
// 지점도 같은 비율로 함께 멀어진다.
function archerArrowRange(range) {
  return range * archerRangeMul() * SF;
}
function heroMaxHp() {
  // 상점 영구 강화(체력)도 최대 체력에 포함된다
  return HERO_MAX_HP + jobBalance().hpBonus + mods.maxHpBonus + permHpBonus();
}
function magnetRadius() {
  // 무한 구간에서는 자석이 조금 넓어져 원거리 직업도 구슬을 덜 놓친다.
  // 상점 영구 강화(자석 범위)도 포함된다.
  return (
    BALANCE.magnetRadius +
    mods.magnetBonus +
    permMagnetBonus() +
    (endless ? 40 : 0)
  );
}
function skillDef(kind) {
  var def = kind === "job" ? jobBalance().skill : SKILLS[kind];
  // 땅찍기·필살기 동작: 네 직업 모두 직업 포즈 시트(pose 함수가 그림을
  // 교체한다). 프레임 이름은 포즈 이미지가 없을 때의 대체 동작이다.
  // 피해·쿨타임·지속시간은 SKILLS 원본 그대로다.
  if ((kind === "spin" || kind === "ult") && currentJob !== "mage") {
    var copy = {};
    Object.keys(def).forEach(function (k) {
      copy[k] = def[k];
    });
    copy.frames = currentJob === "bomber" ? "cast" : "attack";
    return copy;
  }
  // 별 마법(3번) 대체 스킬도 마법사가 아니면 공격 동작으로 시전한다.
  // 전사 회전 베기는 발동 뒤 0.9초 동안 캐릭터와 왕슬리퍼가 함께
  // 도는 연출이라 동작 시간만 그만큼 늘린다. 피해·쿨타임·범위와
  // 세 번 베는 타이밍은 기존과 같다.
  if (kind === "star" && currentJob !== "mage") {
    var copy2 = {};
    Object.keys(def).forEach(function (k) {
      copy2[k] = def[k];
    });
    copy2.frames = "attack";
    if (currentJob === "warrior") copy2.dur = copy2.fireAt + 0.9;
    return copy2;
  }
  // 방어 스킬(4번): 직업마다 쿨타임·준비 동작이 다르다. 짧게 막고
  // 빠져나오는 용도라 지속시간은 fireDefenseSkill의 상태가 따로 잰다.
  if (kind === "lime") {
    var copy3 = {};
    Object.keys(def).forEach(function (k) {
      copy3[k] = def[k];
    });
    if (currentJob === "warrior") {
      copy3.frames = "attack";
      copy3.dur = 0.62;
      copy3.fireAt = 0.16;
      copy3.cooldown = 6.5;
    } else if (currentJob === "archer") {
      copy3.frames = "attack";
      copy3.dur = 0.5;
      copy3.fireAt = 0.14;
      copy3.cooldown = 8.5;
    } else if (currentJob === "bomber") {
      copy3.frames = "cast";
      copy3.dur = 0.62;
      copy3.fireAt = 0.2;
      copy3.cooldown = 9.5;
    } else {
      // 마법사 순간이동: 빛을 모았다가 사라진다
      copy3.frames = "cast";
      copy3.dur = 0.52;
      copy3.fireAt = 0.22;
      copy3.cooldown = 7;
    }
    return copy3;
  }
  return def;
}
function effectiveCooldown(kind) {
  var cd = skillDef(kind).cooldown * mods.cdMul;
  if (kind === "lime") {
    // 방어 카드 상한 뒤 전환으로 쌓인 방어 전용 쿨타임 감소
    cd *= mods.defenseCdMul || 1;
    // 회전방패·연막은 지속시간보다 쿨타임이 짧아지면 무한 방어가
    // 되므로, 지금 지속시간 + 0.7초 아래로는 내려가지 않는다.
    if (currentJob === "archer") {
      cd = Math.max(cd, 2.4 * defensePower() + 0.7);
    } else if (currentJob === "bomber") {
      cd = Math.max(cd, 2.6 * defensePower() + 0.7);
    }
  }
  return cd;
}
// 방어 카드(mods.skillMul.lime)는 피해가 아니라 직업별 거리·시간을
// 키운다: 전사 돌진 거리 / 궁수 회전 시간 / 마법사 순간이동 거리 /
// 폭탄술사 연막 시간. 연막 반경도 함께 조금 넓어진다.
// 상한(DEFENSE_POWER_CAP)에서 멈춰 무한 방어가 되지 않는다.
function defensePower() {
  return Math.min(DEFENSE_POWER_CAP, mods.skillMul.lime || 1);
}
var cooldowns = { kick: 0, job: 0, star: 0, lime: 0, spin: 0, ult: 0 };
var transformed = false; // Lv.5 reached: ult unlocked + damage up (quiet, no show)
var transformT = 99; // seconds since the ult transform moment (burst anim)
var ultWingT = 99; // seconds since wings unfolded (ult cast only)
var ULT_WING_DUR = 1.5; // ult wings stay out this long, then fold away
var TRANSFORM_WING_DUR = 2.2; // ult transform wings linger with the banner
var wingDur = ULT_WING_DUR; // duration of the current wing unfold
var auraSparkT = 0; // rising-sparkle spawn timer
var screenFlash = 0; // soft white/gold flash (ult)
var ultTint = 0; // coloured ult wash (silver purple / boy dark blue)
var ultTintRgb = "139,92,246",
  ultTintDecay = 1;
var ultHits = []; // scheduled spin/ult impacts [{m, t, kind, fromX, fromY}]
var scheduledFx = []; // timed impact moments [{t, fn}] (폭발·착탄 연출)
var keys = {};
var joy = { active: false, id: null, x: 0, y: 0 };
