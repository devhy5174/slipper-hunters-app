import { useState } from 'react';
import type { NavigateFn } from '../types';
import { getSavedNickname } from '../lib/nicknameRules';
import { signInAnonymously } from '../lib/authService';

export default function TitleScreen({ navigate }: { navigate: NavigateFn }) {
  const [loading, setLoading] = useState(false);
  const savedNick = getSavedNickname();

  const handleGuest = async () => {
    setLoading(true);
    try {
      await signInAnonymously(); // → SIGNED_IN → App이 start로 이동
    } catch {
      setLoading(false);
    }
  };

  return (
    <div className="overlay" id="titleOverlay">
      <span className="kicker"><span className="dot"></span>HY LAB · SLIPPER HUNTERS</span>
      <h1><span className="hl">슬리퍼</span> 헌터스</h1>
      <p className="lede">
        <span className="lede-line"><b>던전</b> 고르고 <b>직업</b> 골라서 젤리 팡팡!</span>
        <span className="lede-line"><b>보스</b> 잡으면 <b>던전 클리어!</b> 무한 도전으로 점점 강해지는 젤리와 싸워봐.</span>
      </p>
      <div className="title-art-wrap">
        <img className="title-hero-art" src="/assets/hero-main.webp" alt="슬리퍼를 든 캐릭터 네 명이 젤리 몬스터들과 맞서는 그림" />
        <span className="title-spark s1" aria-hidden="true"></span>
        <span className="title-spark s2" aria-hidden="true"></span>
        <span className="title-spark s3" aria-hidden="true"></span>
        <span className="title-spark s4" aria-hidden="true"></span>
      </div>
      <div className="title-btns">
        {savedNick ? (
          <button type="button" className="big-btn" onClick={handleGuest} disabled={loading}>
            게임하러 가기 →
          </button>
        ) : (
          <>
            <button type="button" className="big-btn" onClick={() => navigate('login')} disabled={loading}>
              게스트로 시작하기
            </button>
            <button type="button" className="sub-btn" onClick={() => navigate('login')}>
              로그인하기
            </button>
          </>
        )}
      </div>
    </div>
  );
}
