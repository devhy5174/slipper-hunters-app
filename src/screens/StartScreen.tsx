import { useState, useEffect } from 'react';
import type { NavigateFn } from '../types';

const CHARACTERS = [
  { id: 'brown',  label: '갈색 단발',    dir: 'frames',  desc: ['금빛 별 마법', '라임빛 순간이동'] },
  { id: 'silver', label: '은발 포니테일', dir: 'frames2', desc: ['은빛 별 마법', '민트빛 순간이동'] },
  { id: 'boy',    label: '남색 머리',     dir: 'frames3', desc: ['파란 별 마법', '초록빛 순간이동'] },
  { id: 'blonde', label: '금발 롱헤어',   dir: 'frames4', desc: ['분홍 별 마법', '복숭아빛 순간이동'] },
];

function refreshGameUI() {
  const w = window as any;
  if (w.refreshTotalCoins) w.refreshTotalCoins();
  if (w.renderStartRecords) w.renderStartRecords();
}

export default function StartScreen({ navigate }: { navigate: NavigateFn }) {
  const [selectedChar, setSelectedChar] = useState('brown');

  useEffect(() => {
    // 게임 JS가 이미 로드됐으면 바로, 아직이면 준비될 때까지 폴링
    if ((window as any).__gameLoaded) {
      refreshGameUI();
    } else {
      const id = setInterval(() => {
        if ((window as any).__gameLoaded) {
          refreshGameUI();
          clearInterval(id);
        }
      }, 80);
      return () => clearInterval(id);
    }
  }, []);

  return (
    <div className="overlay" id="startOverlay">
      <button type="button" className="shop-nav-btn back start-back-btn" onClick={() => navigate('title')} aria-label="게임 인트로 화면으로 돌아가기">← 인트로</button>
      <span className="kicker"><span className="dot"></span>SLIPPER HUNTERS</span>
      <h1><span className="hl">슬리퍼</span> 헌터스</h1>
      <p className="lede">
        <span className="lede-line"><b>캐릭터·던전·직업</b> 고르고 <b>3분</b> 동안 젤리 팡팡!</span>
        <span className="lede-line"><b>2분 20초 보스</b> 잡으면 <b>던전 클리어!</b> 무한 도전은 클리어 후 선택이야.</span>
      </p>

      <div className="start-meta">
        <p className="total-coins"><span className="coin-dot" aria-hidden="true"></span>보유 코인 <b id="totalCoins">0</b></p>
        <p className="records-pill" id="startRecords" aria-label="최고기록"></p>
      </div>

      <div className="char-select" role="radiogroup" aria-label="캐릭터 선택">
        {CHARACTERS.map(char => (
          <button
            key={char.id}
            type="button"
            className={`char-card${selectedChar === char.id ? ' selected' : ''}`}
            data-char={char.id}
            role="radio"
            aria-checked={selectedChar === char.id}
            aria-label={`${char.label} 선택`}
            onClick={() => { setSelectedChar(char.id); (window as any).__selectedChar = char.id; }}
          >
            <span className="char-check" aria-hidden="true">✓</span>
            <img className="sprite char-wave" src={`/assets/${char.dir}/wave-1.webp`} alt="" />
            <span className="char-name">{char.label}</span>
            <span className="char-desc">
              <span>{char.desc[0]}</span>
              <span>{char.desc[1]}</span>
            </span>
          </button>
        ))}
      </div>

      <div className="start-btns">
        <button type="button" className="big-btn" onClick={() => navigate('dungeon-select')}>던전 고르기</button>
        <button type="button" className="dex-btn shop-btn" onClick={() => navigate('shop')}>코인 상점</button>
        <button type="button" className="dex-btn my-btn" onClick={() => navigate('mypage')}>마이페이지</button>
        <button type="button" className="dex-btn rank-btn" onClick={() => navigate('ranking')}>
          <svg viewBox="0 0 48 36" aria-hidden="true"><path d="M5 31 L8 11 L17 20 L24 6 L31 20 L40 11 L43 31 Z" fill="#ffd23e" stroke="#1b1b18" strokeWidth="3" strokeLinejoin="round"/><circle cx="24" cy="25" r="3.6" fill="#ff4d6d" stroke="#1b1b18" strokeWidth="2"/></svg>
          랭킹
        </button>
        <button type="button" className="dex-btn help-main-btn" onClick={() => navigate('help')}>
          <svg viewBox="0 0 36 36" aria-hidden="true"><circle cx="18" cy="18" r="14.5" fill="#fffdf4" stroke="#1b1b18" strokeWidth="3"/><path d="M13.5 13.2 C13.8 10.6 15.8 9 18.2 9 C20.8 9 22.7 10.7 22.7 13.1 C22.7 16.4 18.4 16.9 18.4 20" fill="none" stroke="#1b1b18" strokeWidth="3.2" strokeLinecap="round"/><circle cx="18.4" cy="24.6" r="2.1" fill="#ff4d6d"/></svg>
          도움말
        </button>
        <button type="button" className="dex-btn" onClick={() => navigate('dex')}>도감</button>
        <button type="button" className="dex-btn" onClick={() => navigate('settings')}>설정</button>
      </div>
    </div>
  );
}
