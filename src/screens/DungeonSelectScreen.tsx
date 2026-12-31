import { useState } from 'react';
import type { NavigateFn } from '../types';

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

export default function DungeonSelectScreen({ navigate }: { navigate: NavigateFn }) {
  const [selectedDungeon, setSelectedDungeon] = useState('field');

  return (
    <div className="overlay" id="dungeonOverlay" role="dialog" aria-modal={true} aria-label="던전 선택">
      <span className="kicker"><span className="dot"></span>DUNGEON SELECT</span>
      <h1>던전을 <span className="hl">골라봐</span></h1>
      <p className="lede">
        <span className="lede-line"><b>보스를 잡으면 다음 던전이 열려!</b></span>
        <span className="lede-line">레벨·강화 카드는 다음 판에도 이어져.</span>
      </p>

      <div className="dungeon-grid" role="radiogroup" aria-label="던전 선택">
        {DUNGEONS.map(dungeon => (
          <button
            key={dungeon.id}
            type="button"
            className={`dungeon-card${selectedDungeon === dungeon.id ? ' selected' : ''}`}
            data-dungeon={dungeon.id}
            role="radio"
            aria-checked={selectedDungeon === dungeon.id}
            onClick={() => setSelectedDungeon(dungeon.id)}
          >
            <span className="dungeon-check" aria-hidden="true">✓</span>
            <span className="dun-imgs">
              {dungeon.imgs.map(img => (
                <img key={img} className="sprite" src={`/assets/${img}`} alt="" />
              ))}
            </span>
            <span className="dungeon-name">{dungeon.name}</span>
            <span className="dungeon-desc">{dungeon.desc}</span>
            <span className="dungeon-diff">{dungeon.diff}</span>
          </button>
        ))}
      </div>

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
