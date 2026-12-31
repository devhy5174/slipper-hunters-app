import { useState, useEffect } from 'react';
import type { NavigateFn } from '../types';
import NickPopup from '../components/NickPopup';
import { getSavedNickname } from '../lib/nicknameRules';
import { getUser } from '../lib/authService';

export default function SettingsScreen({ navigate }: { navigate: NavigateFn }) {
  const [showNick, setShowNick] = useState(false);
  const [isLoggedIn, setIsLoggedIn] = useState(false);
  const nickname = getSavedNickname();

  useEffect(() => {
    getUser().then(user => setIsLoggedIn(!!user));
  }, []);

  return (
    <>
      <div className="overlay" id="settingsOverlay" role="dialog" aria-modal={true} aria-label="설정">
        <div className="shop-nav">
          <button type="button" className="shop-nav-btn back" onClick={() => navigate('start')}>← 돌아가기</button>
        </div>
        <span className="kicker"><span className="dot"></span>SETTINGS</span>
        <h1><span className="hl">설정</span></h1>
        <div className="settings-list">
          <p className="settings-group">게임</p>
          <div className="settings-row"><span>배경음악</span><button type="button" className="sound-toggle" aria-pressed="true" aria-label="배경음악 설정"></button></div>
          <div className="settings-row"><span>효과음</span><button type="button" className="sound-toggle" aria-pressed="true" aria-label="효과음 설정"></button></div>
          <button type="button" className="settings-row" onClick={() => navigate('help')}><span>도움말</span><span className="row-arrow" aria-hidden="true">›</span></button>
          <p className="settings-group">계정</p>
          <div className="settings-account-block">
            {nickname ? (
              <>
                <p style={{ padding: '4px 0', color: 'var(--muted)', fontSize: '0.9em' }}>
                  {isLoggedIn ? '✓ 로그인됨 · 기록이 계정에 저장돼' : '게스트 · 이 기기에만 저장돼'}
                </p>
                <p style={{ padding: '4px 0' }}>닉네임 <b>{nickname}</b></p>
              </>
            ) : (
              <>
                <p style={{ padding: '4px 0', fontWeight: 'bold' }}>게스트로 플레이 중</p>
                <p style={{ padding: '4px 0', color: 'var(--muted)', fontSize: '0.9em' }}>
                  닉네임을 등록하면 랭킹에 올라갈 수 있어.<br />
                  로그인하면 다른 기기에서도 기록이 이어져.
                </p>
                <button type="button" className="sub-btn" style={{ marginTop: 8 }} onClick={() => navigate('login')}>
                  로그인하기
                </button>
              </>
            )}
          </div>
          <button type="button" className="settings-row" onClick={() => setShowNick(true)}>
            <span>닉네임 변경</span><span className="row-arrow" aria-hidden="true">›</span>
          </button>
          <p className="settings-group">약관 · 정책</p>
          <button type="button" className="settings-row"><span>이용약관</span><span className="row-arrow" aria-hidden="true">›</span></button>
          <button type="button" className="settings-row"><span>개인정보처리방침</span><span className="row-arrow" aria-hidden="true">›</span></button>
          <button type="button" className="settings-row"><span>데이터 삭제 안내</span><span className="row-arrow" aria-hidden="true">›</span></button>
          <p className="settings-group">앱 정보</p>
          <div className="settings-row"><span>버전 정보</span><span className="row-value">1.0.0</span></div>
          <div className="settings-row"><span>개발자</span><span className="row-value">HY STUDIO</span></div>
          <button type="button" className="settings-row"><span>문의하기</span><span className="row-arrow" aria-hidden="true">›</span></button>
        </div>
        <p className="settings-foot">© 2026 HY STUDIO · 슬리퍼 헌터스</p>
      </div>

      {showNick && (
        <NickPopup
          onConfirm={() => setShowNick(false)}
          onCancel={() => setShowNick(false)}
        />
      )}
    </>
  );
}
