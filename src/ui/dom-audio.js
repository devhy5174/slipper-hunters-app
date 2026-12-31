// ============================================================
// src/ui/dom-audio.js
// DOM 요소 참조, 효과음 합성, 배경음악 재생/전환.
// 로딩 순서: index.html의 <script> 순서대로 실행되며 전역 변수를 공유한다.
// ============================================================
// ---------- DOM ----------
var arena = document.getElementById("arena");
var canvas = document.getElementById("gameCanvas");
var ctx = canvas.getContext("2d");
var heartsEl = document.getElementById("hearts");
var levelBadge = document.getElementById("levelBadge");
var expFill = document.getElementById("expFill");
var timerEl = document.getElementById("timer");
var waveLabel = document.getElementById("waveLabel");
var killCountEl = document.getElementById("killCount");
var coinCountEl = document.getElementById("coinCount");
var stageFillEl = document.getElementById("stageFill");
var stageProgressEl = document.getElementById("stageProgress");
var comboLabelEl = document.getElementById("comboLabel");
var levelOverlay = document.getElementById("levelOverlay");
var upgradeCardsEl = document.getElementById("upgradeCards");
var levelUpLevelEl = document.getElementById("levelUpLevel");
var levelHintEl = document.getElementById("levelHint");
var vignette = document.getElementById("damageVignette");
var titleOverlay = document.getElementById("titleOverlay");
var startOverlay = document.getElementById("startOverlay");
var jobOverlay = document.getElementById("jobOverlay");
var dexOverlay = document.getElementById("dexOverlay");
var pauseOverlay = document.getElementById("pauseOverlay");
var pauseBtn = document.getElementById("pauseBtn");
var dungeonOverlay = document.getElementById("dungeonOverlay");
var overOverlay = document.getElementById("overOverlay");
var bossBar = document.getElementById("bossBar");
var bossFill = document.getElementById("bossFill");
var bossNameEl = document.getElementById("bossName");
var bossBanner = document.getElementById("bossBanner");
var bannerTitle = document.getElementById("bannerTitle");
var bannerSub = document.getElementById("bannerSub");
var joystickEl = document.getElementById("joystick");
var joyKnob = document.getElementById("joyKnob");
var autoBtn = document.getElementById("autoBtn");
var skillBtns = {};
Array.prototype.forEach.call(document.querySelectorAll("[data-skill]"), function (b) {
  skillBtns[b.getAttribute("data-skill")] = b;
});

var heartSpans = [];
function renderHeartSlots(maxHearts) {
  // 최대 체력 강화로 하트가 늘어나면 슬롯도 같이 늘어난다
  heartsEl.innerHTML = "";
  heartSpans = [];
  for (var hi = 0; hi < maxHearts; hi++) {
    var hs = document.createElement("span");
    hs.className = "heart";
    hs.textContent = "♥";
    heartsEl.appendChild(hs);
    heartSpans.push(hs);
  }
  if (typeof hudCache !== "undefined" && hudCache) hudCache.hearts = -1;
}
renderHeartSlots(Math.round(HERO_MAX_HP / TOUCH_DAMAGE));

// ---------- cute synthesized sound (WebAudio, no audio files) ----------
// Everything is soft and round: jelly pops, boings, twinkles and
// music-box plucks. Even the boss, hurt and slam sounds stay cute —
// low sounds always carry a sparkly harmonic so phone speakers hear them.
// 배경음악과 효과음은 따로 켜고 끈다. 예전 단일 소리 설정
// (hy-mini-hunt-sound)이 있으면 둘 다 그 값을 물려받는다.
var SOUND_STORAGE_KEY = "hy-mini-hunt-sound";
var BGM_STORAGE_KEY = "hy-mini-hunt-bgm";
var SFX_STORAGE_KEY = "hy-mini-hunt-sfx";
var bgmOn = true, sfxOn = true;
try {
  var legacySound = window.localStorage.getItem(SOUND_STORAGE_KEY);
  var savedBgm = window.localStorage.getItem(BGM_STORAGE_KEY);
  var savedSfx = window.localStorage.getItem(SFX_STORAGE_KEY);
  bgmOn = savedBgm !== null ? savedBgm !== "off" : legacySound !== "off";
  sfxOn = savedSfx !== null ? savedSfx !== "off" : legacySound !== "off";
} catch (err) { /* storage unavailable: default on */ }
var bgmBtn = document.getElementById("bgmBtn");
var sfxBtn = document.getElementById("sfxBtn");
var audioCtx = null, masterGain = null, sfxGain = null, bgmGain = null, noiseBuffer = null;

function ensureAudio() {
  if (!audioCtx) {
    var AC = window.AudioContext || window.webkitAudioContext;
    if (!AC) return null;
    try { audioCtx = new AC(); } catch (err) { return null; }
    var comp = audioCtx.createDynamicsCompressor();
    comp.threshold.value = -18;
    comp.knee.value = 24;
    comp.ratio.value = 4;
    comp.connect(audioCtx.destination);
    masterGain = audioCtx.createGain();
    masterGain.gain.value = 0.85;
    masterGain.connect(comp);
    sfxGain = audioCtx.createGain();
    sfxGain.gain.value = sfxOn ? 0.9 : 0.0001;
    sfxGain.connect(masterGain);
    bgmGain = audioCtx.createGain();
    bgmGain.gain.value = 0;
    bgmGain.connect(masterGain);
    noiseBuffer = audioCtx.createBuffer(1, audioCtx.sampleRate, audioCtx.sampleRate);
    var data = noiseBuffer.getChannelData(0);
    for (var i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  }
  if (audioCtx.state === "suspended") {
    var p = audioCtx.resume();
    if (p && p.catch) p.catch(function () { /* stays silent until a tap */ });
  }
  return audioCtx;
}
// Browsers only allow audio after a user gesture: the first tap anywhere
// (character card, start button, joystick…) wakes the context up and
// lets the mp3 background music (intro Cozy Quest) start playing.
function unlockMusic() {
  musicUnlocked = true;
  ensureAudio();
  syncMusic();
}
document.addEventListener("pointerdown", unlockMusic);
document.addEventListener("keydown", unlockMusic);

// dest가 배경음악 게인이면 배경음악 설정, 아니면 효과음 설정을 따른다
function canPlay(dest) {
  return !!audioCtx && (dest && dest === bgmGain ? bgmOn : sfxOn);
}
// one soft oscillator note with a round attack and a gentle decay
function tone(o) {
  if (!canPlay(o.dest)) return;
  var t = o.at !== undefined ? o.at : audioCtx.currentTime + (o.delay || 0);
  var osc = audioCtx.createOscillator();
  var g = audioCtx.createGain();
  osc.type = o.type || "sine";
  osc.frequency.setValueAtTime(Math.max(30, o.freq), t);
  if (o.freqEnd) osc.frequency.exponentialRampToValueAtTime(Math.max(30, o.freqEnd), t + o.dur);
  var vol = o.vol || 0.1;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + (o.attack || 0.008));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  osc.connect(g);
  g.connect(o.dest || sfxGain);
  osc.start(t);
  osc.stop(t + o.dur + 0.05);
}
// filtered noise for soft whooshes (never raw: always band/low-passed)
function noiseFx(o) {
  if (!canPlay(o.dest) || !noiseBuffer) return;
  var t = o.at !== undefined ? o.at : audioCtx.currentTime + (o.delay || 0);
  var src = audioCtx.createBufferSource();
  src.buffer = noiseBuffer;
  src.loop = true;
  var filter = audioCtx.createBiquadFilter();
  filter.type = o.filter || "bandpass";
  filter.Q.value = o.q || 1.1;
  filter.frequency.setValueAtTime(o.freq || 800, t);
  if (o.freqEnd) filter.frequency.exponentialRampToValueAtTime(o.freqEnd, t + o.dur);
  var g = audioCtx.createGain();
  var vol = o.vol || 0.05;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + Math.min(0.05, o.dur * 0.35));
  g.gain.exponentialRampToValueAtTime(0.0001, t + o.dur);
  src.connect(filter);
  filter.connect(g);
  g.connect(o.dest || sfxGain);
  src.start(t);
  src.stop(t + o.dur + 0.05);
}
// music-box pluck: fundamental + a whisper of high harmonic
function pluck(freq, delay, vol, dur, at, dest) {
  tone({ freq: freq, dur: dur || 0.55, vol: vol || 0.07, delay: delay || 0, at: at, dest: dest });
  tone({ freq: freq * 3, dur: (dur || 0.55) * 0.45, vol: (vol || 0.07) * 0.28, delay: delay || 0, at: at, dest: dest });
}
function twinkle(notes, delay, vol, gap) {
  notes.forEach(function (f, i) {
    tone({ freq: f, dur: 0.34, vol: vol || 0.055, delay: (delay || 0) + i * (gap || 0.055) });
  });
}
// jelly pop: pitch drops fast with a soft round body
function pop(from, to, dur, vol, delay) {
  tone({ freq: from, freqEnd: to, dur: dur, vol: vol, delay: delay || 0 });
  tone({ freq: from * 2, freqEnd: to * 2, dur: dur * 0.6, vol: vol * 0.3, delay: delay || 0 });
}
// soft boing: pitch dips and springs back, never harsh
function boing(from, low, mid, dur, vol, delay) {
  if (!canPlay()) return;
  var t = audioCtx.currentTime + (delay || 0);
  var osc = audioCtx.createOscillator();
  var g = audioCtx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(from, t);
  osc.frequency.exponentialRampToValueAtTime(low, t + dur * 0.38);
  osc.frequency.exponentialRampToValueAtTime(mid, t + dur * 0.68);
  osc.frequency.exponentialRampToValueAtTime(low * 1.15, t + dur);
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(vol, t + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g);
  g.connect(sfxGain);
  osc.start(t);
  osc.stop(t + dur + 0.05);
}

var SFX = {
  blip: function (d) { tone({ freq: 880, freqEnd: 1318, dur: 0.1, vol: 0.06, delay: d }); },
  selectBrown: function (d) { pluck(1046.5, d, 0.07, 0.4); pluck(1568, d + 0.07, 0.06, 0.45); },
  selectSilver: function (d) { twinkle([1568, 2093, 2637], d, 0.05, 0.05); },
  selectBoy: function (d) { pluck(880, d, 0.07, 0.4); pluck(1318.5, d + 0.07, 0.06, 0.45); },
  selectBlonde: function (d) { twinkle([1760, 2349.3, 3136], d, 0.05, 0.05); },
  start: function (d) { [784, 1046.5, 1318.5].forEach(function (f, i) { pluck(f, d + i * 0.09, 0.08, 0.5); }); },
  waveUp: function (d) { pluck(880, d, 0.06, 0.4); pluck(1174.7, d + 0.1, 0.06, 0.45); },
  gameOver: function (d) { [784, 659.3, 523.3].forEach(function (f, i) { pluck(f, d + i * 0.16, 0.07, 0.6); }); },

  // 직업 스킬 시전/타격 소리는 직업마다 다르다 (발동 소리는 fireJobSkill)
  jobCast: function (d) {
    if (currentJob === "warrior") noiseFx({ freq: 380, freqEnd: 950, dur: 0.24, vol: 0.045, delay: d }); // 들어올리기
    else if (currentJob === "archer") { noiseFx({ freq: 900, freqEnd: 2100, dur: 0.18, vol: 0.035, q: 2, delay: d }); pluck(1174.7, d, 0.04, 0.2); } // 시위 당기기
    else if (currentJob === "mage") twinkle([1568, 2093, 2637], d, 0.06, 0.055); // 별 모으기
    else { noiseFx({ freq: 600, freqEnd: 1600, dur: 0.2, vol: 0.045, q: 1.4, delay: d }); pop(560, 860, 0.08, 0.04, d); } // 폭탄 던지기
  },
  jobHit: function (d) {
    if (currentJob === "warrior") {
      pop(340, 95, 0.18, 0.2, d);
      noiseFx({ filter: "lowpass", freq: 1000, dur: 0.07, vol: 0.05, delay: d });
    } else if (currentJob === "archer") {
      pop(620, 210, 0.12, 0.14, d);
      pluck(1760, d + 0.02, 0.035, 0.2);
    } else if (currentJob === "mage") {
      twinkle([2093, 2637], d, 0.05, 0.04);
      pop(560, 190, 0.14, 0.12, d);
    } else {
      pop(380, 110, 0.16, 0.16, d);
      noiseFx({ filter: "lowpass", freq: 850, dur: 0.08, vol: 0.05, delay: d });
    }
  },
  kickCast: function (d) { noiseFx({ freq: 450, freqEnd: 1900, dur: 0.2, vol: 0.06, delay: d }); },
  slipperThrow: function (d) {
    // 슬리퍼가 빙글빙글 돌며 날아가는 휘파람 + 발차기 휙
    noiseFx({ freq: 520, freqEnd: 2300, dur: 0.3, vol: 0.06, q: 1.6, delay: d });
    noiseFx({ freq: 2300, freqEnd: 900, dur: 0.22, vol: 0.032, q: 2, delay: d + 0.16 });
    pop(720, 1180, 0.09, 0.05, d);
  },
  slipperReturn: function (d) {
    pop(540, 240, 0.1, 0.07, d);          // soft landing pop at the foot…
    pluck(1318.5, d + 0.03, 0.035, 0.25); // …with a tiny happy ding
  },
  kickHit: function (d) {
    pop(380, 110, 0.18, 0.22, d);
    noiseFx({ filter: "lowpass", freq: 1100, dur: 0.08, vol: 0.06, delay: d });
    boing(640, 420, 760, 0.16, 0.045, d + 0.02); // jelly wobble squeak
    boing(980, 700, 1150, 0.12, 0.03, d + 0.05); // slipper bounce-off squeak
  },
  starCast: function (d) {
    if (currentJob === "warrior") { // 왕슬리퍼 들어올리기: 무거운 휙
      noiseFx({ freq: 340, freqEnd: 1050, dur: 0.34, vol: 0.06, q: 1.2, delay: d });
      twinkle([1318.5, 1760], d + 0.2, 0.04, 0.06);
    } else if (currentJob === "archer") { // 시위 당기기
      noiseFx({ freq: 900, freqEnd: 2300, dur: 0.24, vol: 0.04, q: 2, delay: d });
      pluck(1174.7, d, 0.04, 0.22);
    } else if (currentJob === "bomber") { // 심지 지글지글 + 뿌리기
      noiseFx({ filter: "highpass", freq: 3200, dur: 0.34, vol: 0.028, delay: d });
      noiseFx({ freq: 600, freqEnd: 1650, dur: 0.24, vol: 0.045, q: 1.4, delay: d + 0.14 });
      pop(560, 880, 0.09, 0.04, d + 0.16);
    } else { // 마법사: 기존 별 마법 시전음 그대로
      twinkle([1318.5, 1760, 2217.5, 2637], d, 0.055, 0.055);
    }
  },
  starHit: function (d) {
    if (currentJob === "warrior") { pop(380, 110, 0.14, 0.13, d); pluck(1568, d + 0.02, 0.03, 0.18); }
    else if (currentJob === "archer") { pop(760, 260, 0.1, 0.09, d); pluck(2093, d + 0.02, 0.03, 0.16); }
    else if (currentJob === "bomber") { pop(420, 120, 0.13, 0.12, d); noiseFx({ filter: "lowpass", freq: 900, dur: 0.06, vol: 0.04, delay: d }); }
    else { // 마법사 기존
      twinkle([2093, 2637, 3135.5], d, 0.06, 0.045);
      pop(900, 420, 0.12, 0.07, d);
    }
  },
  limeCast: function (d) {
    // 방어 스킬 시전음: 전사 방패 들어올리기 / 궁수 회전 바람 /
    // 마법사 빛 반짝이(기존 컬러빛 느낌) / 폭탄술사 심지 지글거림
    if (currentJob === "warrior") {
      noiseFx({ freq: 300, freqEnd: 900, dur: 0.22, vol: 0.06, q: 1.2, delay: d });
      pluck(1046.5, d + 0.05, 0.05, 0.45);
    } else if (currentJob === "archer") {
      noiseFx({ freq: 900, freqEnd: 2400, dur: 0.3, vol: 0.045, q: 2, delay: d });
      twinkle([1760, 2349.3], d + 0.06, 0.04, 0.05);
    } else if (currentJob === "bomber") { // 연막 심지 쉿 + 작은 펑 예고
      noiseFx({ filter: "highpass", freq: 2600, dur: 0.45, vol: 0.035, delay: d });
      pop(420, 760, 0.1, 0.05, d);
    } else {
      tone({ type: "triangle", freq: 720, freqEnd: 1568, dur: 0.15, vol: 0.07, delay: d });
      tone({ freq: 2093, dur: 0.2, vol: 0.04, delay: d + 0.08 });
      twinkle([2093, 2637, 3135.5], d + 0.1, 0.045, 0.05);
    }
  },
  limeHit: function (d) {
    // 방어 접촉음: 방패 쿵 / 회전 슬리퍼 팍 / 순간이동 반짝 / 연막 펑+쉿
    if (currentJob === "warrior") {
      pop(300, 80, 0.16, 0.16, d);
      noiseFx({ filter: "lowpass", freq: 900, dur: 0.07, vol: 0.05, delay: d });
    } else if (currentJob === "archer") {
      pop(760, 280, 0.1, 0.09, d);
      pluck(2093, d + 0.02, 0.03, 0.16);
    } else if (currentJob === "bomber") { // 연막 펑! + 연기 쉿 소리
      pop(520, 160, 0.14, 0.11, d);
      noiseFx({ freq: 1400, freqEnd: 5200, dur: 0.55, vol: 0.045, q: 0.8, delay: d + 0.02 });
    } else {
      tone({ type: "triangle", freq: 1568, freqEnd: 2093, dur: 0.14, vol: 0.08, delay: d });
      pop(760, 340, 0.11, 0.08, d);
      tone({ freq: 2637, dur: 0.22, vol: 0.035, delay: d + 0.05 });
    }
  },
  spinCast: function (d) {
    if (currentJob === "warrior") { // 왕슬리퍼 들어올리기: 무거운 휙 + 금빛 종
      noiseFx({ freq: 320, freqEnd: 1100, dur: 0.55, vol: 0.075, q: 1.2, delay: d });
      tone({ freq: 240, freqEnd: 520, dur: 0.55, vol: 0.04, delay: d, attack: 0.14 });
      twinkle([1318.5, 1760], d + 0.34, 0.045, 0.07);
    } else if (currentJob === "archer") { // 시위 당기기 + 하늘로 쏘는 휘파람
      noiseFx({ freq: 900, freqEnd: 2400, dur: 0.3, vol: 0.045, q: 2, delay: d });
      pluck(1174.7, d, 0.045, 0.25);
      noiseFx({ freq: 1800, freqEnd: 3400, dur: 0.34, vol: 0.04, q: 2.2, delay: d + 0.3 });
      twinkle([1760, 2349.3], d + 0.38, 0.04, 0.06);
    } else if (currentJob === "bomber") { // 심지 지글지글 + 던지기
      noiseFx({ filter: "highpass", freq: 3200, dur: 0.55, vol: 0.03, delay: d });
      noiseFx({ freq: 600, freqEnd: 1700, dur: 0.3, vol: 0.05, q: 1.4, delay: d + 0.28 });
      pop(560, 880, 0.09, 0.045, d + 0.3);
    } else { // 마법사: 기존 회전 땅찍기 시전음 그대로
      noiseFx({ freq: 500, freqEnd: 2600, dur: 0.6, vol: 0.07, q: 1.6, delay: d });
      tone({ freq: 320, freqEnd: 720, dur: 0.58, vol: 0.035, delay: d, attack: 0.12 });
    }
  },
  spinSlam: function (d) {
    if (currentJob === "warrior") { // 금빛 쿵! + 종소리 여운
      pop(260, 55, 0.5, 0.3, d);
      tone({ type: "triangle", freq: 160, freqEnd: 50, dur: 0.46, vol: 0.14, delay: d });
      noiseFx({ filter: "lowpass", freq: 900, dur: 0.22, vol: 0.09, delay: d });
      twinkle([1568, 2093, 2637, 3135.5], d + 0.04, 0.055, 0.045);
      pluck(1046.5, d + 0.1, 0.06, 0.6);
    } else if (currentJob === "archer") { // 화살비 후두둑 + 민트 반짝이
      noiseFx({ freq: 2400, freqEnd: 900, dur: 0.42, vol: 0.05, q: 1.6, delay: d });
      for (var ai = 0; ai < 6; ai++) pop(900 - ai * 70, 340, 0.09, 0.05, d + ai * 0.055);
      twinkle([2093, 2637, 3135.5], d + 0.08, 0.045, 0.05);
    } else if (currentJob === "bomber") { // 대폭발 펑!
      pop(300, 50, 0.55, 0.32, d);
      tone({ type: "triangle", freq: 170, freqEnd: 48, dur: 0.5, vol: 0.14, delay: d });
      noiseFx({ filter: "lowpass", freq: 750, dur: 0.34, vol: 0.12, delay: d });
      twinkle([1568, 2093, 2637], d + 0.06, 0.05, 0.05);
    } else { // 마법사: 기존 땅찍기 소리 그대로
      pop(300, 70, 0.42, 0.26, d);                       // round soft thump…
      tone({ type: "triangle", freq: 180, freqEnd: 60, dur: 0.38, vol: 0.12, delay: d });
      twinkle([1568, 2093, 2637, 3135.5], d + 0.05, 0.05, 0.05); // …plus sparkle
    }
  },
  spinHit: function (d) {
    if (currentJob === "warrior") { pop(380, 110, 0.14, 0.13, d); pluck(1568, d + 0.02, 0.03, 0.18); }
    else if (currentJob === "archer") { pop(760, 260, 0.1, 0.09, d); pluck(2093, d + 0.02, 0.03, 0.16); }
    else if (currentJob === "bomber") { pop(420, 120, 0.13, 0.12, d); noiseFx({ filter: "lowpass", freq: 900, dur: 0.06, vol: 0.04, delay: d }); }
    else pop(560, 220, 0.11, 0.09, d); // 마법사 기존
  },

  monsterDeath: function (d) {
    boing(620, 210, 380, 0.24, 0.13, d);               // jelly pop wobble
    twinkle([1568, 2093], d + 0.06, 0.045, 0.06);
  },
  fastDeath: function (d) {
    boing(980, 420, 760, 0.18, 0.11, d);               // tiny high squeak-pop
    twinkle([2093, 2637], d + 0.04, 0.04, 0.05);
  },
  tankDeath: function (d) {
    pop(240, 70, 0.32, 0.2, d);                        // round thud…
    boing(360, 150, 260, 0.3, 0.12, d + 0.03);         // …with a jelly wobble
    twinkle([1174.7, 1568], d + 0.1, 0.04, 0.06);
  },
  spitDeath: function (d) {
    pop(720, 260, 0.16, 0.13, d);                      // wet little pop
    boing(700, 300, 520, 0.22, 0.1, d + 0.04);
    twinkle([1760, 2217.5], d + 0.07, 0.04, 0.05);
  },
  spitShoot: function (d) {
    pop(520, 980, 0.13, 0.1, d);                       // puff-pop as the blob leaves
    tone({ freq: 1318.5, freqEnd: 880, dur: 0.12, vol: 0.035, delay: d + 0.03 });
  },
  spitSplat: function (d) { pop(600, 200, 0.14, 0.09, d); },
  heroHurt: function (d) { boing(540, 230, 360, 0.34, 0.15, d); },
  levelUp: function (d) { [1046.5, 1318.5, 1568].forEach(function (f, i) { pluck(f, d + i * 0.1, 0.085, 0.55); }); },
  transform: function (d) {
    noiseFx({ freq: 600, freqEnd: 3200, dur: 0.65, vol: 0.07, q: 1.4, delay: d }); // light whoosh up
    twinkle([1046.5, 1318.5, 1568, 2093, 2637], d + 0.05, 0.06, 0.09);            // rising sparkle
    [784, 1046.5, 1318.5].forEach(function (f, i) { pluck(f, d + 0.32 + i * 0.02, 0.075, 0.8); }); // warm chord
    pop(320, 90, 0.4, 0.16, d + 0.3);                                              // soft burst thump
  },
  ultCast: function (d) {
    if (currentJob === "warrior") { // 거대 왕슬리퍼 소환: 낮은 종 + 들어올리기
      noiseFx({ freq: 300, freqEnd: 1300, dur: 0.5, vol: 0.07, q: 1.2, delay: d });
      pluck(784, d, 0.07, 0.7); pluck(1046.5, d + 0.12, 0.06, 0.7);
      twinkle([1568, 2093, 2637], d + 0.2, 0.05, 0.07);
      return;
    }
    if (currentJob === "archer") { // 빛 화살 폭풍: 시위 + 하늘 휘파람 상승
      noiseFx({ freq: 1000, freqEnd: 3200, dur: 0.45, vol: 0.05, q: 2, delay: d });
      pluck(1318.5, d, 0.05, 0.3);
      twinkle([1760, 2349.3, 3135.5], d + 0.14, 0.05, 0.07);
      return;
    }
    if (currentJob === "bomber") { // 연쇄 대폭발: 심지 여럿 지글지글
      noiseFx({ filter: "highpass", freq: 3000, dur: 0.5, vol: 0.035, delay: d });
      pop(560, 900, 0.09, 0.045, d + 0.1);
      pop(640, 1020, 0.09, 0.04, d + 0.24);
      twinkle([1568, 2093], d + 0.3, 0.04, 0.06);
      return;
    }
    // 마법사: 캐릭터별 기존 필살기 시전음 그대로
    noiseFx({ freq: 500, freqEnd: 2800, dur: 0.5, vol: 0.06, q: 1.5, delay: d });
    if (currentChar === "silver") twinkle([1568, 2093, 2637, 3135.5], d, 0.05, 0.08); // moonlight chime
    else if (currentChar === "boy") {                                                  // electric crackle rise
      noiseFx({ filter: "highpass", freq: 2600, dur: 0.34, vol: 0.035, delay: d });
      twinkle([1174.7, 1568, 2093, 2637], d, 0.045, 0.07);
    }
    else twinkle([1318.5, 1568, 2093, 2637], d, 0.055, 0.08);                        // gold bell rise
  },
  ultHit: function (d) {
    if (currentJob === "warrior") { pop(340, 95, 0.16, 0.15, d); pluck(1318.5, d + 0.02, 0.035, 0.22); }
    else if (currentJob === "archer") { pop(820, 280, 0.12, 0.11, d); twinkle([2349.3, 3135.5], d + 0.02, 0.04, 0.04); }
    else if (currentJob === "bomber") { pop(400, 105, 0.15, 0.14, d); noiseFx({ filter: "lowpass", freq: 850, dur: 0.07, vol: 0.045, delay: d }); }
    else { // 마법사 기존
      pop(620, 200, 0.16, 0.12, d);
      twinkle([2093, 2637], d + 0.03, 0.04, 0.05);
    }
  },
  ultSlam: function (d) {
    if (currentJob === "warrior") { // 거대 왕슬리퍼 쾅!!
      pop(220, 45, 0.65, 0.34, d);
      tone({ type: "triangle", freq: 140, freqEnd: 42, dur: 0.6, vol: 0.16, delay: d });
      noiseFx({ filter: "lowpass", freq: 800, dur: 0.3, vol: 0.12, delay: d });
      twinkle([1318.5, 1760, 2349.3, 3135.5], d + 0.05, 0.06, 0.05);
      pluck(784, d + 0.12, 0.07, 0.8); pluck(1046.5, d + 0.2, 0.06, 0.8);
      return;
    }
    if (currentJob === "archer") { // 화살 폭풍이 쏟아지는 소리
      noiseFx({ freq: 2800, freqEnd: 800, dur: 0.7, vol: 0.06, q: 1.5, delay: d });
      for (var ui = 0; ui < 8; ui++) pop(980 - ui * 65, 320, 0.09, 0.045, d + ui * 0.07);
      twinkle([2093, 2637, 3135.5], d + 0.1, 0.05, 0.06);
      return;
    }
    if (currentJob === "bomber") { // 첫 대폭발 (이후 연쇄는 basicBomb)
      pop(280, 48, 0.6, 0.32, d);
      tone({ type: "triangle", freq: 160, freqEnd: 45, dur: 0.55, vol: 0.15, delay: d });
      noiseFx({ filter: "lowpass", freq: 720, dur: 0.36, vol: 0.13, delay: d });
      twinkle([1568, 2093, 2637], d + 0.06, 0.05, 0.05);
      return;
    }
    // 마법사 기존
    pop(280, 65, 0.5, 0.24, d);
    tone({ type: "triangle", freq: 170, freqEnd: 58, dur: 0.45, vol: 0.11, delay: d });
    twinkle([1568, 2093, 2637, 3135.5], d + 0.06, 0.05, 0.06);
  },

  bossAppear: function (d) {
    pop(210, 75, 0.34, 0.22, d);                       // cute low drum
    pop(190, 70, 0.3, 0.18, d + 0.22);
    twinkle([880, 1174.7, 880], d + 0.1, 0.05, 0.13); // twinkle warning
  },
  bossLeap: function (d) { boing(300, 520, 700, 0.3, 0.07, d); },
  bossLand: function (d) {
    pop(260, 65, 0.34, 0.24, d);                       // round thud
    tone({ freq: 520, freqEnd: 260, dur: 0.14, vol: 0.05, delay: d });
  },
  queenAppear: function (d) {
    pop(240, 90, 0.3, 0.18, d);                        // cute low drum…
    twinkle([1174.7, 1568, 2093], d + 0.12, 0.055, 0.09); // …with a royal twinkle
  },
  queenThrow: function (d) {
    pop(560, 1050, 0.13, 0.11, d);                     // puff-pop, three blobs out
    pop(700, 1150, 0.11, 0.07, d + 0.05);
    tone({ freq: 1568, freqEnd: 1046.5, dur: 0.12, vol: 0.035, delay: d + 0.03 });
  },
  queenSummon: function (d) {
    twinkle([1318.5, 1760, 2217.5, 2637], d, 0.06, 0.07); // summoning sparkle
    boing(500, 300, 620, 0.22, 0.07, d + 0.18);        // small jellies pop in
  },
  coinPickup: function (d) { pluck(1568, d, 0.045, 0.28); pluck(2093, d + 0.05, 0.04, 0.32); },
  heartPickup: function (d) { [1046.5, 1318.5].forEach(function (f, i) { pluck(f, d + i * 0.08, 0.07, 0.45); }); },
  expPickup: function (d) { tone({ freq: 1318.5, freqEnd: 1760, dur: 0.07, vol: 0.025, delay: d }); },
  selectJob: function (d) { pluck(880, d, 0.07, 0.4); pluck(1174.7, d + 0.07, 0.06, 0.45); pluck(1568, d + 0.14, 0.05, 0.5); },
  basicWarrior: function (d) {
    // 부웅: 무거운 바람이 크게 지나가는 소리 (저역 스윕 + 고역 꼬리)
    noiseFx({ freq: 240, freqEnd: 1050, dur: 0.27, vol: 0.1, q: 1.1, delay: d });
    noiseFx({ freq: 1500, freqEnd: 520, dur: 0.2, vol: 0.04, q: 1.4, delay: d + 0.06 });
    tone({ type: "triangle", freq: 190, freqEnd: 92, dur: 0.22, vol: 0.05, delay: d });
    pop(420, 140, 0.16, 0.13, d + 0.07);
  },
  warriorThump: function (d) { // 휘두르기가 맞았을 때 쿵
    pop(300, 72, 0.24, 0.2, d);
    tone({ type: "triangle", freq: 150, freqEnd: 58, dur: 0.22, vol: 0.1, delay: d });
    noiseFx({ filter: "lowpass", freq: 850, dur: 0.1, vol: 0.06, delay: d });
  },
  warriorSlam: function (d) { // 직업 스킬 내려찍기: 큰 부웅 + 쿵!
    noiseFx({ freq: 210, freqEnd: 1250, dur: 0.34, vol: 0.12, q: 1.1, delay: d });
    noiseFx({ freq: 1700, freqEnd: 480, dur: 0.24, vol: 0.05, q: 1.4, delay: d + 0.08 });
    pop(280, 58, 0.36, 0.27, d + 0.1);
    tone({ type: "triangle", freq: 165, freqEnd: 52, dur: 0.34, vol: 0.13, delay: d + 0.1 });
    noiseFx({ filter: "lowpass", freq: 900, dur: 0.16, vol: 0.08, delay: d + 0.1 });
    twinkle([1568, 2093], d + 0.16, 0.04, 0.05);
  },
  warriorOrbit: function (d) { // 회전 베기 한 바퀴마다 부웅
    noiseFx({ freq: 320, freqEnd: 1350, dur: 0.26, vol: 0.075, q: 1.2, delay: d });
    noiseFx({ freq: 1400, freqEnd: 560, dur: 0.18, vol: 0.032, q: 1.5, delay: d + 0.1 });
  },
  basicArcher: function (d) {
    // 활 시위 튕김(팅) + 화살이 바람을 가르는 소리(슉)
    tone({ type: "triangle", freq: 392, freqEnd: 294, dur: 0.14, vol: 0.06, delay: d });
    tone({ type: "triangle", freq: 784, freqEnd: 587, dur: 0.1, vol: 0.028, delay: d });
    noiseFx({ filter: "highpass", freq: 2600, dur: 0.05, vol: 0.035, delay: d }); // 시위 스냅
    noiseFx({ freq: 2600, freqEnd: 1150, dur: 0.3, vol: 0.042, q: 2.2, delay: d + 0.02 }); // 화살 바람
    pluck(1568, d, 0.032, 0.2);
  },
  archerPierce: function (d) { // 관통 화살 한 발: 굵은 시위 한 번 + 묵직한 바람
    SFX.basicArcher(d);
    tone({ type: "triangle", freq: 196, freqEnd: 131, dur: 0.2, vol: 0.07, delay: d });
    noiseFx({ freq: 1800, freqEnd: 700, dur: 0.38, vol: 0.05, q: 1.6, delay: d + 0.02 });
  },
  archerBarrage: function (d) { // 빛화살 난사(3~7발): 빠르게 이어지는 시위 소리
    for (var bi2 = 0; bi2 < 7; bi2++) {
      tone({ type: "triangle", freq: 440 + bi2 * 36, freqEnd: 330 + bi2 * 24,
             dur: 0.1, vol: 0.038, delay: d + bi2 * 0.045 });
      noiseFx({ freq: 2800, freqEnd: 1300, dur: 0.2, vol: 0.026, q: 2.2, delay: d + bi2 * 0.045 });
    }
  },
  arrowHit: function (d) { // 화살이 꽂히는 팍 소리
    pop(700, 240, 0.1, 0.1, d);
    noiseFx({ filter: "bandpass", freq: 1500, q: 1.2, dur: 0.06, vol: 0.04, delay: d });
    pluck(2093, d + 0.015, 0.025, 0.14);
  },
  basicMage: function (d) { twinkle([2637, 2217.5, 1760, 1318.5], d, 0.05, 0.07); },
  mageStarRain: function (d) { // 강화 별비: 반짝이가 쏟아지는 소리
    twinkle([3135.5, 2637, 2217.5, 1760, 1318.5], d, 0.055, 0.07);
    noiseFx({ filter: "highpass", freq: 4200, dur: 0.55, vol: 0.02, delay: d });
    pluck(1046.5, d + 0.3, 0.05, 0.6);
  },
  starLaunch: function (d) { // 유도 별 발사: 반짝이며 날아가는 소리
    twinkle([1760, 2349.3, 3135.5], d, 0.05, 0.05);
    noiseFx({ freq: 1400, freqEnd: 3000, dur: 0.3, vol: 0.032, q: 2, delay: d });
  },
  basicMageHit: function (d) {
    pop(520, 160, 0.3, 0.18, d);
    twinkle([2093, 2637, 3135.5], d + 0.03, 0.055, 0.05);
  },
  basicBombThrow: function (d) {
    noiseFx({ freq: 700, freqEnd: 1800, dur: 0.24, vol: 0.05, q: 1.4, delay: d });
    pop(600, 900, 0.09, 0.045, d);
  },
  basicBomb: function (d) {
    // 펑! 저역 쿵 + 폭발 노이즈 + 불꽃 지글거림
    pop(320, 50, 0.46, 0.3, d);
    tone({ type: "triangle", freq: 155, freqEnd: 44, dur: 0.42, vol: 0.15, delay: d });
    noiseFx({ filter: "lowpass", freq: 780, dur: 0.34, vol: 0.12, delay: d });
    noiseFx({ filter: "highpass", freq: 2800, dur: 0.16, vol: 0.03, delay: d + 0.02 });
    twinkle([1568, 2093], d + 0.05, 0.04, 0.05);
  },
  bombBlast: function (d) {
    pop(340, 60, 0.45, 0.26, d);
    noiseFx({ filter: "lowpass", freq: 900, dur: 0.3, vol: 0.09, delay: d });
    twinkle([1568, 2093, 2637], d + 0.04, 0.05, 0.05);
  },
  upgradePick: function (d) { [784, 1046.5, 1568].forEach(function (f, i) { pluck(f, d + i * 0.07, 0.075, 0.5); }); },
  eventWarn: function (d) { pluck(880, d, 0.07, 0.4); pluck(880, d + 0.14, 0.07, 0.4); pluck(1174.7, d + 0.28, 0.07, 0.5); },
  stageClear: function (d) { [523.3, 659.3, 784, 1046.5, 1318.5].forEach(function (f, i) { pluck(f, d + i * 0.12, 0.085, 0.7); }); },
  bossDeath: function (d) {
    boing(520, 160, 320, 0.4, 0.16, d);
    [1046.5, 1318.5, 1568, 2093, 2637].forEach(function (f, i) { pluck(f, d + 0.08 + i * 0.1, 0.08, 0.6); });
  }
};
// overlapping hits are throttled per sound so crowds stay cute, not noisy
var SFX_GAP_MS = { expPickup: 120, coinPickup: 90, jobHit: 90, kickHit: 110, starHit: 90, limeHit: 90, spinHit: 120, ultHit: 130, basicWarrior: 160, basicArcher: 140, basicMageHit: 85, basicBomb: 95, arrowHit: 90, warriorThump: 150, warriorOrbit: 220, monsterDeath: 110, fastDeath: 110, tankDeath: 140, spitDeath: 110, spitShoot: 160, queenThrow: 160, heroHurt: 250 };
var sfxLastAt = {};
function playSfx(name, delay) {
  if (!sfxOn) return;
  ensureAudio();
  if (!canPlay() || !SFX[name]) return;
  var gap = SFX_GAP_MS[name] || 0;
  var now = Date.now();
  if (gap && sfxLastAt[name] && now - sfxLastAt[name] < gap) return;
  sfxLastAt[name] = now;
  SFX[name](delay || 0);
}

// ----- 던전별 오케스트라 BGM (코드 생성) -----
// 던전 다섯 곳 모두 mp3 곡을 쓰므로 이 코드 곡은 평소엔 재생되지
// 않는다 (전환은 아래 syncMusic이 담당).
// 캐릭터는 귀엽지만 음악은 웅장하게: 금관 멜로디 + 현악 패드 +
// 베이스 + 팀파니/타악기를 8분음표 스텝 시퀀서로 가볍게 돌린다.
// 던전마다 조성·템포·멜로디·타악기 패턴이 다르다. 보스가 등장하면
// 던전 곡을 멈추고 보스 mp3(Tiny Titans)로 바뀌고, 보스를 처치하면
// 다시 던전 곡으로 돌아온다.
// 동시 오실레이터는 한 자릿수 수준이라 모바일에서도 끊기지 않는다.
function mf(midi) { return 440 * Math.pow(2, (midi - 69) / 12); }
var BGM_THEMES = {
  // 라임 들판: C장조, 밝고 웅장한 모험 (금관 팡파레)
  field: { bpm: 112, drums: "march",
    bass: [48, 53, 45, 43],
    pad: [[55,60,64],[53,57,60],[57,60,64],[55,59,62]],
    melody: [76,79,84,79,81,79,76,74, 77,81,84,81,79,77,76,74,
             76,79,81,76,84,83,81,79, 74,79,83,86,84,79,76,0] },
  // 해적 바다: D단조 항해풍 (3+3+2 리듬, 흔들리는 멜로디)
  pirate: { bpm: 104, drums: "sail",
    bass: [38, 46, 41, 45],
    pad: [[57,62,65],[58,62,65],[57,60,65],[57,61,64]],
    melody: [74,77,81,77,76,74,73,74, 74,77,82,81,79,77,76,74,
             77,81,84,81,82,81,79,77, 76,73,76,81,86,85,86,0] },
  // 좀비 묘지: A단조, 느리고 무겁게 (종소리 멜로디 + 심장박동 팀파니)
  zombie: { bpm: 76, drums: "heart", bell: true,
    bass: [45, 41, 38, 40],
    pad: [[57,60,64],[53,57,60],[57,62,65],[52,56,59]],
    melody: [69,0,72,0,76,0,74,0, 72,0,69,0,65,0,67,0,
             69,0,74,0,77,0,76,0, 75,0,76,0,71,0,0,0] },
  // 용의 화산: E단조, 빠르고 강렬하게 (현악 오스티나토 상시)
  volcano: { bpm: 138, drums: "drive", ostinato: true,
    bass: [40, 40, 36, 38],
    pad: [[52,55,59],[52,55,59],[48,52,55],[50,54,57]],
    melody: [76,76,79,76,83,81,79,78, 76,76,79,83,86,83,81,79,
             84,83,81,79,76,79,81,83, 86,84,83,81,83,0,88,0] },
  // 신발장: F장조, 코믹하지만 웅장하게 (움파 베이스 + 피치카토 + 우드블록)
  shoe: { bpm: 118, drums: "oompah", pizz: true,
    bass: [41, 46, 48, 41],
    pad: [[53,57,60],[58,62,65],[55,60,64],[53,57,60]],
    melody: [77,81,84,81,77,74,77,81, 82,81,77,74,70,74,77,82,
             84,83,82,81,79,76,79,84, 81,77,74,77,84,0,77,0] }
};
// 보스전 전용 곡: D단조(i-VI-iv-V), 느리고 무거운 행진. 낮은 금관
// 멜로디가 길게 울고, 마디마다 종이 울리며 팀파니가 쿵쿵 받친다.
// 던전 곡보다 낮고 느려서 등장 순간 분위기가 확 바뀐다.
var BGM_BOSS_THEME = { bpm: 96, drums: "boss",
  bass: [38, 46, 43, 45],
  pad: [[50,53,57],[46,50,53],[55,58,62],[49,52,57]],
  melody: [62,0,65,0,69,0,65,0, 70,0,69,0,65,0,62,0,
           67,0,70,0,74,0,70,0, 73,0,69,0,64,0,0,0] };
var bgmTimer = null, bgmStep = 0, bgmNextTime = 0, bgmBoss = false;
// 오케스트라 한 음: 오실레이터(+코러스 디튠) -> 로우패스 -> 게인
function bgmNote(midi, at, dur, vol, type, cutoff, attack, chorus) {
  if (!canPlay()) return;
  var filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = cutoff || 1600;
  filter.Q.value = 0.6;
  var g = audioCtx.createGain();
  g.gain.setValueAtTime(0.0001, at);
  g.gain.exponentialRampToValueAtTime(vol, at + (attack || 0.03));
  g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol * 0.55), at + dur * 0.7);
  g.gain.exponentialRampToValueAtTime(0.0001, at + dur);
  filter.connect(g);
  g.connect(bgmGain);
  var count = chorus ? 2 : 1;
  for (var i = 0; i < count; i++) {
    var osc = audioCtx.createOscillator();
    osc.type = type || "sawtooth";
    osc.frequency.value = mf(midi);
    if (chorus) osc.detune.value = i === 0 ? -5 : 5;
    osc.connect(filter);
    osc.start(at);
    osc.stop(at + dur + 0.05);
  }
}
function bgmDrum(kind, at, vol) {
  if (kind === "timpani") {
    tone({ freq: 118, freqEnd: 49, dur: 0.32, vol: vol, at: at, dest: bgmGain, attack: 0.006 });
    noiseFx({ filter: "lowpass", freq: 420, dur: 0.14, vol: vol * 0.35, at: at, dest: bgmGain });
  } else if (kind === "snare") {
    noiseFx({ filter: "bandpass", freq: 1900, q: 0.8, dur: 0.13, vol: vol, at: at, dest: bgmGain });
    tone({ type: "triangle", freq: 196, freqEnd: 150, dur: 0.09, vol: vol * 0.5, at: at, dest: bgmGain });
  } else if (kind === "hat") {
    noiseFx({ filter: "highpass", freq: 7200, dur: 0.045, vol: vol, at: at, dest: bgmGain });
  } else if (kind === "wood") {
    tone({ freq: 920, freqEnd: 640, dur: 0.07, vol: vol, at: at, dest: bgmGain, attack: 0.004 });
  }
}
function scheduleBgm() {
  if (!bgmOn || (state !== "playing" && state !== "levelup") || !audioCtx) { stopBgm(); return; }
  // 보스전은 mp3(Tiny Titans)가 맡는다. 코드 곡은 바로 멈추고
  // syncMusic이 보스곡으로 전환한다.
  if (bossAlive()) { stopSynthBgm(); return; }
  if (audioCtx.state !== "running") { bgmNextTime = audioCtx.currentTime + 0.06; return; }
  while (bgmNextTime < audioCtx.currentTime + 0.28) {
    // 보스 등장/처치는 다음 스텝에서 바로 곡을 바꾼다. 새 곡은 처음
    // 마디부터 시작해 등장 순간부터 분위기가 잡힌다. 이미 예약된
    // 0.28초 분량의 이전 곡은 게인이 부드럽게 넘어가며 겹쳐 사라진다.
    var wantBoss = bossAlive();
    if (wantBoss !== bgmBoss) {
      bgmBoss = wantBoss;
      bgmStep = 0;
      bgmGain.gain.setTargetAtTime(bgmBoss ? 0.72 : 0.52, audioCtx.currentTime, 0.35);
    }
    var theme = bgmBoss ? BGM_BOSS_THEME
                        : (BGM_THEMES[currentDungeon] || BGM_THEMES.field);
    var step = bgmStep % 32;
    var bar = Math.floor(step / 8);
    var inBar = step % 8;
    var at = bgmNextTime;
    var stepDur = 60 / theme.bpm / 2;
    var bassMidi = theme.bass[bar];
    // 현악 패드: 마디마다 코드 3음 길게 (보스전은 더 낮고 두껍게)
    if (inBar === 0) {
      theme.pad[bar].forEach(function (m) {
        bgmNote(m, at, stepDur * 8.4, bgmBoss ? 0.026 : 0.016, "sawtooth",
                bgmBoss ? 720 : 950, stepDur * 1.6, true);
      });
      if (bgmBoss) {
        bgmDrum("timpani", at, 0.15); // 마디 머리 큰 팀파니
        pluck(mf(bassMidi + 24), 0, 0.04, 1.7, at, bgmGain); // 울리는 종
      }
    }
    // 베이스: 신발장은 움파(루트-5도), 나머지는 루트 중심
    if (theme.drums === "oompah") {
      if (inBar % 2 === 0) {
        bgmNote(bassMidi + (inBar % 4 === 2 ? 7 : 0), at, stepDur * 1.7,
                0.055, "triangle", 700, 0.02, false);
      }
      if (theme.pizz && (inBar === 2 || inBar === 6)) {
        theme.pad[bar].forEach(function (m) {
          bgmNote(m + 12, at, stepDur * 0.9, 0.02, "triangle", 2200, 0.008, false);
        });
      }
    } else if (inBar === 0 || inBar === 4) {
      bgmNote(bassMidi, at, stepDur * 3.4, bgmBoss ? 0.068 : 0.052,
              "triangle", 650, 0.025, false);
      bgmNote(bassMidi + 12, at, stepDur * 2.2, 0.016, "sine", 900, 0.03, false);
    } else if (bgmBoss && (inBar === 2 || inBar === 6)) {
      // 보스전 베이스 행진: 한 박마다 루트를 쿵쿵 밟는다
      bgmNote(bassMidi, at, stepDur * 1.9, 0.06, "triangle", 600, 0.02, false);
    } else if (inBar === 6 && theme.drums !== "heart") {
      bgmNote(bassMidi + 7, at, stepDur * 1.6, 0.04, "triangle", 650, 0.02, false);
    }
    // 멜로디: 금관(톱니+로우패스), 좀비 묘지는 종소리
    var note = theme.melody[step];
    if (note) {
      if (bgmBoss) {
        // 낮은 금관 합주: 길게 끌고 한 옥타브 아래가 같이 울린다
        bgmNote(note, at, stepDur * 2.15, 0.06, "sawtooth", 1500, 0.055, true);
        bgmNote(note - 12, at, stepDur * 2.15, 0.028, "sawtooth", 850, 0.06, true);
      } else if (theme.bell) {
        pluck(mf(note), 0, 0.05, 1.1, at, bgmGain);
        bgmNote(note - 12, at, stepDur * 3, 0.02, "sawtooth", 800, 0.08, true);
      } else {
        bgmNote(note, at, stepDur * 1.85, 0.046, "sawtooth", 2100, 0.035, true);
      }
    }
    // 현악 오스티나토: 화산 던전 상시. 보스전은 낮은 현 펄스가
    // 엇박으로 깔려 심장박동처럼 긴장을 유지한다.
    if (bgmBoss) {
      if (inBar % 2 === 1) {
        bgmNote(bassMidi + 12, at, stepDur * 0.9, 0.02, "sawtooth", 680, 0.014, false);
      }
    } else if (theme.ostinato) {
      bgmNote(bassMidi + 24 + (inBar % 2 ? 7 : 0), at, stepDur * 0.92,
              0.02, "sawtooth", 1700, 0.012, false);
    }
    // 타악기 패턴 (던전별)
    if (theme.drums === "march") {
      if (inBar === 0 || inBar === 4) bgmDrum("timpani", at, 0.085);
      if (inBar === 2 || inBar === 6) bgmDrum("snare", at, 0.032);
    } else if (theme.drums === "sail") {
      if (inBar === 0 || inBar === 3 || inBar === 6) bgmDrum("timpani", at, 0.08);
      if (inBar === 2 || inBar === 5) bgmDrum("hat", at, 0.02);
    } else if (theme.drums === "heart") {
      if (inBar === 0) bgmDrum("timpani", at, 0.1);
      if (inBar === 1) bgmDrum("timpani", at, 0.055);
      if (inBar === 4) bgmDrum("timpani", at, 0.07);
    } else if (theme.drums === "drive") {
      if (inBar % 2 === 0) bgmDrum("timpani", at, 0.09);
      if (inBar === 2 || inBar === 6) bgmDrum("snare", at, 0.04);
      bgmDrum("hat", at, inBar % 2 ? 0.016 : 0.01);
    } else if (theme.drums === "oompah") {
      if (inBar === 0) bgmDrum("timpani", at, 0.085);
      if (inBar % 2 === 1) bgmDrum("wood", at, 0.028);
    } else if (theme.drums === "boss") {
      // 무거운 행진: 팀파니와 스네어만, 가벼운 하이햇은 없다
      if (inBar === 4) bgmDrum("timpani", at, 0.13);
      if (inBar === 2 || inBar === 6) bgmDrum("snare", at, 0.05);
      if (inBar === 7) bgmDrum("snare", at, 0.032);
    }
    bgmStep += 1;
    bgmNextTime += stepDur;
  }
}
// ----- mp3 배경음악 (직접 만든 곡) -----
// Cozy Quest: 인트로 타이틀·메뉴 화면. Map Quest: 라임 들판·신발장.
// Sailor's Haven: 해적 바다. Moonlight Graveyard: 좀비 묘지.
// Magma Keep: 용의 화산. Tiny Titans: 보스 등장 때만.
// 보스가 등장하면 던전 곡을 멈추고 처음부터 보스곡으로, 처치하면
// 다시 그 던전 곡으로 돌아온다.
function makeFileTrack(src, vol) {
  var el = new Audio(src);
  el.loop = true;
  el.preload = "auto";
  el.volume = 0;
  el._targetVol = vol;
  el._fadeTimer = null;
  el._fadeTarget = null;
  return el;
}
// 여섯 곡 다 약 -14.5 LUFS로 크게 녹음돼 있어 효과음 아래에 깔리게
// 낮춘다. 보스곡만 등장 임팩트를 위해 살짝 크게.
var cozyTrack = makeFileTrack("assets/audio/cozy-quest.mp3", 0.45);
var mapTrack = makeFileTrack("assets/audio/map-quest.mp3", 0.42);
var pirateTrack = makeFileTrack("assets/audio/sailors-haven.mp3", 0.42);
var zombieTrack = makeFileTrack("assets/audio/moonlight-graveyard.mp3", 0.42);
var volcanoTrack = makeFileTrack("assets/audio/magma-keep.mp3", 0.42);
var bossTrack = makeFileTrack("assets/audio/tiny-titans.mp3", 0.5);
var DUNGEON_TRACKS = { field: mapTrack, shoe: mapTrack,
                       pirate: pirateTrack, zombie: zombieTrack,
                       volcano: volcanoTrack };
var ALL_FILE_TRACKS = [cozyTrack, mapTrack, pirateTrack, zombieTrack,
                       volcanoTrack, bossTrack];
// 첫 터치·던전 전환·보스 등장에서 바로 재생되게 미리 불러둔다.
// 인트로(Cozy)와 라임 들판·신발장(Map)은 즉시, 나머지 던전·보스 곡은
// 첫 화면 로딩과 겹치지 않게 조금 뒤 차례로 받는다. 이미 재생 중이거나
// 받아둔 곡은 건드리지 않는다(load()가 재생을 끊지 않게).
function preloadTrack(el) {
  if (el.paused && el.readyState === 0) {
    try { el.load(); } catch (err) { /* 재생 시점에 다시 시도 */ }
  }
}
preloadTrack(cozyTrack);
preloadTrack(mapTrack);
[pirateTrack, zombieTrack, volcanoTrack, bossTrack].forEach(function (el, i) {
  setTimeout(function () { preloadTrack(el); }, 1200 + i * 600);
});
var musicMode = "none"; // none | cozy | field | shoe | pirate | zombie | volcano | boss | synth
var musicUnlocked = false; // 첫 터치/키 입력 전에는 자동재생이 막힌다

function fadeTrack(el, target, ms, pauseAtEnd) {
  if (el._fadeTimer && el._fadeTarget === target) return;
  if (el._fadeTimer) { clearInterval(el._fadeTimer); el._fadeTimer = null; }
  el._fadeTarget = target;
  var from = el.volume;
  if (Math.abs(from - target) < 0.01) {
    el.volume = target;
    el._fadeTarget = null;
    if (pauseAtEnd && target === 0) el.pause();
    return;
  }
  var steps = Math.max(1, Math.round(ms / 40));
  var i = 0;
  el._fadeTimer = setInterval(function () {
    i += 1;
    var v = from + (target - from) * (i / steps);
    el.volume = Math.max(0, Math.min(1, v));
    if (i >= steps) {
      clearInterval(el._fadeTimer);
      el._fadeTimer = null;
      el._fadeTarget = null;
      el.volume = target;
      if (pauseAtEnd && target === 0) el.pause();
    }
  }, 40);
}
function playTrack(el) {
  if (!musicUnlocked) return;
  fadeTrack(el, el._targetVol, 300, false);
  if (el.paused) {
    var p = el.play();
    if (p && p.catch) p.catch(function () { /* 다음 터치에서 다시 시도 */ });
  }
}
function pauseTrack(el) { fadeTrack(el, 0, 450, true); }

function desiredMusicMode() {
  if (!bgmOn || document.hidden || typeof state === "undefined") return "none";
  if (state === "playing" || state === "levelup") {
    if (bossAlive()) return "boss"; // 보스전은 던전 불문 Tiny Titans
    return DUNGEON_TRACKS[currentDungeon] ? currentDungeon : "synth";
  }
  if (state === "ready" || state === "over") return "cozy";
  return "none"; // paused, ending
}
function startSynthBgm() {
  if (!bgmOn || (state !== "playing" && state !== "levelup")) return;
  ensureAudio();
  if (!audioCtx || bgmTimer) return;
  bgmStep = 0;
  bgmBoss = false;
  bgmNextTime = audioCtx.currentTime + 0.08;
  bgmGain.gain.cancelScheduledValues(audioCtx.currentTime);
  bgmGain.gain.setTargetAtTime(0.52, audioCtx.currentTime, 0.25);
  bgmTimer = setInterval(scheduleBgm, 80);
  scheduleBgm();
}
function stopSynthBgm() {
  if (bgmTimer) { clearInterval(bgmTimer); bgmTimer = null; }
  bgmBoss = false;
  if (audioCtx && bgmGain) {
    bgmGain.gain.cancelScheduledValues(audioCtx.currentTime);
    bgmGain.gain.setTargetAtTime(0.0001, audioCtx.currentTime, 0.08);
  }
}
// 지금 상태에 맞는 곡 하나만 재생한다. 보스 등장/처치처럼 조용히
// 바뀌는 전환은 아래 감시 타이머가 잡고, 버튼 동작은 즉시 반영한다.
function trackForMode(mode) {
  if (mode === "cozy") return cozyTrack;
  if (mode === "boss") return bossTrack;
  return DUNGEON_TRACKS[mode] || null;
}
function syncMusic() {
  var want = desiredMusicMode();
  var wantTrack = trackForMode(want);
  if (want !== musicMode) {
    var prevMode = musicMode;
    musicMode = want;
    ALL_FILE_TRACKS.forEach(function (el) {
      if (el !== wantTrack) pauseTrack(el);
    });
    if (want !== "synth") stopSynthBgm();
    if (want === "boss") {
      // 보스가 등장할 때마다 처음부터 터지게 되감는다.
      // 일시정지·소리 껐다 켜기에서 돌아온 경우(prevMode none)는 이어서 재생.
      if (prevMode !== "none") {
        try { bossTrack.currentTime = 0; } catch (err) { /* 아직 로딩 중 */ }
      }
      playTrack(bossTrack);
    }
    else if (wantTrack) playTrack(wantTrack);
    else if (want === "synth") startSynthBgm();
  } else if (wantTrack && wantTrack.paused) playTrack(wantTrack);
  else if (want === "synth" && !bgmTimer) startSynthBgm();
}
setInterval(syncMusic, 150);
function startBgm() { syncMusic(); }
function stopBgm() {
  musicMode = "none";
  ALL_FILE_TRACKS.forEach(function (el) { pauseTrack(el); });
  stopSynthBgm();
}
document.addEventListener("visibilitychange", function () {
  if (document.hidden) { stopBgm(); bankRunCoins(); }
  else startBgm(); // 인트로/메뉴면 Cozy Quest, 게임 중이면 던전 곡으로 복귀
});
// 앱을 닫거나 다른 앱으로 넘어가도 이번 판 코인이 저장되게
window.addEventListener("pagehide", function () { bankRunCoins(); });

// HUD 음표(배경음악)·스피커(효과음) 버튼과 설정 토글을 한 번에 맞춘다
function updateSoundBtn() {
  [[bgmBtn, bgmOn, "배경음악"], [sfxBtn, sfxOn, "효과음"]].forEach(function (row) {
    var btn = row[0], on = row[1], label = row[2];
    if (!btn) return;
    btn.classList.toggle("muted", !on);
    btn.setAttribute("aria-pressed", on ? "true" : "false");
    btn.setAttribute("aria-label", label + (on ? " 끄기" : " 켜기"));
    btn.title = label + (on ? " 끄기" : " 켜기");
  });
  [["setBgmBtn", bgmOn, "배경음악"], ["setSfxBtn", sfxOn, "효과음"]].forEach(function (row) {
    var setBtn = document.getElementById(row[0]), on = row[1], label = row[2];
    if (!setBtn) return;
    setBtn.textContent = "";
    setBtn.classList.toggle("off", !on);
    setBtn.setAttribute("aria-pressed", on ? "true" : "false");
    setBtn.setAttribute("aria-label", label + (on ? " 설정 켜짐, 눌러서 끄기" : " 설정 꺼짐, 눌러서 켜기"));
  });
}
function toggleBgm() {
  bgmOn = !bgmOn;
  try { window.localStorage.setItem(BGM_STORAGE_KEY, bgmOn ? "on" : "off"); } catch (err) { /* ignore */ }
  updateSoundBtn();
  if (bgmOn) {
    musicUnlocked = true; // 켜는 탭 자체가 재생 허용 제스처다
    ensureAudio();
    startBgm(); // 인트로/메뉴면 Cozy Quest, 게임 중이면 던전 곡
  } else {
    stopBgm();
  }
}
function toggleSfx() {
  sfxOn = !sfxOn;
  try { window.localStorage.setItem(SFX_STORAGE_KEY, sfxOn ? "on" : "off"); } catch (err) { /* ignore */ }
  updateSoundBtn();
  if (audioCtx && sfxGain) { // 울리던 효과음도 바로 잦아들게
    sfxGain.gain.cancelScheduledValues(audioCtx.currentTime);
    sfxGain.gain.setTargetAtTime(sfxOn ? 0.9 : 0.0001, audioCtx.currentTime, 0.03);
  }
  if (sfxOn) {
    musicUnlocked = true;
    ensureAudio();
    playSfx("blip");
  }
}
bgmBtn.addEventListener("click", toggleBgm);
sfxBtn.addEventListener("click", toggleSfx);
updateSoundBtn();

