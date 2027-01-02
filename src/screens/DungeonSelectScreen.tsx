import { useState, useEffect } from 'react';
import type { NavigateFn } from '../types';

const PROGRESS_KEY = 'hy-slipper-hunters-progress-v1';

interface Progress {
  unlocked: string[];
  pendingUnlock: string | null;
}

// 게임 JS progressState 우선, 없으면 localStorage 폴백
function readProgress(): Progress {
  const w = window as any;
  if (w.progressState) {
    return {
      unlocked: Array.isArray(w.progressState.unlocked) ? [...w.progressState.unlocked] : ['field'],
      pendingUnlock: w.progressState.pendingUnlock || null,
    };
  }
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      return {
        unlocked: Array.isArray(d.unlocked) && d.unlocked.length > 0 ? d.unlocked : ['field'],
        pendingUnlock: d.pendingUnlock || null,
      };
    }
  } catch {}
  return { unlocked: ['field'], pendingUnlock: null };
}

// 연출 확인 후 pendingUnlock 소거 — 게임 JS API 우선, 없으면 localStorage 직접 수정
function clearPending(id: string) {
  const w = window as any;
  if (w.markPendingUnlockSeen) {
    w.markPendingUnlockSeen(id);
    return;
  }
  try {
    const raw = localStorage.getItem(PROGRESS_KEY);
    if (raw) {
      const d = JSON.parse(raw);
      if (d.pendingUnlock === id) {
        d.pendingUnlock = null;
        localStorage.setItem(PROGRESS_KEY, JSON.stringify(d));
      }
    }
  } catch {}
}

const DUNGEONS = [
  {
    id: 'field',
    name: '라임 들판',
    desc: '기본 젤리들 · 빠른 젤리는 0:30부터',
    diff: '몬스터 체력 1.0배 · 보스 3500',
    imgs: ['monster/idle-1.webp', 'monster-fast/idle-1.webp'],
  },
  {
    id: 'pirate',
    name: '해적 바다',
    desc: '처음부터 분열·자폭 젤리 등장',
    diff: '몬스터 체력 1.3배 · 보스 4500',
    imgs: ['monster-split/idle-1.webp', 'monster-boom/idle-1.webp'],
  },
  {
    id: 'zombie',
    name: '좀비 묘지',
    desc: '처음부터 좀비 젤리 등장',
    diff: '몬스터 체력 1.6배 · 보스 5500',
    imgs: ['monster-zombie/idle-1.webp', 'monster-bigtank/idle-1.webp'],
  },
  {
    id: 'volcano',
    name: '용의 화산',
    desc: '처음부터 자폭 젤리 등장',
    diff: '몬스터 체력 2.0배 · 보스 7000',
    imgs: ['monster-boom/idle-1.webp', 'monster-bigtank/idle-1.webp'],
  },
  {
    id: 'shoe',
    name: '신발장',
    desc: '젤리 없이 슬리퍼 몬스터만!',
    diff: '몬스터 체력 2.4배 · 보스 8500',
    imgs: ['monster-slipper/idle-1.webp', 'monster-heel/idle-1.webp'],
  },
];

// CSS 애니메이션 길이보다 여유있게 설정 (가장 긴 keyframe 1.45s)
const UNLOCK_ANIM_MS = 1600;

export default function DungeonSelectScreen({ navigate }: { navigate: NavigateFn }) {
  const [selectedDungeon, setSelectedDungeon] = useState('field');
  const [unlocked, setUnlocked] = useState<string[]>(['field']);
  const [shakingId, setShakingId] = useState<string | null>(null);
  const [unlockingId, setUnlockingId] = useState<string | null>(null);
  const [showLockMsg, setShowLockMsg] = useState(false);
  const [showNewMsg, setShowNewMsg] = useState(false);

  useEffect(() => {
    const progress = readProgress();
    setUnlocked(progress.unlocked);

    // 선택 중인 던전이 잠겼으면 field로 초기화
    if (!progress.unlocked.includes(selectedDungeon)) {
      setSelectedDungeon('field');
    }

    // pendingUnlock 있으면 해금 연출 한 번만 재생
    if (progress.pendingUnlock) {
      const id = progress.pendingUnlock;
      setUnlockingId(id);
      setShowNewMsg(true);

      setTimeout(() => {
        clearPending(id);           // pendingUnlock 소거 (재생 방지)
        setUnlockingId(null);
        setShowNewMsg(false);
        setUnlocked(readProgress().unlocked); // 최신 해금 목록 동기화
      }, UNLOCK_ANIM_MS);
    }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const isUnlocked = (id: string) => unlocked.includes(id) || unlockingId === id;

  const handleCardClick = (id: string) => {
    if (!isUnlocked(id)) {
      setShakingId(id);
      setShowLockMsg(true);
      setTimeout(() => setShakingId(null), 420);
      setTimeout(() => setShowLockMsg(false), 2500);
      return;
    }
    if (unlocked.includes(id)) {
      setSelectedDungeon(id);
    }
  };

  return (
    <div className="overlay" id="dungeonOverlay" role="dialog" aria-modal={true} aria-label="던전 선택">
      <span className="kicker"><span className="dot"></span>DUNGEON SELECT</span>
      <h1>던전을 <span className="hl">골라봐</span></h1>
      <p className="lede">
        <span className="lede-line"><b>보스를 잡으면 다음 던전이 열려!</b></span>
        <span className="lede-line">레벨·강화 카드는 다음 판에도 이어져.</span>
      </p>

      <div className="dungeon-grid" role="radiogroup" aria-label="던전 선택">
        {DUNGEONS.map(dungeon => {
          const locked = !isUnlocked(dungeon.id);
          const isUnlocking = unlockingId === dungeon.id;
          const isSelected = unlocked.includes(dungeon.id) && selectedDungeon === dungeon.id;

          const cls = [
            'dungeon-card',
            locked          ? 'locked'       : '',
            isUnlocking     ? 'unlocking'    : '',
            shakingId === dungeon.id ? 'locked-shake' : '',
            isSelected      ? 'selected'     : '',
          ].filter(Boolean).join(' ');

          return (
            <button
              key={dungeon.id}
              type="button"
              className={cls}
              data-dungeon={dungeon.id}
              role="radio"
              aria-checked={isSelected}
              aria-disabled={locked}
              onClick={() => handleCardClick(dungeon.id)}
            >
              <span className="dungeon-check" aria-hidden="true">✓</span>

              {/* 자물쇠 — .dungeon-card.locked/.unlocking 클래스로 CSS가 show/hide */}
              <span className="dungeon-lock" aria-hidden="true">
                <span className="lock-shackle" />
                <span className="lock-body">
                  <span className="lock-keyhole" />
                </span>
              </span>

              {/* 몬스터 이미지 — locked 시 visibility:hidden, unlocking 시 reveal 애니메이션 */}
              <span className="dun-imgs">
                {dungeon.imgs.map(img => (
                  <img key={img} className="sprite" src={`/assets/${img}`} alt="" />
                ))}
              </span>

              <span className="dungeon-name">{dungeon.name}</span>
              <span className="dungeon-desc">{dungeon.desc}</span>
              <span className="dungeon-diff">{dungeon.diff}</span>
            </button>
          );
        })}
      </div>

      {/* 하단 안내 메시지 — CSS 클래스로 스타일 */}
      {showNewMsg && (
        <p className="dungeon-lock-msg" role="status" aria-live="polite">
          새 던전 해금!
        </p>
      )}
      {showLockMsg && !showNewMsg && (
        <p className="dungeon-lock-msg" role="alert">
          이전 던전 보스를 잡으면 열려요
        </p>
      )}

      <div className="over-btns over-btns-row">
        <button type="button" className="big-btn" onClick={() => {
          (window as any).__selectedDungeon = selectedDungeon;
          navigate('job-select');
        }}>직업 고르기</button>
        <button type="button" className="sub-btn" onClick={() => navigate('start')}>캐릭터 다시 고르기</button>
      </div>
    </div>
  );
}
