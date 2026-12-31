import { useState, useEffect } from 'react';
import type { NavigateFn } from '../types';
import NickPopup from '../components/NickPopup';
import { getSavedNickname } from '../lib/nicknameRules';
import { downloadSaves } from '../lib/playerSavesService';

export default function TitleScreen({ navigate }: { navigate: NavigateFn }) {
  const [showNick, setShowNick] = useState(false);
  const savedNick = getSavedNickname();

  // 앱 시작 시 클라우드 데이터 복원
  useEffect(() => {
    if (savedNick) {
      downloadSaves(savedNick).catch(console.error);
    }
  }, [savedNick]);

  const handleGuestStart = () => {
    if (savedNick) {
      // 이미 닉네임 있으면 바로 시작
      navigate('start');
    } else {
      setShowNick(true);
    }
  };

  const handleNickConfirm = (_nickname: string) => {
    setShowNick(false);
    navigate('start');
  };

  return (
    <>
      <div className="overlay" id="titleOverlay">
        <span className="kicker"><span className="dot"></span>HY LAB · SLIPPER HUNTERS</span>
        <h1><span className="hl">슬리퍼</span> 헌터스</h1>
        <p className="lede">
          <span className="lede-line"><b>던전</b> 고르고 <b>직업</b> 골라서 젤리 팡팡!</span>
          <span className="lede-line"><b>보스</b> 잡으면 <b>무한 성장</b>, 코인 모아 <b>슬리퍼 꾸미기</b>까지!</span>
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
            <button type="button" className="big-btn" onClick={() => navigate('start')}>
              게임하러 가기 →
            </button>
          ) : (
            <>
              <button type="button" className="big-btn" onClick={handleGuestStart}>
                게스트로 시작하기
              </button>
              <button type="button" className="sub-btn" onClick={() => navigate('login')}>
                로그인하기
              </button>
            </>
          )}
        </div>
      </div>

      {showNick && (
        <NickPopup
          onConfirm={handleNickConfirm}
          onCancel={() => setShowNick(false)}
        />
      )}
    </>
  );
}
