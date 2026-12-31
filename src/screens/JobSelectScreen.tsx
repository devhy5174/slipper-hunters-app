import { useState } from 'react';
import type { NavigateFn } from '../types';

const JOBS = [
  {
    id: 'warrior',
    name: '전사',
    weapon: '왕슬리퍼',
    desc: '크게 휘둘러 가까운 젤리들을 부채꼴로 팡!',
    stats: '체력 높음 · 이동 살짝 느림\n근접 범위 공격 · 방어 방패돌진',
    icon: (
      <svg className="job-icon" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 3 L53 9 V30 C53 45 44 55 32 61 C20 55 11 45 11 30 V9 Z" fill="#2a2145" stroke="#ffd23e" strokeWidth="3.5" strokeLinejoin="round"/>
        <path d="M21 25 L23.5 15 L29 21 L32 13 L35 21 L40.5 15 L43 25 Z" fill="#ffd23e" stroke="#1b1b18" strokeWidth="2.2" strokeLinejoin="round"/>
        <circle cx="32" cy="21" r="2.2" fill="#ff4d6d"/>
        <g transform="rotate(-16 32 40)">
          <ellipse cx="32" cy="40" rx="14" ry="9" fill="#ffd23e" stroke="#1b1b18" strokeWidth="2.6"/>
          <path d="M24 34 Q32 44 40 34" fill="none" stroke="#1b1b18" strokeWidth="3" strokeLinecap="round"/>
        </g>
      </svg>
    ),
  },
  {
    id: 'archer',
    name: '궁수',
    weapon: '슬리퍼 화살',
    desc: '화살이 일직선으로 젤리들을 관통해!',
    stats: '빠르고 약함 · 이동 빠름\n한 발 관통 · 방어 회전방패',
    icon: (
      <svg className="job-icon" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="#14291f" stroke="#2ee6a8" strokeWidth="3.5"/>
        <path d="M24 11 C38 21 38 43 24 53" fill="none" stroke="#2ee6a8" strokeWidth="5" strokeLinecap="round"/>
        <path d="M24 11 L24 53" stroke="#eafff6" strokeWidth="2.2" strokeLinecap="round"/>
        <path d="M13 32 H47" stroke="#eafff6" strokeWidth="3.6" strokeLinecap="round"/>
        <path d="M52 32 L41 25.5 L43.5 32 L41 38.5 Z" fill="#2ee6a8" stroke="#1b1b18" strokeWidth="2" strokeLinejoin="round"/>
        <path d="M13 32 L20 25 L20 39 Z" fill="#2ee6a8" stroke="#1b1b18" strokeWidth="2" strokeLinejoin="round"/>
      </svg>
    ),
  },
  {
    id: 'mage',
    name: '마법사',
    weapon: '별슬리퍼',
    desc: '별 마법이 젤리 무리 한가운데 넓게 떨어져!',
    stats: '범위 넓음 · 쿨타임 김\n무리 저격 · 방어 순간이동',
    icon: (
      <svg className="job-icon" viewBox="0 0 64 64" aria-hidden="true">
        <path d="M32 3 L57 32 L32 61 L7 32 Z" fill="#241a45" stroke="#a78bfa" strokeWidth="3.5" strokeLinejoin="round"/>
        <path d="M32 15 L37.2 26.6 L49.5 27.8 L40.2 35.6 L43.2 47.5 L32 41 L20.8 47.5 L23.8 35.6 L14.5 27.8 L26.8 26.6 Z" fill="#c9a7ff" stroke="#1b1b18" strokeWidth="2.4" strokeLinejoin="round"/>
        <circle cx="32" cy="33" r="3" fill="#f4efff"/>
        <path d="M17 14 l1.6 3.6 L22 19 l-3.4 1.4 L17 24 l-1.6-3.6 L12 19 l3.4-1.4 Z" fill="#e9e4ff"/>
        <path d="M47 42 l1.3 3 L51 46.2 l-2.7 1.2 L47 50.5 l-1.3-3.1 L43 46.2 l2.7-1.2 Z" fill="#e9e4ff"/>
      </svg>
    ),
  },
  {
    id: 'bomber',
    name: '폭탄술사',
    weapon: '폭탄슬리퍼',
    desc: '슬리퍼에 폭탄 얹어 던지면 펑! 주변 젤리가 연쇄로 팡팡!',
    stats: '폭발 범위 · 쿨타임 중간\n연쇄 팝 · 방어 연막폭탄',
    icon: (
      <svg className="job-icon" viewBox="0 0 64 64" aria-hidden="true">
        <circle cx="32" cy="32" r="27" fill="#2e1d12" stroke="#ff9d3c" strokeWidth="3.5"/>
        <circle cx="29" cy="39" r="15" fill="#272136" stroke="#ff9d3c" strokeWidth="3"/>
        <path d="M18 47 Q29 53 40 47" fill="none" stroke="#ff9d3c" strokeWidth="3" strokeLinecap="round"/>
        <rect x="36" y="18" width="9" height="8" rx="2" transform="rotate(24 40 22)" fill="#ff9d3c" stroke="#1b1b18" strokeWidth="2"/>
        <path d="M43 18 Q48 10 53 12" fill="none" stroke="#ffd23e" strokeWidth="3" strokeLinecap="round"/>
        <path d="M54 5 l1.8 4.2 L60 11 l-4.2 1.8 L54 17 l-1.8-4.2 L48 11 l4.2-1.8 Z" fill="#ffd23e" stroke="#1b1b18" strokeWidth="1.8" strokeLinejoin="round"/>
        <circle cx="23" cy="33" r="3.6" fill="rgba(255,255,255,.9)"/>
      </svg>
    ),
  },
];

export default function JobSelectScreen({ navigate }: { navigate: NavigateFn }) {
  const [selectedJob, setSelectedJob] = useState('warrior');

  return (
    <div className="overlay" id="jobOverlay">
      <span className="kicker"><span className="dot"></span>JOB SELECT</span>
      <h1>직업을 <span className="hl">골라봐</span></h1>
      <p className="lede">
        <span className="lede-line">캐릭터는 외형, 직업은 <b>기본 공격</b>을 정해.</span>
        <span className="lede-line"><b>1번 발차기</b>는 전 직업 공통 기본공격, 2번은 직업 스킬이야!</span>
      </p>

      <div className="job-select" role="radiogroup" aria-label="직업 선택">
        {JOBS.map(job => (
          <button
            key={job.id}
            type="button"
            className={`job-card${selectedJob === job.id ? ' selected' : ''}`}
            data-job={job.id}
            role="radio"
            aria-checked={selectedJob === job.id}
            onClick={() => setSelectedJob(job.id)}
          >
            <span className="job-check" aria-hidden="true">✓</span>
            {job.icon}
            <span className="job-name">{job.name}</span>
            <span className="job-weapon">{job.weapon}</span>
            <span className="job-desc">{job.desc}</span>
            <span className="job-stats">{job.stats.split('\n').map((line, i) => <span key={i}>{line}</span>)}</span>
          </button>
        ))}
      </div>

      <p className="job-note">직업 전용 레벨업 카드도 섞여 나와. 던질 신발은 <b>코인 상점</b>에서 바꿀 수 있어!</p>

      <div className="over-btns over-btns-row">
        <button type="button" className="big-btn" onClick={() => {
          (window as any).__selectedJob = selectedJob;
          navigate('game');
        }}>이 직업으로 시작!</button>
        <button type="button" className="sub-btn" onClick={() => navigate('dungeon-select')}>던전 다시 고르기</button>
      </div>
    </div>
  );
}
