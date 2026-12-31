import { useState, useEffect } from 'react';
import type { NavigateFn } from '../types';
import NickPopup from '../components/NickPopup';
import { getSavedNickname } from '../lib/nicknameRules';
import { getUser, signOut } from '../lib/authService';
import type { User } from '@supabase/supabase-js';

export default function SettingsScreen({ navigate }: { navigate: NavigateFn }) {
  const [showNick, setShowNick] = useState(false);
  const [user, setUser] = useState<User | null>(null);
  const nickname = getSavedNickname();

  useEffect(() => {
    getUser().then(setUser);
  }, []);

  const handleLogout = async () => {
    await signOut();
    setUser(null);
    navigate('title');
  };

  const provider = user?.app_metadata?.provider;
  const providerLabel = provider === 'google' ? '구글' : provider === 'kakao' ? '카카오' : '';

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
            {user ? (
              <div style={{
                display: 'flex', alignItems: 'center', justifyContent: 'space-between',
                background: 'var(--panel)', border: '1.5px solid var(--line)',
                borderRadius: 14, padding: '14px 16px', gap: 12,
              }}>
                <div>
                  <p style={{ fontWeight: 700, marginBottom: 2 }}>{user.email}</p>
                  <p style={{ color: 'var(--muted)', fontSize: '0.88em' }}>{providerLabel} 연동 완료</p>
                </div>
                <button type="button" className="sub-btn" style={{ flexShrink: 0 }} onClick={handleLogout}>
                  로그아웃
                </button>
              </div>
            ) : nickname ? (
              <div style={{
                background: 'var(--panel)', border: '1.5px solid var(--line)',
                borderRadius: 14, padding: '14px 16px',
              }}>
                <p style={{ fontWeight: 700, marginBottom: 2 }}>게스트 · {nickname}</p>
                <p style={{ color: 'var(--muted)', fontSize: '0.88em', marginBottom: 10 }}>이 기기에만 저장돼. 로그인하면 어디서든 이어서 할 수 있어.</p>
                <button type="button" className="sub-btn" onClick={() => navigate('login')}>
                  로그인하기
                </button>
              </div>
            ) : (
              <div style={{
                background: 'var(--panel)', border: '1.5px solid var(--line)',
                borderRadius: 14, padding: '14px 16px',
              }}>
                <p style={{ fontWeight: 700, marginBottom: 2 }}>게스트로 플레이 중</p>
                <p style={{ color: 'var(--muted)', fontSize: '0.88em', marginBottom: 10 }}>
                  닉네임을 등록하면 랭킹에 올라갈 수 있어.<br />
                  로그인하면 다른 기기에서도 기록이 이어져.
                </p>
                <button type="button" className="sub-btn" onClick={() => navigate('login')}>
                  로그인하기
                </button>
              </div>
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
        <p className="settings-foot">© 2027 HY STUDIO · 슬리퍼 헌터스</p>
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
