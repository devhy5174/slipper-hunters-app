import { useState, useEffect } from 'react';
import type { User } from '@supabase/supabase-js';
import type { NavigateFn, GoBackFn } from '../types';
import NickPopup from '../components/NickPopup';
import SuccessPopup from '../components/SuccessPopup';
import { getSavedNickname, canChangeNickname } from '../lib/nicknameRules';
import { signOut, linkWithGoogle, linkWithKakao } from '../lib/authService';
import { uploadSaves } from '../lib/playerSavesService';

const GoogleCircle = () => (
  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: '50%', border: '1.5px solid var(--ink)', background: '#fff', flexShrink: 0 }}>
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.87c2.26-2.09 3.58-5.16 3.58-8.81Z" fill="#4285F4"/>
      <path d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A12 12 0 0 0 12 24Z" fill="#34A853"/>
      <path d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.1Z" fill="#FBBC05"/>
      <path d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.63l3.98 3.1C6.22 6.88 8.87 4.77 12 4.77Z" fill="#EA4335"/>
    </svg>
  </span>
);

const KakaoCircle = () => (
  <span style={{ display: 'inline-flex', alignItems: 'center', justifyContent: 'center', width: 22, height: 22, borderRadius: '50%', border: '1.5px solid var(--ink)', background: '#FEE500', flexShrink: 0 }}>
    <svg width="13" height="13" viewBox="0 0 24 24" aria-hidden="true">
      <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.6 6.72-.2.74-.73 2.66-.83 3.07-.03.13.01.26.1.34.08.07.2.09.31.05.4-.16 4.71-3.11 5.44-3.6.13.01.26.02.38.02 5.52 0 10-3.58 10-8S17.52 3 12 3Z" fill="#191919"/>
    </svg>
  </span>
);

interface Props {
  navigate: NavigateFn;
  goBack?: GoBackFn;
  user: User | null;  // App.tsx에서 내려받아 onAuthStateChange 반영
}

export default function SettingsScreen({ navigate, goBack, user }: Props) {
  const [showNick, setShowNick] = useState(false);
  const [showLogoutConfirm, setShowLogoutConfirm] = useState(false);
  const [showNickSuccess, setShowNickSuccess] = useState(false);
  const [linkError, setLinkError] = useState('');
  const [bgmOn, setBgmOn] = useState(true);
  const [sfxOn, setSfxOn] = useState(true);
  const nickname = getSavedNickname();

  useEffect(() => {
    const w = window as any;
    if (w.bgmOn !== undefined) setBgmOn(w.bgmOn);
    if (w.sfxOn !== undefined) setSfxOn(w.sfxOn);
  }, []);

  // 세 가지 인증 상태
  const isGuest  = !!user?.is_anonymous;           // 익명 세션 (게스트)
  const isLinked = !!user && !user.is_anonymous;   // OAuth 연동됨

  const provider = user?.app_metadata?.provider as string | undefined;
  const email    = user?.email || (user?.user_metadata?.email as string) || '';

  const handleLogout = async () => {
    await signOut();
    // SIGNED_OUT 이벤트 → App이 title로 이동 처리
  };

  const handleLink = async (provider: 'kakao' | 'google') => {
    setLinkError('');
    try {
      if (provider === 'kakao') await linkWithKakao();
      else await linkWithGoogle();
      // 리다이렉트 발생 — 이후 SIGNED_IN에서 is_anonymous=false로 복귀
    } catch (e: unknown) {
      const msg = e instanceof Error ? e.message : '연동에 실패했어. 다시 시도해봐.';
      setLinkError(msg);
    }
  };

  const toggleBgm = () => {
    const w = window as any;
    if (w.toggleBgm) { w.toggleBgm(); setBgmOn(w.bgmOn); }
    else setBgmOn(v => !v);
  };

  const toggleSfx = () => {
    const w = window as any;
    if (w.toggleSfx) { w.toggleSfx(); setSfxOn(w.sfxOn); }
    else setSfxOn(v => !v);
  };

  return (
    <>
      <div className="overlay" id="settingsOverlay" role="dialog" aria-modal={true} aria-label="설정">
        <div className="shop-nav">
          <button type="button" className="shop-nav-btn back" onClick={() => goBack ? goBack() : navigate('start')}>← 돌아가기</button>
        </div>
        <span className="kicker"><span className="dot"></span>SETTINGS</span>
        <h1><span className="hl">설정</span></h1>
        <div className="settings-list">

          <p className="settings-group">게임</p>
          <div className="settings-row">
            <span>배경음악</span>
            <button type="button" className="sound-toggle" aria-pressed={bgmOn} onClick={toggleBgm} style={{ background: bgmOn ? 'var(--lime)' : undefined }}></button>
          </div>
          <div className="settings-row">
            <span>효과음</span>
            <button type="button" className="sound-toggle" aria-pressed={sfxOn} onClick={toggleSfx} style={{ background: sfxOn ? 'var(--lime)' : undefined }}></button>
          </div>
          <button type="button" className="settings-row" onClick={() => navigate('help')}><span>도움말</span><span className="row-arrow">›</span></button>

          <p className="settings-group">계정</p>

          {isLinked ? (
            /* ── OAuth 연동됨 ── */
            <div className="settings-row" style={{ gap: 10 }}>
              {provider === 'google' ? <GoogleCircle /> : provider === 'kakao' ? <KakaoCircle /> : null}
              <div style={{ flex: 1, minWidth: 0 }}>
                <div style={{ overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{email}</div>
                <div style={{ color: 'var(--muted)', fontSize: '0.85em', marginTop: 2 }}>
                  {provider === 'google' ? '구글' : provider === 'kakao' ? '카카오' : provider} 연동됨
                </div>
              </div>
              <button
                type="button"
                onClick={() => setShowLogoutConfirm(true)}
                style={{ flexShrink: 0, fontSize: '0.85em', padding: '5px 13px', border: '1.5px solid var(--ink)', borderRadius: 10, background: 'transparent', color: 'var(--ink)', cursor: 'pointer', fontWeight: 600 }}
              >
                로그아웃
              </button>
            </div>
          ) : isGuest ? (
            /* ── 익명 게스트 세션 ── */
            <>
              <div className="settings-row">
                <span>게스트 · {nickname || '닉네임 없음'}</span>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center' }}>
                  <button
                    type="button"
                    onClick={() => handleLink('kakao')}
                    aria-label="카카오 연동"
                    style={{ width: 38, height: 38, borderRadius: '50%', background: '#FEE500', border: '2px solid var(--ink)', boxShadow: '2px 2px 0 var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M12 3C6.48 3 2 6.58 2 11c0 2.83 1.84 5.31 4.6 6.72-.2.74-.73 2.66-.83 3.07-.03.13.01.26.1.34.08.07.2.09.31.05.4-.16 4.71-3.11 5.44-3.6.13.01.26.02.38.02 5.52 0 10-3.58 10-8S17.52 3 12 3Z" fill="#191919"/>
                    </svg>
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLink('google')}
                    aria-label="구글 연동"
                    style={{ width: 38, height: 38, borderRadius: '50%', background: '#fff', border: '2px solid var(--ink)', boxShadow: '2px 2px 0 var(--ink)', display: 'flex', alignItems: 'center', justifyContent: 'center', cursor: 'pointer', padding: 0, flexShrink: 0 }}
                  >
                    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
                      <path d="M23.5 12.27c0-.85-.08-1.66-.22-2.45H12v4.64h6.45a5.52 5.52 0 0 1-2.4 3.62v3h3.87c2.26-2.09 3.58-5.16 3.58-8.81Z" fill="#4285F4"/>
                      <path d="M12 24c3.24 0 5.96-1.07 7.94-2.92l-3.87-3c-1.07.72-2.45 1.15-4.07 1.15-3.13 0-5.78-2.11-6.73-4.96H1.29v3.1A12 12 0 0 0 12 24Z" fill="#34A853"/>
                      <path d="M5.27 14.27A7.2 7.2 0 0 1 4.89 12c0-.79.14-1.56.38-2.27V6.63H1.29a12 12 0 0 0 0 10.74l3.98-3.1Z" fill="#FBBC05"/>
                      <path d="M12 4.77c1.76 0 3.35.61 4.6 1.8l3.42-3.42A11.98 11.98 0 0 0 12 0 12 12 0 0 0 1.29 6.63l3.98 3.1C6.22 6.88 8.87 4.77 12 4.77Z" fill="#EA4335"/>
                    </svg>
                  </button>
                </div>
              </div>
              {linkError && <p style={{ color: '#ff4d6d', fontSize: '0.8em', margin: '-4px 4px 0', fontWeight: 700 }}>{linkError}</p>}
            </>
          ) : (
            /* ── 세션 없음 ── */
            <>
              <div className="settings-row"><span style={{ color: 'var(--muted)' }}>로그인 전</span></div>
              <button type="button" className="settings-row" onClick={() => navigate('login')}><span>로그인하기</span><span className="row-arrow">›</span></button>
            </>
          )}

          <button type="button" className="settings-row" onClick={() => {
            const { ok, daysLeft } = canChangeNickname();
            if (ok) setShowNick(true);
            else alert(`닉네임은 7일에 한 번만 바꿀 수 있어. ${daysLeft}일 후에 변경 가능해.`);
          }}>
            <span>닉네임 변경</span><span className="row-arrow">›</span>
          </button>

          <p className="settings-group">약관 · 정책</p>
          <button type="button" className="settings-row" onClick={() => navigate('terms')}><span>이용약관</span><span className="row-arrow">›</span></button>
          <button type="button" className="settings-row" onClick={() => navigate('privacy')}><span>개인정보처리방침</span><span className="row-arrow">›</span></button>
          <button type="button" className="settings-row" onClick={() => navigate('data-guide')}><span>데이터 삭제 안내</span><span className="row-arrow">›</span></button>

          <p className="settings-group">앱 정보</p>
          <div className="settings-row"><span>버전 정보</span><span className="row-value">1.0.0</span></div>
          <div className="settings-row"><span>개발자</span><span className="row-value">HY STUDIO</span></div>
          <button type="button" className="settings-row" onClick={() => navigate('contact')}><span>문의하기</span><span className="row-arrow">›</span></button>
        </div>
        <p className="settings-foot">© 2027 HY STUDIO · 슬리퍼 헌터스</p>
      </div>

      {showNick && (
        <NickPopup
          mode="change"
          onConfirm={(newNick) => {
            setShowNick(false);
            uploadSaves(newNick).catch(console.error);
            setShowNickSuccess(true);
          }}
          onCancel={() => setShowNick(false)}
        />
      )}

      {showNickSuccess && (
        <SuccessPopup message="닉네임 변경 완료!" onClose={() => setShowNickSuccess(false)} />
      )}

      {showLogoutConfirm && (
        <div className="nick-popup" role="dialog" aria-modal={true}>
          <div className="nick-popup-card">
            <h2>로그아웃</h2>
            <p className="nick-popup-sub">로그아웃 하면 이 기기의 로그인 상태가 해제돼. 계속할까?</p>
            <div className="nick-popup-btns">
              <button type="button" className="sub-btn" onClick={() => setShowLogoutConfirm(false)}>취소</button>
              <button type="button" className="big-btn" onClick={handleLogout}>로그아웃</button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
