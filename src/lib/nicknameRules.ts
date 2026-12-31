// state.js의 NicknameRules를 TypeScript로 포팅

const BANNED = [
  "시발","씨발","씹할","시팔","씨팔","병신","븅신","지랄","좆","좃","존나",
  "썅","개새끼","개세끼","씹새끼","새끼","씹","미친놈","미친년","미친새끼",
  "미친개","또라이","등신","개놈","개년","개자식","쌍놈","쌍년","호로새끼",
  "후레자식","엠창","니미","애미","느금마","니엄마","아가리","염병","걸레",
  "창녀","섹스","자지","보지","꼬추","야동","포르노","음란","야한","강간",
  "자살","마약","대마초","필로폰","카지노","토토사이트","배팅","한남충",
  "김치녀","맘충","틀딱","급식충","fuck","fck","shit","bitch","btch",
  "asshole","bastard","pussy","whore","slut","sexy","nigger","nigga",
  "faggot","retard","porn","hentai","sibal","ssibal","byungsin",
  "byungshin","jiral","jonna","saekki",
];
const BANNED_TOKEN = ["ass","sex","dick","cock","cum","anal","rape","sht"];
const IMPERSONATE = [
  "운영자","관리자","고객센터","개발자","공식","admin","administrator",
  "official","hystudio","슬리퍼헌터스","slipperhunters","http","www",
];
const RESERVED_EXACT = [
  "gm","system","master","root","guest","게스트","null","undefined","test","테스트",
];
const KEYBOARD_MASH = ["asdf","qwerty","zxcv"];

function normOf(name: string) {
  return String(name || "").toLowerCase().replace(/\s+/g, "");
}
function squashed(name: string) {
  return String(name || "").toLowerCase().replace(/[^가-힣a-z]/g, "");
}

export function checkNickname(raw: string): { ok: true; name: string } | { ok: false; msg: string } {
  const name = String(raw || "").trim().replace(/\s+/g, " ");
  if (!name) return { ok: false, msg: "닉네임을 입력해줘." };
  if (name.length < 2 || name.length > 12) return { ok: false, msg: "닉네임은 2~12자로 만들어줘." };
  if (/[ㄱ-ㅎㅏ-ㅣ]/.test(name)) return { ok: false, msg: "자음·모음만으로는 닉네임을 만들 수 없어. 완성된 글자로 적어줘." };
  if (!/^[가-힣a-zA-Z0-9 _-]+$/.test(name)) return { ok: false, msg: "한글·영문·숫자·공백·_·-만 쓸 수 있어." };
  if (!/[가-힣a-zA-Z]/.test(name)) return { ok: false, msg: "숫자나 기호만으로는 닉네임을 만들 수 없어." };
  if (/\d{7,}/.test(name.replace(/[\s_-]/g, ""))) return { ok: false, msg: "전화번호 같은 긴 숫자는 닉네임에 넣을 수 없어." };
  const compact = name.replace(/\s/g, "");
  if (/([^0-9])\1{3,}/.test(compact) || /^(.{1,2})\1{2,}$/.test(compact))
    return { ok: false, msg: "같은 글자를 너무 반복한 닉네임은 쓸 수 없어." };

  const norm = normOf(name), sq = squashed(name);
  for (const mash of KEYBOARD_MASH)
    if (sq.includes(mash)) return { ok: false, msg: "막 친 것 같은 닉네임은 쓸 수 없어. 제대로 된 이름으로 해봐." };
  for (const r of RESERVED_EXACT)
    if (norm === r) return { ok: false, msg: "그 닉네임은 쓸 수 없어. 다른 이름으로 해봐." };
  for (const imp of IMPERSONATE)
    if (sq.includes(imp) || norm.includes(imp)) return { ok: false, msg: "운영자·공식 계정으로 보일 수 있거나 광고 같은 닉네임은 쓸 수 없어." };
  for (const banned of BANNED)
    if (sq.includes(banned)) return { ok: false, msg: "욕설·비속어가 들어간 닉네임은 쓸 수 없어." };
  const tokens = name.toLowerCase().split(/[^a-z]+/);
  for (const token of tokens)
    if (BANNED_TOKEN.includes(token)) return { ok: false, msg: "욕설·비속어가 들어간 닉네임은 쓸 수 없어." };

  return { ok: true, name };
}

const RANKING_KEY = "hy-slipper-hunters-ranking-v1";
const NICK_CHANGED_KEY = "hy-slipper-hunters-nick-changed";
const NICK_CHANGE_DAYS = 7;

export function getSavedNickname(): string {
  try {
    const raw = localStorage.getItem(RANKING_KEY);
    if (!raw) return "";
    const data = JSON.parse(raw);
    const result = checkNickname(data?.nickname);
    return result.ok ? result.name : "";
  } catch {
    return "";
  }
}

export function saveNickname(name: string) {
  try {
    const raw = localStorage.getItem(RANKING_KEY);
    const data = raw ? JSON.parse(raw) : {};
    data.nickname = name;
    localStorage.setItem(RANKING_KEY, JSON.stringify(data));
  } catch {
    // storage unavailable
  }
}

export function getNickLastChanged(): Date | null {
  try {
    const raw = localStorage.getItem(NICK_CHANGED_KEY);
    return raw ? new Date(raw) : null;
  } catch { return null; }
}

export function setNickLastChanged() {
  localStorage.setItem(NICK_CHANGED_KEY, new Date().toISOString());
}

// 닉네임 변경 가능 여부 — 처음이거나 7일 지났으면 true
export function canChangeNickname(): { ok: boolean; daysLeft: number } {
  const last = getNickLastChanged();
  if (!last) return { ok: true, daysLeft: 0 };
  const diff = Date.now() - last.getTime();
  const daysLeft = NICK_CHANGE_DAYS - Math.floor(diff / (1000 * 60 * 60 * 24));
  return daysLeft <= 0 ? { ok: true, daysLeft: 0 } : { ok: false, daysLeft };
}
