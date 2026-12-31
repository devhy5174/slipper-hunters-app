import { useState } from 'react';
import type { NavigateFn } from '../types';
import NickPopup from '../components/NickPopup';
import { getSavedNickname } from '../lib/nicknameRules';

export default function SettingsScreen({ navigate }: { navigate: NavigateFn }) {
  const [showNick, setShowNick] = useState(false);
  const nickname = getSavedNickname();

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
            {nickname
              ? <p style={{ padding: '8px 0', color: 'var(--muted)' }}>닉네임: <b style={{ color: 'var(--ink)' }}>{nickname}</b></p>
              : <p style={{ padding: '8px 0', color: 'var(--muted)' }}>닉네임 미등록</p>
            }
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
